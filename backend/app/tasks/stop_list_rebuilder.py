import structlog
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import async_session_maker
from app.services.stop_list_service import recompute_stop_list

logger = structlog.get_logger()


async def rebuild_stop_list():
    """Rebuild stop list based on current stock"""
    async with async_session_maker() as db:
        try:
            await recompute_stop_list(db)
            logger.info("stop_list_rebuild_completed")
        except Exception as e:
            logger.error("stop_list_rebuild_failed", error=str(e))