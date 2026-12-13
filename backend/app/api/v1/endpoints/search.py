from datetime import datetime, UTC
from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_, or_

from app.core.database import get_db
from app.core.exceptions import NotFoundError
from app.models.product import Product
from app.models.batch import Batch
from app.models.dish import Dish
from app.api.deps import get_current_user
from app.models.user import User, RoleEnum

router = APIRouter(prefix="/search", tags=["Search"])


def _expiry_status(expires_at: datetime) -> str:
    now = datetime.now(UTC)
    days = (expires_at - now).days
    if days < 0:
        return "expired"
    if days < 3:
        return "critical"
    if days < 7:
        return "warning"
    return "ok"


@router.get("")
async def global_search(
    q: str = Query(..., min_length=2, description="Поисковый запрос"),
    type: Optional[str] = Query(None, description="Фильтр по типу: product, batch, dish"),
    limit: int = Query(5, ge=1, max=20, description="Максимум результатов на группу"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Глобальный поиск по продуктам, партиям и блюдам.

    - **q**: поисковый запрос (min 2 символа)
    - **type**: фильтр по типу (product, batch, dish)
    - **limit**: максимум результатов на группу (1-20)
    """
    q_clean = q.strip()
    search_pattern = f"%{q_clean}%"

    results = {"products": [], "batches": [], "dishes": []}

    # --- Поиск продуктов ---
    if type is None or type == "product":
        product_query = (
            select(Product)
            .where(
                or_(
                    Product.name.ilike(search_pattern),
                    Product.sku.ilike(search_pattern),
                )
            )
            .order_by(
                # Точное совпадение name 먼저, потом starts_with, потом contains
                func.case(
                    (Product.name == q_clean, 0),
                    (Product.name.ilike(f"{q_clean}%"), 1),
                    else_=2,
                ),
                Product.name,
            )
            .limit(limit)
        )
        product_result = await db.execute(product_query)
        products = product_result.scalars().all()
        results["products"] = [
            {
                "id": str(p.id),
                "type": "product",
                "name": p.name,
                "sku": p.sku,
                "category": p.category,
                "unit": p.unit,
                "is_active": p.is_active,
            }
            for p in products
        ]

    # --- Поиск партий ---
    if type is None or type == "batch":
        batch_query = (
            select(Batch)
            .join(Batch.product)
            .where(
                and_(
                    Batch.quantity_remaining > 0,
                    or_(
                        Batch.batch_number.ilike(search_pattern),
                        Product.name.ilike(search_pattern),
                    ),
                )
            )
            .order_by(Batch.expires_at.asc())
            .limit(limit)
        )
        batch_result = await db.execute(batch_query)
        batches = batch_result.scalars().all()
        results["batches"] = [
            {
                "id": str(b.id),
                "type": "batch",
                "batch_number": b.batch_number,
                "product_id": str(b.product_id),
                "product_name": b.product.name if b.product else None,
                "quantity_remaining": float(b.quantity_remaining),
                "unit": b.product.unit if b.product else None,
                "expires_at": b.expires_at.isoformat() if b.expires_at else None,
                "days_until_expiry": (b.expires_at - datetime.now(UTC)).days
                if b.expires_at
                else None,
                "expiry_status": _expiry_status(b.expires_at) if b.expires_at else "ok",
            }
            for b in batches
        ]

    # --- Поиск блюд ---
    if type is None or type == "dish":
        dish_query = (
            select(Dish)
            .where(
                and_(
                    Dish.is_active.is_(True),
                    or_(
                        Dish.name.ilike(search_pattern),
                        Dish.code.ilike(search_pattern),
                    ),
                )
            )
            .order_by(Dish.name.asc())
            .limit(limit)
        )
        dish_result = await db.execute(dish_query)
        dishes = dish_result.scalars().all()
        results["dishes"] = [
            {
                "id": str(d.id),
                "type": "dish",
                "code": d.code,
                "name": d.name,
                "sale_price": float(d.sale_price),
                "category": d.category,
                "recipe_items_count": len(d.recipe_items) if d.recipe_items else 0,
                "is_active": d.is_active,
            }
            for d in dishes
        ]

    total = len(results["products"]) + len(results["batches"]) + len(results["dishes"])

    return {
        "query": q_clean,
        "total": total,
        "results": results,
    }
