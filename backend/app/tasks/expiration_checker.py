import structlog
from datetime import datetime, timedelta, UTC
from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import async_session_maker
from app.models.batch import Batch
from app.services.notification_service import get_notification_service

logger = structlog.get_logger()


async def check_expiring_batches():
    """Check for batches expiring soon and send notifications"""
    async with async_session_maker() as db:
        try:
            # Check batches expiring in 1 day (urgent)
            urgent_limit = datetime.now(UTC) + timedelta(days=1)
            urgent_result = await db.execute(
                select(Batch)
                .options(selectinload(Batch.product))
                .where(
                    Batch.is_archived == False,
                    Batch.quantity_remaining > 0,
                    Batch.expires_at <= urgent_limit,
                )
            )
            urgent_batches = urgent_result.scalars().all()

            # Check batches expiring in 3 days (warning)
            warning_limit = datetime.now(UTC) + timedelta(days=3)
            warning_result = await db.execute(
                select(Batch)
                .options(selectinload(Batch.product))
                .where(
                    Batch.is_archived == False,
                    Batch.quantity_remaining > 0,
                    Batch.expires_at <= warning_limit,
                    Batch.expires_at > urgent_limit,
                )
            )
            warning_batches = warning_result.scalars().all()

            notification_service = await get_notification_service()

            for batch in urgent_batches:
                days_left = (batch.expires_at - datetime.now(UTC)).days
                await notification_service.publish_stock_alert(
                    product_id=batch.product_id,
                    message=f"СРОЧНО: Партия {batch.batch_number} ({batch.product.name if batch.product else 'Unknown'}) истекает через {days_left} дн. Остаток: {batch.quantity_remaining} {batch.product.unit if batch.product else ''}",
                    level="critical",
                )

            for batch in warning_batches:
                days_left = (batch.expires_at - datetime.now(UTC)).days
                await notification_service.publish_stock_alert(
                    product_id=batch.product_id,
                    message=f"Внимание: Партия {batch.batch_number} ({batch.product.name if batch.product else 'Unknown'}) истекает через {days_left} дн. Остаток: {batch.quantity_remaining} {batch.product.unit if batch.product else ''}",
                    level="warning",
                )

            if urgent_batches or warning_batches:
                logger.info("expiration_check_completed", urgent=len(urgent_batches), warning=len(warning_batches))

        except Exception as e:
            logger.error("expiration_check_failed", error=str(e))