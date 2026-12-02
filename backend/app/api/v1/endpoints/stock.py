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
    InventoryAdjustment,
    DishPreparationRequest,
    DishPreparationResponse,
    BatchWriteOff,
    StockLevelRead,
)
from app.api.deps import get_current_user, require_roles
from app.models.user import RoleEnum
from app.services.stock_service import (
    write_off_for_dish,
    adjust_inventory,
    get_stock_levels,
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


@router.get("/movements", response_model=list[StockMovementRead])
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
    query = select(StockMovement).options(selectinload(StockMovement.batch).selectinload(Batch.product))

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
    batch = await db.execute(select(Batch).where(Batch.id == movement_data.batch_id))
    batch = batch.scalar_one_or_none()
    if not batch:
        raise NotFoundError("Batch", movement_data.batch_id)

    if batch.is_archived:
        raise ConflictError("Batch is archived")

    if movement_data.movement_type in (MovementType.OUT, MovementType.WASTE):
        if batch.quantity_remaining < movement_data.quantity:
            raise InsufficientStockError(
                batch.product.name if batch.product else "Unknown",
                movement_data.quantity,
                batch.quantity_remaining,
            )
        new_qty = batch.quantity_remaining - movement_data.quantity
    elif movement_data.movement_type in (MovementType.IN, MovementType.RETURN):
        new_qty = batch.quantity_remaining + movement_data.quantity
    else:  # INVENTORY
        new_qty = movement_data.quantity

    movement = StockMovement(
        batch_id=batch.id,
        movement_type=movement_data.movement_type,
        quantity=movement_data.quantity if movement_data.movement_type != MovementType.INVENTORY else (new_qty - batch.quantity_remaining),
        quantity_before=batch.quantity_remaining,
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
    written_off = await write_off_for_dish(db, request.dish_id, request.portions)

    write_offs = []
    total_cost = 0
    for batch in written_off:
        # Find the movement we just created
        movement = await db.execute(
            select(StockMovement)
            .where(
                StockMovement.batch_id == batch.id,
                StockMovement.movement_type == MovementType.OUT,
                StockMovement.reference_type == "dish_preparation",
            )
            .order_by(StockMovement.created_at.desc())
            .limit(1)
        )
        movement = movement.scalar_one_or_none()
        if movement:
            write_offs.append(BatchWriteOff(batch_id=batch.id, quantity=abs(movement.quantity)))
            total_cost += abs(movement.quantity) * float(batch.unit_cost)

    from app.models.dish import Dish
    dish = await db.execute(select(Dish).where(Dish.id == request.dish_id))
    dish = dish.scalar_one()

    return DishPreparationResponse(
        dish_id=request.dish_id,
        portions=request.portions,
        written_off_batches=write_offs,
        total_cost=total_cost,
    )


@router.get("/product/{product_id}/availability", response_model=list[BatchWriteOff])
async def get_product_availability(
    product_id: int,
    needed: float = Query(..., gt=0),
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_user),
):
    """Get batches available for FEFO write-off"""
    batches = await db.execute(
        select(Batch)
        .where(
            Batch.product_id == product_id,
            Batch.is_archived == False,
            Batch.quantity_remaining > 0,
        )
        .order_by(Batch.expires_at.asc(), Batch.id.asc())
    )
    batches = batches.scalars().all()

    available = sum(b.quantity_remaining for b in batches)
    if available < needed:
        product = await db.execute(select(Product).where(Product.id == product_id))
        prod = product.scalar_one()
        raise InsufficientStockError(prod.name, needed, available)

    result = []
    remaining = needed
    for batch in batches:
        take = min(batch.quantity_remaining, remaining)
        result.append(BatchWriteOff(batch_id=batch.id, quantity=take))
        remaining -= take
        if remaining <= 0:
            break

    return result