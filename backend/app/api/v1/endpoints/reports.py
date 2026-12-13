from datetime import datetime, timedelta, UTC
from typing import Optional
from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.exceptions import NotFoundError
from app.models.product import Product
from app.models.batch import Batch
from app.models.dish import Dish, RecipeItem
from app.models.stock_movement import StockMovement, MovementType
from app.models.stop_list import StopListEntry
from app.models.user import User, RoleEnum
from app.api.deps import get_current_user, require_roles

router = APIRouter(prefix="/reports", tags=["Reports"])


@router.get("/stock", tags=["Reports"])
async def stock_report(
    format: str = Query("json", pattern="^(json|excel|csv)$"),
    category_id: Optional[int] = None,
    low_stock_only: bool = False,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(require_roles([RoleEnum.ADMIN, RoleEnum.MANAGER])),
):
    """Stock levels report with export options"""
    from app.services.stock_service import get_stock_levels
    
    stock_levels = await get_stock_levels(db, category_id, low_stock_only)
    
    if format == "json":
        return stock_levels
    
    # For Excel/CSV, we'll return CSV format (can be opened in Excel)
    import io
    import csv
    
    output = io.StringIO()
    writer = csv.writer(output)
    
    # Header
    writer.writerow([
        "Product ID", "SKU", "Name", "Category", "Unit",
        "Total Quantity", "Batches Count", "Earliest Expiry",
        "Min Stock Level", "Is Low Stock"
    ])
    
    for item in stock_levels:
        writer.writerow([
            item["product_id"],
            item["product_sku"],
            item["product_name"],
            "",  # Category would need join
            item["unit"],
            item["total_quantity"],
            item["batches_count"],
            item["earliest_expiry"] or "",
            item["min_stock_level"],
            "Yes" if item["is_low_stock"] else "No"
        ])
    
    content = output.getvalue()
    media_type = "text/csv" if format == "csv" else "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    filename = f"stock_report_{datetime.now(UTC).strftime('%Y%m%d_%H%M%S')}.{format}"
    
    return Response(
        content=content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'}
    )


@router.get("/waste", tags=["Reports"])
async def waste_report(
    format: str = Query("json", pattern="^(json|excel|csv)$"),
    date_from: Optional[datetime] = None,
    date_to: Optional[datetime] = None,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(require_roles([RoleEnum.ADMIN, RoleEnum.MANAGER])),
):
    """Waste/spoilage report with export options"""
    if not date_from:
        date_from = datetime.now(UTC) - timedelta(days=30)
    if not date_to:
        date_to = datetime.now(UTC)
    
    query = select(StockMovement).options(
        selectinload(StockMovement.batch).selectinload(Batch.product)
    ).where(
        and_(
            StockMovement.movement_type == MovementType.WASTE,
            StockMovement.created_at >= date_from,
            StockMovement.created_at <= date_to,
        )
    ).order_by(StockMovement.created_at.desc())
    
    result = await db.execute(query)
    movements = result.scalars().all()
    
    waste_data = []
    for m in movements:
        waste_data.append({
            "date": m.created_at.strftime("%Y-%m-%d %H:%M"),
            "batch_number": m.batch.batch_number if m.batch else "N/A",
            "product_name": m.batch.product.name if m.batch and m.batch.product else "Unknown",
            "product_sku": m.batch.product.sku if m.batch and m.batch.product else "N/A",
            "quantity": float(m.quantity),
            "unit": m.batch.product.unit if m.batch and m.batch.product else "kg",
            "unit_cost": float(m.batch.unit_cost) if m.batch else 0,
            "total_cost": float(m.quantity) * float(m.batch.unit_cost) if m.batch else 0,
            "reason": m.notes or "N/A",
            "user_id": m.user_id,
        })
    
    if format == "json":
        return {
            "period": {"from": date_from.isoformat(), "to": date_to.isoformat()},
            "total_items": len(waste_data),
            "total_quantity": sum(w["quantity"] for w in waste_data),
            "total_cost": sum(w["total_cost"] for w in waste_data),
            "items": waste_data
        }
    
    # CSV/Excel export
    import io
    import csv
    
    output = io.StringIO()
    writer = csv.writer(output)
    
    writer.writerow([
        "Date", "Batch Number", "Product", "SKU", "Quantity", "Unit",
        "Unit Cost", "Total Cost", "Reason", "User ID"
    ])
    
    for w in waste_data:
        writer.writerow([
            w["date"], w["batch_number"], w["product_name"], w["product_sku"],
            w["quantity"], w["unit"], w["unit_cost"], w["total_cost"],
            w["reason"], w["user_id"]
        ])
    
    content = output.getvalue()
    media_type = "text/csv" if format == "csv" else "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    filename = f"waste_report_{datetime.now(UTC).strftime('%Y%m%d_%H%M%S')}.{format}"
    
    return Response(
        content=content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'}
    )


