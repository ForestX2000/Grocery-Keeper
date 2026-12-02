from datetime import datetime, UTC
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete
from sqlalchemy.orm import selectinload

from app.models.dish import Dish, RecipeItem
from app.models.product import Product
from app.models.batch import Batch
from app.models.stop_list import StopListEntry
from app.services.stock_service import calc_dish_availability, get_batches_fefo
from app.api.v1.endpoints.ws import manager


async def find_missing_ingredient(db: AsyncSession, dish_id: int) -> str:
    """Find which ingredient is missing for a dish"""
    recipe_result = await db.execute(
        select(RecipeItem)
        .options(selectinload(RecipeItem.product))
        .where(RecipeItem.dish_id == dish_id)
    )
    recipe_items = recipe_result.scalars().all()

    for item in recipe_items:
        available = await calc_dish_availability_for_product(db, item.product_id, float(item.quantity_per_portion))
        if available <= 0:
            return f"Недостаточно: {item.product.name}"

    return "Ингредиенты недоступны"


async def calc_dish_availability_for_product(db: AsyncSession, product_id: int, qty_per_portion: float) -> int:
    """Calculate available portions for a single product"""
    from sqlalchemy import func
    from app.models.batch import Batch

    stock_result = await db.execute(
        select(func.sum(Batch.quantity_remaining))
        .where(
            Batch.product_id == product_id,
            Batch.is_archived == False,
            Batch.quantity_remaining > 0,
        )
    )
    total_available = stock_result.scalar() or 0

    if total_available <= 0:
        return 0

    return int(total_available / qty_per_portion)


async def recompute_stop_list(db: AsyncSession):
    """Recompute stop list based on current stock levels"""
    # Get all active dishes
    dishes_result = await db.execute(
        select(Dish).where(Dish.is_active == True)
    )
    dishes = dishes_result.scalars().all()

    # Get current auto-generated stop list entries
    current_auto = await db.execute(
        select(StopListEntry)
        .where(StopListEntry.auto_generated == True)
    )
    current_auto_entries = {e.dish_id: e for e in current_auto.scalars().all()}

    new_auto_entries = {}

    for dish in dishes:
        available = await calc_dish_availability(db, dish.id)
        if available == 0:
            reason = await find_missing_ingredient(db, dish.id)
            new_auto_entries[dish.id] = {
                "dish_id": dish.id,
                "reason": reason,
                "auto_generated": True,
            }

    # Update existing entries
    for dish_id, entry_data in new_auto_entries.items():
        if dish_id in current_auto_entries:
            # Update existing
            entry = current_auto_entries[dish_id]
            entry.reason = entry_data["reason"]
            entry.resolved_at = None
            entry.resolved_by = None
        else:
            # Create new
            entry = StopListEntry(**entry_data)
            db.add(entry)

    # Resolve entries for dishes that are now available
    for dish_id, entry in current_auto_entries.items():
        if dish_id not in new_auto_entries:
            entry.resolved_at = datetime.now(UTC)

    await db.commit()

    # Broadcast update via WebSocket
    await manager.broadcast_stop_list_update()