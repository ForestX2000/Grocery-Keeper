from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.exceptions import NotFoundError, ConflictError
from app.models.batch import Batch
from app.models.product import Product
from app.schemas.batch import BatchCreate, BatchUpdate, BatchRead, BatchWithProduct
from app.api.deps import get_current_user, require_roles
from app.models.user import RoleEnum

router = APIRouter(prefix="/batches", tags=["Batches"])


@router.post("", response_model=BatchRead, status_code=status.HTTP_201_CREATED)
async def create_batch(
    batch_data: BatchCreate,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(require_roles([RoleEnum.ADMIN, RoleEnum.MANAGER, RoleEnum.STOREKEEPER])),
):
    # Verify product exists
    product = await db.execute(select(Product).where(Product.id == batch_data.product_id))
    if not product.scalar_one_or_none():
        raise NotFoundError("Product", batch_data.product_id)

    if batch_data.expires_at <= batch_data.produced_at:
        raise ConflictError("Expiry date must be after production date")

    batch = Batch(
        **batch_data.model_dump(),
        quantity_remaining=batch_data.quantity_received,
        created_by=current_user.id,
    )
    db.add(batch)
    await db.flush()

    # Create stock movement for reception
    from app.models.stock_movement import StockMovement, MovementType
    movement = StockMovement(
        batch_id=batch.id,
        movement_type=MovementType.IN,
        quantity=batch_data.quantity_received,
        quantity_before=0,
        quantity_after=batch_data.quantity_received,
        user_id=current_user.id,
        reference_type="batch_reception",
        reference_id=batch.id,
        notes=f"Initial reception of batch {batch.batch_number}",
    )
    db.add(movement)

    await db.commit()
    await db.refresh(batch)
    return batch


@router.get("", response_model=list[BatchWithProduct])
async def list_batches(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    product_id: int | None = None,
    is_archived: bool | None = None,
    expiring_days: int | None = None,
    search: str | None = None,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_user),
):
    query = select(Batch).options(selectinload(Batch.product))

    if product_id:
        query = query.where(Batch.product_id == product_id)
    if is_archived is not None:
        query = query.where(Batch.is_archived == is_archived)
    if expiring_days is not None:
        expiry_limit = datetime.now() + timedelta(days=expiring_days)
        query = query.where(Batch.expires_at <= expiry_limit)
    if search:
        query = query.join(Product).where(
            Product.name.ilike(f"%{search}%") | Batch.batch_number.ilike(f"%{search}%")
        )

    # Default: FEFO order (earliest expiry first)
    query = query.order_by(Batch.expires_at.asc(), Batch.id.asc()).offset(skip).limit(limit)
    result = await db.execute(query)
    return result.scalars().all()


@router.get("/fefo/{product_id}", response_model=list[BatchRead])
async def get_batches_fefo(
    product_id: int,
    needed_quantity: float = Query(..., gt=0),
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_user),
):
    """Get batches for FEFO write-off - returns batches ordered by expiry"""
    query = select(Batch).where(
        and_(
            Batch.product_id == product_id,
            Batch.is_archived == False,
            Batch.quantity_remaining > 0,
        )
    ).order_by(Batch.expires_at.asc(), Batch.id.asc())

    result = await db.execute(query)
    batches = result.scalars().all()

    # Filter to only what's needed
    available = sum(b.quantity_remaining for b in batches)
    if available < needed_quantity:
        from app.core.exceptions import InsufficientStockError
        product = await db.execute(select(Product).where(Product.id == product_id))
        prod = product.scalar_one()
        raise InsufficientStockError(prod.name, needed_quantity, available)

    return batches


@router.get("/{batch_id}", response_model=BatchWithProduct)
async def get_batch(
    batch_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_user),
):
    result = await db.execute(
        select(Batch).options(selectinload(Batch.product)).where(Batch.id == batch_id)
    )
    batch = result.scalar_one_or_none()
    if not batch:
        raise NotFoundError("Batch", batch_id)
    return batch


@router.patch("/{batch_id}", response_model=BatchRead)
async def update_batch(
    batch_id: int,
    batch_data: BatchUpdate,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(require_roles([RoleEnum.ADMIN, RoleEnum.MANAGER])),
):
    result = await db.execute(select(Batch).where(Batch.id == batch_id))
    batch = result.scalar_one_or_none()
    if not batch:
        raise NotFoundError("Batch", batch_id)

    update_data = batch_data.model_dump(exclude_unset=True)
    if update_data.get("is_archived") is True and float(batch.quantity_remaining) > 0:
        raise ConflictError("Cannot archive batch with remaining quantity")
    if "expires_at" in update_data and "produced_at" in update_data:
        if update_data["expires_at"] <= update_data["produced_at"]:
            raise ConflictError("Expiry date must be after production date")
    elif "expires_at" in update_data:
        if update_data["expires_at"] <= batch.produced_at:
            raise ConflictError("Expiry date must be after production date")
    elif "produced_at" in update_data:
        if batch.expires_at <= update_data["produced_at"]:
            raise ConflictError("Expiry date must be after production date")

    for field, value in update_data.items():
        setattr(batch, field, value)

    await db.commit()
    await db.refresh(batch)
    return batch


@router.post("/{batch_id}/archive", response_model=BatchRead)
async def archive_batch(
    batch_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(require_roles([RoleEnum.ADMIN, RoleEnum.MANAGER])),
):
    result = await db.execute(select(Batch).where(Batch.id == batch_id))
    batch = result.scalar_one_or_none()
    if not batch:
        raise NotFoundError("Batch", batch_id)

    if batch.quantity_remaining > 0:
        raise ConflictError("Cannot archive batch with remaining quantity")

    batch.is_archived = True
    await db.commit()
    await db.refresh(batch)
    return batch


# Import timedelta for expiring_days
from datetime import timedelta