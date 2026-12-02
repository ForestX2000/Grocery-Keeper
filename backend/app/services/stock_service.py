from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_
from sqlalchemy.orm import selectinload
from typing import List

from app.models.batch import Batch
from app.models.product import Product
from app.models.dish import Dish, RecipeItem
from app.models.stock_movement import StockMovement, MovementType
from app.core.exceptions import InsufficientStockError


async def get_batches_fefo(
    db: AsyncSession,
    product_id: int,
    needed_quantity: float,
) -> List[Batch]:
    """Get batches for FEFO write-off"""
    query = select(Batch).where(
        and_(
            Batch.product_id == product_id,
            Batch.is_archived == False,
            Batch.quantity_remaining > 0,
        )
    ).order_by(Batch.expires_at.asc(), Batch.id.asc())

    result = await db.execute(query)
    batches = result.scalars().all()

    available = sum(b.quantity_remaining for b in batches)
    if available < needed_quantity:
        product = await db.execute(select(Product).where(Product.id == product_id))
        prod = product.scalar_one()
        raise InsufficientStockError(prod.name, needed_quantity, available)

    return batches


async def write_off_for_dish(
    db: AsyncSession,
    dish_id: int,
    portions: int,
) -> List[Batch]:
    """Write off ingredients for dish preparation using FEFO"""
    # Get recipe
    recipe_result = await db.execute(
        select(RecipeItem)
        .options(selectinload(RecipeItem.product))
        .where(RecipeItem.dish_id == dish_id)
        .order_by(RecipeItem.sort_order)
    )
    recipe_items = recipe_result.scalars().all()

    if not recipe_items:
        raise ValueError("Dish has no recipe")

    written_off_batches = []

    for item in recipe_items:
        needed = float(item.quantity_per_portion) * portions
        batches = await get_batches_fefo(db, item.product_id, needed)

        remaining = needed
        for batch in batches:
            take = min(float(batch.quantity_remaining), remaining)
            if take <= 0:
                continue

            # Create movement
            movement = StockMovement(
                batch_id=batch.id,
                movement_type=MovementType.OUT,
                quantity=take,
                quantity_before=float(batch.quantity_remaining),
                quantity_after=float(batch.quantity_remaining) - take,
                reference_type="dish_preparation",
                reference_id=dish_id,
                notes=f"Prepared {portions} portions of dish {dish_id}",
            )
            db.add(movement)

            batch.quantity_remaining = float(batch.quantity_remaining) - take
            written_off_batches.append(batch)

            remaining -= take
            if remaining <= 0:
                break

    await db.flush()
    return written_off_batches


async def adjust_inventory(
    db: AsyncSession,
    batch_id: int,
    new_quantity: float,
    user_id: int,
    notes: str | None = None,
) -> StockMovement:
    """Adjust inventory for a batch"""
    batch = await db.execute(select(Batch).where(Batch.id == batch_id))
    batch = batch.scalar_one_or_none()
    if not batch:
        from app.core.exceptions import NotFoundError
        raise NotFoundError("Batch", batch_id)

    old_quantity = float(batch.quantity_remaining)
    diff = new_quantity - old_quantity

    movement = StockMovement(
        batch_id=batch.id,
        movement_type=MovementType.INVENTORY,
        quantity=abs(diff),
        quantity_before=old_quantity,
        quantity_after=new_quantity,
        user_id=user_id,
        reference_type="inventory_adjustment",
        notes=notes or f"Inventory adjustment: {old_quantity} -> {new_quantity}",
    )
    db.add(movement)

    batch.quantity_remaining = new_quantity
    await db.flush()

    return movement


async def calc_dish_availability(db: AsyncSession, dish_id: int) -> int:
    """Calculate how many portions of a dish can be prepared"""
    recipe_result = await db.execute(
        select(RecipeItem).where(RecipeItem.dish_id == dish_id)
    )
    recipe_items = recipe_result.scalars().all()

    if not recipe_items:
        return 0

    min_portions = float('inf')

    for item in recipe_items:
        # Get total available quantity for this product
        stock_result = await db.execute(
            select(func.sum(Batch.quantity_remaining))
            .where(
                Batch.product_id == item.product_id,
                Batch.is_archived == False,
                Batch.quantity_remaining > 0,
            )
        )
        total_available = stock_result.scalar() or 0

        if total_available <= 0:
            return 0

        portions = total_available / float(item.quantity_per_portion)
        min_portions = min(min_portions, portions)

    return int(min_portions) if min_portions != float('inf') else 0


async def get_stock_levels(
    db: AsyncSession,
    category_id: int | None = None,
    low_stock_only: bool = False,
) -> List[dict]:
    """Get stock levels for all products"""
    query = select(Product).where(Product.is_active == True)
    if category_id:
        query = query.where(Product.category_id == category_id)

    result = await db.execute(query)
    products = result.scalars().all()

    stock_levels = []
    for product in products:
        # Get batches
        batches_result = await db.execute(
            select(Batch)
            .where(
                Batch.product_id == product.id,
                Batch.is_archived == False,
                Batch.quantity_remaining > 0,
            )
            .order_by(Batch.expires_at.asc())
        )
        batches = batches_result.scalars().all()

        total_qty = sum(float(b.quantity_remaining) for b in batches)
        earliest_expiry = min((b.expires_at for b in batches), default=None)

        is_low = total_qty <= product.min_stock_level

        if low_stock_only and not is_low:
            continue

        stock_levels.append({
            "product_id": product.id,
            "product_name": product.name,
            "product_sku": product.sku,
            "unit": product.unit,
            "total_quantity": total_qty,
            "batches_count": len(batches),
            "earliest_expiry": earliest_expiry,
            "is_low_stock": is_low,
            "min_stock_level": product.min_stock_level,
        })

    return stock_levels