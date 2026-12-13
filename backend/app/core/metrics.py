from prometheus_client import Counter, Histogram, Gauge, generate_latest, CONTENT_TYPE_LATEST
from fastapi import Response
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
import time

# HTTP metrics
http_requests_total = Counter(
    "http_requests_total",
    "Total HTTP requests",
    ["method", "handler", "status"]
)

http_request_duration_seconds = Histogram(
    "http_request_duration_seconds",
    "HTTP request duration in seconds",
    ["method", "handler"],
    buckets=[0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1.0, 2.5, 5.0, 10.0]
)

# Business metrics
stock_level_gauge = Gauge(
    "stock_level_gauge",
    "Current stock level for a product",
    ["product_name", "product_sku", "unit"]
)

stop_list_active_gauge = Gauge(
    "stop_list_active_gauge",
    "Number of active stop-list items"
)

expiring_batches_gauge = Gauge(
    "expiring_batches_gauge",
    "Number of batches expiring within 3 days"
)

waste_total_cost_gauge = Gauge(
    "waste_total_cost_gauge",
    "Total cost of waste in current period"
)

# Database metrics
db_query_duration_seconds = Histogram(
    "db_query_duration_seconds",
    "Database query duration in seconds",
    ["operation", "table"],
    buckets=[0.001, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1.0]
)

# Stock levels
stock_total_value_gauge = Gauge(
    "stock_total_value_gauge",
    "Total value of stock in warehouse"
)


class MetricsMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        start_time = time.time()
        
        # Get handler name from route
        handler = "unknown"
        if hasattr(request, "scope") and request.scope.get("route"):
            handler = request.scope["route"].path
        
        try:
            response = await call_next(request)
            duration = time.time() - start_time
            
            # Record metrics
            http_requests_total.labels(
                method=request.method,
                handler=handler,
                status=response.status_code
            ).inc()
            
            http_request_duration_seconds.labels(
                method=request.method,
                handler=handler
            ).observe(duration)
            
            return response
        except Exception as e:
            http_requests_total.labels(
                method=request.method,
                handler=handler,
                status=500
            ).inc()
            raise


async def metrics_endpoint(request=None):
    """Prometheus metrics endpoint"""
    return Response(
        content=generate_latest(),
        media_type=CONTENT_TYPE_LATEST
    )


# Helper functions to update business metrics
async def update_business_metrics(db):
    """Update business metrics from database"""
    from app.models.product import Product
    from app.models.batch import Batch
    from app.models.dish import Dish
    from app.models.stop_list import StopListEntry
    from sqlalchemy import select, func
    from app.core.database import async_session_maker
    from datetime import datetime, timedelta, UTC
    
    async with async_session_maker() as db:
        # Update stock levels
        from app.models.product import Product
        from app.models.batch import Batch
        from sqlalchemy import select, func
        
        # Stock levels per product
        result = await db.execute(
            select(
                Product.name,
                Product.sku,
                Product.unit,
                func.sum(Batch.quantity_remaining).label("total_qty")
            )
            .join(Batch, Batch.product_id == Product.id, isouter=True)
            .where(
                Product.is_active == True,
                Batch.is_archived == False,
                Batch.quantity_remaining > 0
            )
            .group_by(Product.id, Product.name, Product.sku, Product.unit)
        )
        
        for row in result:
            stock_level_gauge.labels(
                product_name=row.name,
                product_sku=row.sku,
                unit=row.unit
            ).set(float(row.total_qty or 0))
        
        # Stop list count
        result = await db.execute(
            select(func.count(StopListEntry.id))
            .where(StopListEntry.resolved_at.is_(None))
        )
        stop_list_active_gauge.set(result.scalar() or 0)
        
        # Expiring batches (within 3 days)
        expiry_limit = datetime.now(UTC) + timedelta(days=3)
        result = await db.execute(
            select(func.count(Batch.id))
            .where(
                Batch.is_archived == False,
                Batch.quantity_remaining > 0,
                Batch.expires_at <= expiry_limit
            )
        )
        expiring_batches_gauge.set(result.scalar() or 0)
        
        # Total stock value
        result = await db.execute(
            select(func.sum(Batch.quantity_remaining * Batch.unit_cost))
            .where(
                Batch.is_archived == False,
                Batch.quantity_remaining > 0
            )
        )
        total_value = stock_total_value_gauge.set(float(result.scalar() or 0))
        
        # Waste total cost (last 30 days)
        from app.models.stock_movement import StockMovement, MovementType
        from datetime import datetime, timedelta, UTC
        date_from = datetime.now(UTC) - timedelta(days=30)
        result = await db.execute(
            select(func.sum(StockMovement.quantity * Batch.unit_cost))
            .join(Batch, StockMovement.batch_id == Batch.id)
            .where(
                StockMovement.movement_type == "waste",
                StockMovement.created_at >= datetime.now(UTC) - timedelta(days=30)
            )
        )
        waste_cost = result.scalar() or 0
        waste_total_cost_gauge.set(float(waste_cost))