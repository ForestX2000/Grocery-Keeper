from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.exceptions import NotFoundError, ConflictError, InsufficientStockError
from app.models.batch import Batch
from app.models.stock_movement import StockMovement, MovementType
from app.models.product import Product
from app.schemas.stock import (
    StockMovementCreate,
    StockMovementRead,
    StockMovementWithDetails,
    InventoryAdjustment,
    DishPreparationRequest,
    DishPreparationResponse,
    BatchWriteOff,
    StockLevelRead,
    WasteWriteOff,
    WasteWriteOffResponse,
)
from app.api.deps import get_current_user, require_roles
from app.models.user import RoleEnum
from app.services.stock_service import (
    write_off_for_dish,
    adjust_inventory,
    get_stock_levels,
    get_batches_fefo,
)

router = APIRouter(prefix="/stock", tags=["Stock"])


@router.get("/levels", response_model=list[StockLevelRead])
async def get_stock_levels_endpoint(
    category_id: int | None = None,
    low_stock_only: bool = False,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_user),
):
    return await get_stock_levels(db, category_id, low_stock_only)


@router.get("/movements", response_model=list[StockMovementWithDetails])
async def list_movements(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    batch_id: int | None = None,
    movement_type: MovementType | None = None,
    user_id: int | None = None,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_user),
):
    query = select(StockMovement).options(
        selectinload(StockMovement.batch).selectinload(Batch.product),
        selectinload(StockMovement.user),
    )

    if batch_id:
        query = query.where(StockMovement.batch_id == batch_id)
    if movement_type:
        query = query.where(StockMovement.movement_type == movement_type)
    if user_id:
        query = query.where(StockMovement.user_id == user_id)
    if date_from:
        query = query.where(StockMovement.created_at >= date_from)
    if date_to:
        query = query.where(StockMovement.created_at <= date_to)

    query = query.order_by(StockMovement.created_at.desc()).offset(skip).limit(limit)
    result = await db.execute(query)
    return result.scalars().all()


@router.post("/movements", response_model=StockMovementRead, status_code=status.HTTP_201_CREATED)
async def create_movement(
    movement_data: StockMovementCreate,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(require_roles([RoleEnum.ADMIN, RoleEnum.MANAGER, RoleEnum.STOREKEEPER])),
):
    result = await db.execute(
        select(Batch)
        .options(selectinload(Batch.product))
        .where(Batch.id == movement_data.batch_id)
        .with_for_update()
    )
    batch = result.scalar_one_or_none()
    if not batch:
        raise NotFoundError("Batch", movement_data.batch_id)

    if batch.is_archived:
        raise ConflictError("Batch is archived")

    quantity = float(movement_data.quantity)
    quantity_before = float(batch.quantity_remaining)

    if movement_data.movement_type in (MovementType.OUT, MovementType.WASTE, MovementType.RETURN):
        if quantity_before < quantity:
            raise InsufficientStockError(
                batch.product.name if batch.product else "Unknown",
                quantity,
                quantity_before,
            )
        new_qty = quantity_before - quantity
        movement_quantity = quantity
    elif movement_data.movement_type == MovementType.IN:
        new_qty = quantity_before + quantity
        movement_quantity = quantity
    else:  # INVENTORY stores the signed delta in the audit trail
        new_qty = quantity
        movement_quantity = new_qty - quantity_before
        if movement_quantity == 0:
            raise ValueError("Inventory adjustment must change the quantity")

    movement = StockMovement(
        batch_id=batch.id,
        movement_type=movement_data.movement_type,
        quantity=movement_quantity,
        quantity_before=quantity_before,
        quantity_after=new_qty,
        user_id=current_user.id,
        reference_id=movement_data.reference_id,
        reference_type=movement_data.reference_type,
        notes=movement_data.notes,
    )

    batch.quantity_remaining = new_qty
    db.add(movement)
    await db.commit()
    await db.refresh(movement)

    # Trigger stop list recomputation
    from app.services.stop_list_service import recompute_stop_list
    await recompute_stop_list(db)

    return movement


@router.post("/inventory", response_model=StockMovementRead)
async def inventory_adjustment(
    adjustment: InventoryAdjustment,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(require_roles([RoleEnum.ADMIN, RoleEnum.MANAGER, RoleEnum.STOREKEEPER])),
):
    return await adjust_inventory(db, adjustment.batch_id, adjustment.new_quantity, current_user.id, adjustment.notes)


@router.post("/prepare", response_model=DishPreparationResponse)
async def prepare_dish(
    request: DishPreparationRequest,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(require_roles([RoleEnum.ADMIN, RoleEnum.MANAGER, RoleEnum.COOK])),
):
    write_offs = await write_off_for_dish(
        db,
        request.dish_id,
        request.portions,
        user_id=current_user.id,
        notes=request.notes,
    )

    return DishPreparationResponse(
        dish_id=request.dish_id,
        portions=request.portions,
        written_off_batches=[
            BatchWriteOff(batch_id=item.batch.id, quantity=item.quantity)
            for item in write_offs
        ],
        total_cost=sum(item.cost for item in write_offs),
    )


@router.get("/product/{product_id}/availability", response_model=list[BatchWriteOff])
async def get_product_availability(
    product_id: int,
    needed: float = Query(..., gt=0),
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_user),
):
    """Preview the exact FEFO allocation without changing stock."""
    batches = await get_batches_fefo(db, product_id, needed)

    result = []
    remaining = float(needed)
    for batch in batches:
        take = min(float(batch.quantity_remaining), remaining)
        result.append(BatchWriteOff(batch_id=batch.id, quantity=take))
        remaining -= take
        if remaining <= 0:
            break

    return result


@router.post("/waste", response_model=list[WasteWriteOffResponse], status_code=status.HTTP_201_CREATED)
async def write_off_waste(
    waste_items: list[WasteWriteOff],
    db: AsyncSession = Depends(get_db),
    current_user = Depends(require_roles([RoleEnum.ADMIN, RoleEnum.MANAGER, RoleEnum.STOREKEEPER])),
):
    """
    Write off waste/spoilage for multiple batches.
    Creates WASTE movements for each batch.
    """
    results = []
    
    for item in waste_items:
        result = await db.execute(
            select(Batch)
            .options(selectinload(Batch.product))
            .where(Batch.id == item.batch_id)
            .with_for_update()
        )
        batch = result.scalar_one_or_none()
        if not batch:
            raise NotFoundError("Batch", item.batch_id)
        
        if batch.is_archived:
            raise ConflictError(f"Batch {batch.batch_number} is archived")
        
        quantity_before = float(batch.quantity_remaining)
        quantity = float(item.quantity)
        if quantity_before < quantity:
            raise InsufficientStockError(
                batch.product.name if batch.product else "Unknown",
                quantity,
                quantity_before,
            )
        
        new_qty = quantity_before - quantity
        
        movement = StockMovement(
            batch_id=batch.id,
            movement_type=MovementType.WASTE,
            quantity=item.quantity,
            quantity_before=float(batch.quantity_remaining),
            quantity_after=new_qty,
            user_id=current_user.id,
            reference_type="waste_write_off",
            notes=item.reason,
        )
        
        batch.quantity_remaining = new_qty
        db.add(movement)
        await db.flush()  # Flush to get the movement ID
        results.append(WasteWriteOffResponse(
            batch_id=batch.id,
            quantity=item.quantity,
            movement_id=movement.id,
            reason=item.reason,
        ))
    
    await db.commit()
    
    # Trigger stop list recomputation
    from app.services.stop_list_service import recompute_stop_list
    await recompute_stop_list(db)
    
    return results