from datetime import UTC, datetime
from time import perf_counter
from typing import Any

import redis.asyncio as redis
from sqlalchemy import text

from app.core.config import settings
from app.core.database import async_session_maker


async def _database_check() -> dict[str, Any]:
    started = perf_counter()
    try:
        async with async_session_maker() as db:
            await db.execute(text("SELECT 1"))
        return {
            "status": "healthy",
            "latency_ms": round((perf_counter() - started) * 1000, 2),
        }
    except Exception as exc:
        return {"status": "unhealthy", "error": str(exc)}


async def _redis_check() -> dict[str, Any]:
    started = perf_counter()
    client = redis.from_url(settings.redis_url)
    try:
        await client.ping()
        return {
            "status": "healthy",
            "latency_ms": round((perf_counter() - started) * 1000, 2),
        }
    except Exception as exc:
        return {"status": "unhealthy", "error": str(exc)}
    finally:
        await client.aclose()


async def get_health_details() -> dict[str, Any]:
    """Return real-time health information for external dependencies."""
    checks = {
        "database": await _database_check(),
        "redis": await _redis_check(),
    }
    healthy = all(check["status"] == "healthy" for check in checks.values())
    return {
        "status": "ok" if healthy else "degraded",
        "service": settings.APP_NAME,
        "version": "0.1.0",
        "timestamp": datetime.now(UTC).isoformat(),
        "checks": checks,
    }
