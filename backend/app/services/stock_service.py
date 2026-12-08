from dataclasses import dataclass

from sqlalchemy import and_, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import InsufficientStockError, NotFoundError
from app.models.batch import Batch
from app.models.dish import Dish, RecipeItem
from app.models.product import Product
from app.models.stock_movement import MovementType, StockMovement


@dataclass(slots=True)
class DishWriteOff:
    """A batch movement created while preparing a dish."""

    batch: Batch
    movement: StockMovement

    @property
    def quantity(self) -> float:
        return float(self.movement.quantity)

    @property
    def cost(self) -> float:
        return self.quantity * float(self.batch.unit_cost)


async def get_batches_fefo(
    db: AsyncSession,
    product_id: int,
    needed_quantity: float,
    *,
    for_update: bool = False,
) -> list[Batch]:
    """Return non-archived batches in FEFO order after validating availability."""
    if needed_quantity <= 0:
        raise ValueError("Needed quantity must be positive")

    query = (
        select(Batch)
        .where(
            and_(
                Batch.product_id == product_id,
                Batch.is_archived.is_(False),
                Batch.quantity_remaining > 0,
            )
        )
        .order_by(Batch.expires_at.asc(), Batch.id.asc())
    )
    if for_update:
        query = query.with_for_update()

    result = await db.execute(query)
    batches = list(result.scalars().all())
    available = sum(float(batch.quantity_remaining) for batch in batches)

    if available < needed_quantity:
        product_result = await db.execute(select(Product).where(Product.id == product_id))
        product = product_result.scalar_one_or_none()
        if product is None:
            raise NotFoundError("Product", product_id)
        raise InsufficientStockError(product.name, needed_quantity, available)

    return batches


async def write_off_for_dish(
    db: AsyncSession,
    dish_id: int,
    portions: int,
    *,
    user_id: int | None = None,
    notes: str | None = None,
) -> list[DishWriteOff]:
    """Write off recipe ingredients using FEFO and return the exact movements.

    All recipe items are validated before any stock is changed. Batch rows are
    locked on databases that support ``SELECT FOR UPDATE`` to prevent two cooks
    from consuming the same stock concurrently.
    """
    if portions <= 0:
        raise ValueError("Portions must be positive")

    dish_result = await db.execute(
        select(Dish)
        .options(selectinload(Dish.recipe_items).selectinload(RecipeItem.product))
        .where(Dish.id == dish_id)
    )
    dish = dish_result.scalar_one_or_none()
    if dish is None:
        raise NotFoundError("Dish", dish_id)

    recipe_items = sorted(dish.recipe_items, key=lambda item: item.sort_order)
    if not recipe_items:
        raise ValueError("Dish has no recipe")

    # Validate and allocate everything first. This avoids partially prepared
    # dishes even when the service is used outside the request transaction.
    allocations: list[tuple[RecipeItem, Batch, float]] = []
    for item in recipe_items:
        quantity_per_portion = float(item.quantity_per_portion)
        if quantity_per_portion <= 0:
            raise ValueError(f"Invalid recipe quantity for product {item.product_id}")

        needed = quantity_per_portion * portions
        remaining = needed
        batches = await get_batches_fefo(db, item.product_id, needed, for_update=True)
        for batch in batches:
            take = min(float(batch.quantity_remaining), remaining)
            if take <= 0:
                continue
            allocations.append((item, batch, take))
            remaining -= take
            if remaining <= 0:
                break

    write_offs: list[DishWriteOff] = []
    for item, batch, quantity in allocations:
        quantity_before = float(batch.quantity_remaining)
        quantity_after = quantity_before - quantity
        movement = StockMovement(
            batch_id=batch.id,
            movement_type=MovementType.OUT,
            quantity=quantity,
            quantity_before=quantity_before,
            quantity_after=quantity_after,
            user_id=user_id,
            reference_type="dish_preparation",
            reference_id=dish_id,
            notes=notes or f"Prepared {portions} portions of dish {dish_id}",
        )
        batch.quantity_remaining = quantity_after
        db.add(movement)
        write_offs.append(DishWriteOff(batch=batch, movement=movement))

    await db.flush()
    return write_offs


