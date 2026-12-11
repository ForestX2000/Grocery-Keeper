"""Лёгкие отчётные эндпоинты (заглушки под демо).

Возвращают нулевые/пустые наборы данных, чтобы страница «Отчёты» на
фронтенде грузилась без ошибок и демонстрировала состояния «нет данных».
Реальная аналитика может быть доразвита позже — по кейсу это «дополнительно».
"""

from __future__ import annotations

from datetime import datetime, timedelta, UTC

from fastapi import APIRouter, Query
from pydantic import BaseModel

router = APIRouter(prefix="/reports", tags=["Reports"])

# ---------------------------------------------------------------------------
# Schemas (соответствуют типам на фронтенде)
# ---------------------------------------------------------------------------


class SalesReportItem(BaseModel):
    dish_id: int
    dish_code: str
    dish_name: str
    category: str | None = None
    sale_price: float
    portions: int
    revenue: float
    cost: float
    profit: float


class SalesReport(BaseModel):
    period: dict
    total_revenue: float = 0.0
    total_cost: float = 0.0
    total_profit: float = 0.0
    total_portions: int = 0
    items: list[SalesReportItem] = []


class StockReport(BaseModel):
    product_id: int
    product_name: str
    product_sku: str
    unit: str
    total_quantity: float = 0.0
    batches_count: int = 0
    earliest_expiry: datetime | None = None
    is_low_stock: bool = False
    min_stock_level: float = 0.0


class WasteReportItem(BaseModel):
    date: datetime
    batch_number: str
    product_name: str
    product_sku: str
    quantity: float
    unit: str
    unit_cost: float
    total_cost: float
    reason: str
    user_id: int | None = None


class WasteReport(BaseModel):
    period: dict
    total_items: int = 0
    total_quantity: float = 0.0
    total_cost: float = 0.0
    items: list[WasteReportItem] = []


class TopWastedProduct(BaseModel):
    name: str
    sku: str
    quantity: float
    cost: float
    count: int


class WasteSummary(BaseModel):
    period: dict
    total_waste_cost: float = 0.0
    waste_count: int = 0
    top_wasted_products: list[TopWastedProduct] = []


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------


def _period(range_param: str) -> dict:
    now = datetime.now(UTC)
    if range_param == "7d":
        from_date = now - timedelta(days=7)
    elif range_param == "90d":
        from_date = now - timedelta(days=90)
    elif range_param == "1y":
        from_date = now - timedelta(days=365)
    else:  # 30d
        from_date = now - timedelta(days=30)
    return {"from": from_date.date().isoformat(), "to": now.date().isoformat()}


@router.get("/sales", response_model=SalesReport)
async def get_sales_report(
    range: str = Query("30d"),
) -> SalesReport:
    return SalesReport(period=_period(range))


@router.get("/stock", response_model=list[StockReport])
async def get_stock_report(
    range: str = Query("30d"),
) -> list[StockReport]:
    return []


@router.get("/waste", response_model=WasteReport)
async def get_waste_report(
    range: str = Query("30d"),
) -> WasteReport:
    return WasteReport(period=_period(range))


@router.get("/waste-summary", response_model=WasteSummary)
async def get_waste_summary(
    range: str = Query("30d"),
) -> WasteSummary:
    return WasteSummary(period=_period(range))


@router.get("/{tab}")
async def export_report(tab: str, range: str = Query("30d"), format: str = Query("json")):
    """Заглушка экспорта: возвращает пустой JSON."""
    return {"tab": tab, "range": range, "format": format, "data": [], "message": "Нет данных для экспорта"}
