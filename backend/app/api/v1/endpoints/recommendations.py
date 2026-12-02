from datetime import datetime, timedelta, UTC
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.models.batch import Batch
from app.models.product import Product
from app.models.dish import Dish
from app.schemas.recommendation import (
    PriorityDishRead,
    ExpiringBatchRead,
    RecommendationResponse,
)
from app.api.deps import get_current_user
from app.services.recommendation_service import get_priority_dishes

router = APIRouter(prefix="/recommendations", tags=["Recommendations"])


@router.get("", response_model=RecommendationResponse)
async def get_recommendations(
    limit: int = Query(10, ge=1, le=50),
    days_ahead: int = Query(3, ge=1, le=30),
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_user),
):
    # Get priority dishes
    priority_dishes = await get_priority_dishes(db, limit)

    # Get expiring batches
    expiry_limit = datetime.now(UTC) + timedelta(days=days_ahead)
    today_limit = datetime.now(UTC) + timedelta(days=1)

    expiring_query = select(Batch).options(selectinload(Batch.product)).where(
        and_(
            Batch.is_archived == False,
            Batch.quantity_remaining > 0,
            Batch.expires_at <= expiry_limit,
        )
    ).order_by(Batch.expires_at.asc())

    expiring_result = await db.execute(expiring_query)
    expiring_batches = expiring_result.scalars().all()

    expiring_soon = []
    expiring_today = []
    total_value = 0

    for batch in expiring_batches:
        days_left = (batch.expires_at - datetime.now(UTC)).days
        batch_data = ExpiringBatchRead(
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
        )
        if days_left <= 1:
            expiring_today.append(batch_data)
        else:
            expiring_soon.append(batch_data)

        if batch.product:
            total_value += float(batch.quantity_remaining) * float(batch.unit_cost)

    return RecommendationResponse(
        priority_dishes=priority_dishes,
        expiring_soon=expiring_soon,
        expiring_today=expiring_today,
        total_expiring_value=total_value,
    )


@router.get("/expiring", response_model=list[ExpiringBatchRead])
async def get_expiring_batches(
    days: int = Query(3, ge=1, le=30),
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_user),
):
    expiry_limit = datetime.now(UTC) + timedelta(days=days)
    query = select(Batch).options(selectinload(Batch.product)).where(
        and_(
            Batch.is_archived == False,
            Batch.quantity_remaining > 0,
            Batch.expires_at <= expiry_limit,
        )
    ).order_by(Batch.expires_at.asc())

    result = await db.execute(query)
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


@router.get("/priority-dishes", response_model=list[PriorityDishRead])
async def get_priority_dishes_endpoint(
    limit: int = Query(10, ge=1, le=50),
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_user),
):
    return await get_priority_dishes(db, limit)