from datetime import datetime, timedelta, UTC
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_
from sqlalchemy.orm import selectinload
from typing import List

from app.models.dish import Dish, RecipeItem
from app.models.batch import Batch
from app.models.product import Product
from app.services.stock_service import calc_dish_availability
from app.schemas.recommendation import PriorityDishRead, ExpiringBatchRead


async def get_priority_dishes(db: AsyncSession, limit: int = 10) -> List[PriorityDishRead]:
    """Get dishes prioritized by expiring ingredients and popularity"""
    # Get expiring batches (within 3 days)
    expiry_limit = datetime.now(UTC) + timedelta(days=3)
    expiring_batches_result = await db.execute(
        select(Batch)
        .options(selectinload(Batch.product))
        .where(
            Batch.is_archived == False,
            Batch.quantity_remaining > 0,
            Batch.expires_at <= expiry_limit,
        )
    )
    expiring_batches = expiring_batches_result.scalars().all()

    # Build urgency map: product_id -> min days until expiry
    product_urgency = {}
    for batch in expiring_batches:
        days_left = (batch.expires_at - datetime.now(UTC)).days
        if batch.product_id not in product_urgency or days_left < product_urgency[batch.product_id]:
            product_urgency[batch.product_id] = days_left

    # Get available dishes with their recipes
    dishes_result = await db.execute(
        select(Dish)
        .options(selectinload(Dish.recipe_items).selectinload(RecipeItem.product))
        .where(Dish.is_active == True)
    )
    dishes = dishes_result.scalars().all()

    scored_dishes = []

    for dish in dishes:
        available = await calc_dish_availability(db, dish.id)
        if available == 0:
            continue

        # Find most urgent ingredient in this dish
        urgency = 999
        expiring_ingredients = []
        for item in dish.recipe_items:
            if item.product_id in product_urgency:
                days = product_urgency[item.product_id]
                urgency = min(urgency, days)
                # Add to expiring ingredients list
                batch_result = await db.execute(
                    select(Batch)
                    .where(
                        Batch.product_id == item.product_id,
                        Batch.is_archived == False,
                        Batch.quantity_remaining > 0,
                        Batch.expires_at <= expiry_limit,
                    )
                    .order_by(Batch.expires_at.asc())
                    .limit(1)
                )
                batch = batch_result.scalar_one_or_none()
                if batch:
                    expiring_ingredients.append(ExpiringBatchRead(
                        batch_id=batch.id,
                        batch_number=batch.batch_number,
                        product_id=batch.product_id,
                        product_name=item.product.name,
                        product_sku=item.product.sku,
                        quantity_remaining=float(batch.quantity_remaining),
                        unit=item.product.unit,
                        produced_at=batch.produced_at,
                        expires_at=batch.expires_at,
                        days_until_expiry=(batch.expires_at - datetime.now(UTC)).days,
                        supplier=batch.supplier,
                    ))

        if urgency == 999:
            # No expiring ingredients, skip or give low priority
            continue

        # Score: higher urgency (lower days) = higher score
        # Also factor in popularity
        urgency_score = (10 - min(urgency, 10)) * 10  # 0-100
        popularity_score = float(dish.popularity_score) * 5  # 0-500 if popularity is 0-100
        total_score = urgency_score * 0.7 + popularity_score * 0.3

        scored_dishes.append(PriorityDishRead(
            dish_id=dish.id,
            dish_code=dish.code,
            dish_name=dish.name,
            category=dish.category,
            sale_price=float(dish.sale_price),
            available_portions=available,
            urgency_score=total_score,
            popularity_score=float(dish.popularity_score),
            expiring_ingredients=expiring_ingredients,
        ))

    # Sort by score descending
    scored_dishes.sort(key=lambda x: x.urgency_score, reverse=True)

    return scored_dishes[:limit]


async def get_expiring_batches(db: AsyncSession, days: int = 3) -> List[ExpiringBatchRead]:
    """Get batches expiring within specified days"""
    expiry_limit = datetime.now(UTC) + timedelta(days=days)
    result = await db.execute(
        select(Batch)
        .options(selectinload(Batch.product))
        .where(
            Batch.is_archived == False,
            Batch.quantity_remaining > 0,
            Batch.expires_at <= expiry_limit,
        )
        .order_by(Batch.expires_at.asc())
    )
    batches = result.scalars().all()

    expiring = []
    for batch in batches:
        days_left = (batch.expires_at - datetime.now(UTC)).days
        expiring.append(ExpiringBatchRead(
            batch_id=batch.id,
            batch_number=batch.batch_number,
            product_id=batch.product_id,
            product_name=batch.product.name if batch.product else "Unknown",
            product_sku=batch.product.sku if batch.product else "N/A",
            quantity_remaining=float(batch.quantity_remaining),
            unit=batch.product.unit if batch.product else "kg",
            produced_at=batch.produced_at,
            expires_at=batch.expires_at,
            days_until_expiry=days_left,
            supplier=batch.supplier,
        ))

    return expiring