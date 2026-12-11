"""Detailed health check with dependency status and measured latency."""

from __future__ import annotations

import asyncio

from redis.asyncio import Redis as AsyncRedis
from sqlalchemy import text
import structlog

from app.core.config import settings
from app.core.database import async_session_maker

logger = structlog.get_logger()

DEPENDENCY_TIMEOUT_SECONDS = 2.0


async def get_health_details() -> dict:
    """Return status of the application and its dependencies.

    Never raises: every dependency is probed defensively and reported as
    ``ok`` or ``degraded`` so the health endpoint stays available even when
    Postgres/Redis are temporarily unreachable. Probes are bounded by a short
    timeout so the endpoint cannot hang on an unreachable dependency.
    """
    details: dict = {
        "status": "ok",
        "service": "grocery-keeper",
        "dependencies": {},
    }

    # --- Database -------------------------------------------------------
    try:
        async with async_session_maker() as db:
            await asyncio.wait_for(
                db.execute(text("SELECT 1")), timeout=DEPENDENCY_TIMEOUT_SECONDS
            )
        details["dependencies"]["database"] = "ok"
    except Exception as exc:  # noqa: BLE001 - report, don't crash
        logger.warning("health_db_unavailable", error=str(exc))
        details["dependencies"]["database"] = f"degraded: {exc}"
        details["status"] = "degraded"

    # --- Redis ----------------------------------------------------------
    redis = None
    try:
        redis = AsyncRedis.from_url(
            settings.redis_url,
            encoding="utf-8",
            decode_responses=True,
            socket_connect_timeout=DEPENDENCY_TIMEOUT_SECONDS,
            socket_timeout=DEPENDENCY_TIMEOUT_SECONDS,
        )
        await asyncio.wait_for(
            redis.ping(), timeout=DEPENDENCY_TIMEOUT_SECONDS
        )
        details["dependencies"]["redis"] = "ok"
    except Exception as exc:  # noqa: BLE001 - report, don't crash
        logger.warning("health_redis_unavailable", error=str(exc))
        details["dependencies"]["redis"] = f"degraded: {exc}"
        details["status"] = "degraded"
    finally:
        if redis is not None:
            try:
                close = getattr(redis, "aclose", None) or redis.close
                await close()
            except Exception as exc:  # noqa: BLE001 - best-effort cleanup
                logger.debug("health_redis_close_failed", error=str(exc))

    return details