@router.get("/sales", tags=["Reports"])
async def sales_report(
    format: str = Query("json", pattern="^(json|excel|csv)$"),
    date_from: Optional[datetime] = None,
    date_to: Optional[datetime] = None,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(require_roles([RoleEnum.ADMIN, RoleEnum.MANAGER])),
):
    """Sales report based on OUT movements from dish preparation"""
    if not date_from:
        date_from = datetime.now(UTC) - timedelta(days=30)
    if not date_to:
        date_to = datetime.now(UTC)
    
    # Get OUT movements from dish preparation
    query = select(StockMovement).options(
        selectinload(StockMovement.batch).selectinload(Batch.product)
    ).where(
        and_(
            StockMovement.movement_type == MovementType.OUT,
            StockMovement.reference_type == "dish_preparation",
            StockMovement.created_at >= date_from,
            StockMovement.created_at <= date_to,
        )
    ).order_by(StockMovement.created_at.desc())
    
    result = await db.execute(query)
    movements = result.scalars().all()
    
    # Aggregate by dish
    dish_stats = {}
    for m in movements:
        if m.reference_id:
            dish_id = m.reference_id
            if dish_id not in dish_stats:
                dish_stats[dish_id] = {
                    "dish_id": dish_id,
                    "portions": 0,
                    "revenue": 0,
                    "cost": 0,
                }
            dish_stats[dish_id]["portions"] += 1
            dish_stats[dish_id]["cost"] += float(m.quantity) * float(m.batch.unit_cost) if m.batch else 0
    
    # Get dish details
    for dish_id, stats in dish_stats.items():
        dish = await db.execute(select(Dish).where(Dish.id == dish_id))
        dish = dish.scalar_one_or_none()
        if dish:
            stats["dish_code"] = dish.code
            stats["dish_name"] = dish.name
            stats["category"] = dish.category
            stats["sale_price"] = float(dish.sale_price)
            stats["revenue"] = stats["portions"] * float(dish.sale_price)
            stats["profit"] = stats["revenue"] - stats["cost"]
    
    sales_data = list(dish_stats.values())
    sales_data.sort(key=lambda x: x["revenue"], reverse=True)
    
    if format == "json":
        return {
            "period": {"from": date_from.isoformat(), "to": date_to.isoformat()},
            "total_revenue": sum(s["revenue"] for s in sales_data),
            "total_cost": sum(s["cost"] for s in sales_data),
            "total_profit": sum(s["profit"] for s in sales_data),
            "total_portions": sum(s["portions"] for s in sales_data),
            "items": sales_data
        }
    
    # CSV/Excel export
    import io
    import csv
    
    output = io.StringIO()
    writer = csv.writer(output)
    
    writer.writerow([
        "Dish Code", "Dish Name", "Category", "Portions Sold",
        "Revenue", "Cost", "Profit", "Margin %"
    ])
    
    for s in sales_data:
        margin = (s["profit"] / s["revenue"] * 100) if s["revenue"] > 0 else 0
        writer.writerow([
            s.get("dish_code", ""), s.get("dish_name", ""), s.get("category", ""),
            s["portions"], s["revenue"], s["cost"], s["profit"], f"{margin:.2f}"
        ])
    
    content = output.getvalue()
    media_type = "text/csv" if format == "csv" else "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    filename = f"sales_report_{datetime.now(UTC).strftime('%Y%m%d_%H%M%S')}.{format}"
    
    return Response(
        content=content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'}
    )


@router.get("/waste-summary", tags=["Reports"])
async def waste_summary_report(
    date_from: Optional[datetime] = None,
    date_to: Optional[datetime] = None,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(require_roles([RoleEnum.ADMIN, RoleEnum.MANAGER])),
):
    """Quick waste summary for dashboard"""
    if not date_from:
        date_from = datetime.now(UTC) - timedelta(days=30)
    if not date_to:
        date_to = datetime.now(UTC)
    
    # Total waste cost
    waste_cost_result = await db.execute(
        select(func.sum(StockMovement.quantity * Batch.unit_cost))
        .select_from(StockMovement)
        .join(Batch, StockMovement.batch_id == Batch.id)
        .where(
            and_(
                StockMovement.movement_type == MovementType.WASTE,
                StockMovement.created_at >= date_from,
                StockMovement.created_at <= date_to,
            )
        )
    )
    total_waste_cost = waste_cost_result.scalar() or 0
    
    # Waste count
    waste_count_result = await db.execute(
        select(func.count(StockMovement.id))
        .where(
            and_(
                StockMovement.movement_type == MovementType.WASTE,
                StockMovement.created_at >= date_from,
                StockMovement.created_at <= date_to,
            )
        )
    )
    waste_count = waste_count_result.scalar() or 0
    
    # Top wasted products
    top_wasted_result = await db.execute(
        select(
            Product.name,
            Product.sku,
            func.sum(StockMovement.quantity).label("total_qty"),
            func.sum(StockMovement.quantity * Batch.unit_cost).label("total_cost"),
            func.count(StockMovement.id).label("count")
        )
        .select_from(StockMovement)
        .join(Batch, StockMovement.batch_id == Batch.id)
        .join(Product, Batch.product_id == Product.id)
        .where(
            and_(
                StockMovement.movement_type == MovementType.WASTE,
                StockMovement.created_at >= date_from,
                StockMovement.created_at <= date_to,
            )
        )
        .group_by(Product.id, Product.name, Product.sku)
        .order_by(func.sum(StockMovement.quantity * Batch.unit_cost).desc())
        .limit(10)
    )
    top_wasted = top_wasted_result.all()
    
    return {
        "period": {"from": date_from.isoformat(), "to": date_to.isoformat()},
        "total_waste_cost": float(total_waste_cost),
        "waste_count": waste_count,
        "top_wasted_products": [
            {
                "name": w.name,
                "sku": w.sku,
                "quantity": float(w.total_qty),
                "cost": float(w.total_cost),
                "count": w.count,
            }
            for w in top_wasted
        ]
    }