async def adjust_inventory(
    db: AsyncSession,
    batch_id: int,
    new_quantity: float,
    user_id: int,
    notes: str | None = None,
) -> StockMovement:
    """Adjust inventory for a batch and keep a signed audit movement."""
    if new_quantity < 0:
        raise ValueError("New quantity cannot be negative")

    result = await db.execute(select(Batch).where(Batch.id == batch_id).with_for_update())
    batch = result.scalar_one_or_none()
    if batch is None:
        raise NotFoundError("Batch", batch_id)

    old_quantity = float(batch.quantity_remaining)
    difference = new_quantity - old_quantity
    if difference == 0:
        raise ValueError("New quantity must differ from the current quantity")

    movement = StockMovement(
        batch_id=batch.id,
        movement_type=MovementType.INVENTORY,
        quantity=difference,
        quantity_before=old_quantity,
        quantity_after=new_quantity,
        user_id=user_id,
        reference_type="inventory_adjustment",
        notes=notes or f"Inventory adjustment: {old_quantity} -> {new_quantity}",
    )
    batch.quantity_remaining = new_quantity
    db.add(movement)
    await db.flush()
    return movement


async def calc_dish_availability(db: AsyncSession, dish_id: int) -> int:
    """Calculate available portions with one grouped stock query."""
    stock_subquery = (
        select(
            Batch.product_id.label("product_id"),
            func.sum(Batch.quantity_remaining).label("total_quantity"),
        )
        .where(Batch.is_archived.is_(False), Batch.quantity_remaining > 0)
        .group_by(Batch.product_id)
        .subquery()
    )
    result = await db.execute(
        select(RecipeItem.quantity_per_portion, stock_subquery.c.total_quantity)
        .outerjoin(stock_subquery, stock_subquery.c.product_id == RecipeItem.product_id)
        .where(RecipeItem.dish_id == dish_id)
    )
    rows = result.all()
    if not rows:
        return 0

    available_portions: list[int] = []
    for quantity_per_portion, total_quantity in rows:
        quantity = float(quantity_per_portion)
        if quantity <= 0 or total_quantity is None or float(total_quantity) <= 0:
            return 0
        available_portions.append(int(float(total_quantity) / quantity))

    return min(available_portions, default=0)


async def get_stock_levels(
    db: AsyncSession,
    category_id: int | None = None,
    low_stock_only: bool = False,
) -> list[dict]:
    """Return stock totals for all products without per-product queries."""
    query = (
        select(
            Product,
            func.coalesce(func.sum(Batch.quantity_remaining), 0).label("total_quantity"),
            func.count(Batch.id).label("batches_count"),
            func.min(Batch.expires_at).label("earliest_expiry"),
        )
        .outerjoin(
            Batch,
            and_(
                Batch.product_id == Product.id,
                Batch.is_archived.is_(False),
                Batch.quantity_remaining > 0,
            ),
        )
        .where(Product.is_active.is_(True))
        .group_by(Product.id)
        .order_by(Product.name)
    )
    if category_id is not None:
        query = query.where(Product.category_id == category_id)

    result = await db.execute(query)
    stock_levels: list[dict] = []
    for product, total_quantity, batches_count, earliest_expiry in result.all():
        total = float(total_quantity or 0)
        is_low = total <= float(product.min_stock_level)
        if low_stock_only and not is_low:
            continue
        stock_levels.append(
            {
                "product_id": product.id,
                "product_name": product.name,
                "product_sku": product.sku,
                "unit": product.unit,
                "total_quantity": total,
                "batches_count": batches_count,
                "earliest_expiry": earliest_expiry,
                "is_low_stock": is_low,
                "min_stock_level": float(product.min_stock_level),
            }
        )

    return stock_levels
