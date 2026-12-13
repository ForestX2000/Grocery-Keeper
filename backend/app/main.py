from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import ORJSONResponse
from sqlalchemy.exc import IntegrityError
import structlog

from app.core.config import settings
from app.core.database import init_db, close_db, async_session_maker
from app.core.exceptions import (
    AppException,
    app_exception_handler,
    validation_exception_handler,
    integrity_exception_handler,
    generic_exception_handler,
)
from app.api.v1.router import api_router
from app.tasks.expiration_checker import check_expiring_batches
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from app.core.metrics import MetricsMiddleware, metrics_endpoint
from app.core.health import get_health_details
from app.core.seeds import seed_if_empty


# Configure structlog
structlog.configure(
    processors=[
        structlog.stdlib.filter_by_level,
        structlog.stdlib.add_logger_name,
        structlog.stdlib.add_log_level,
        structlog.stdlib.PositionalArgumentsFormatter(),
        structlog.processors.TimeStamper(fmt="iso"),
        structlog.processors.StackInfoRenderer(),
        structlog.processors.format_exc_info,
        structlog.processors.UnicodeDecoder(),
        structlog.processors.JSONRenderer(),
    ],
    context_class=dict,
    logger_factory=structlog.stdlib.LoggerFactory(),
    wrapper_class=structlog.stdlib.BoundLogger,
    cache_logger_on_first_use=True,
)

logger = structlog.get_logger()

# Scheduler for background tasks
scheduler = AsyncIOScheduler()


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    logger.info("application_starting", env=settings.APP_ENV)
    await init_db()

    # Create first admin if not exists
    from app.core.database import async_session_maker
    from app.models.user import User, RoleEnum
    from app.core.security import get_password_hash
    from sqlalchemy import select

    async with async_session_maker() as db:
        result = await db.execute(select(User).where(User.email == settings.FIRST_ADMIN_EMAIL))
        if not result.scalar_one_or_none():
            admin = User(
                email=settings.FIRST_ADMIN_EMAIL,
                hashed_password=get_password_hash(settings.FIRST_ADMIN_PASSWORD),
                full_name=settings.FIRST_ADMIN_FULL_NAME,
                role=RoleEnum.ADMIN,
                is_active=True,
                is_superuser=True,
            )
            db.add(admin)
            await db.commit()
            logger.info("first_admin_created", email=settings.FIRST_ADMIN_EMAIL)

    # Seed demo data if the database is empty (makes a fresh install runnable
    # out of the box for demonstrations). Can be disabled with SEED_DEMO_DATA.
    if settings.SEED_DEMO_DATA:
        try:
            async with async_session_maker() as db:
                await seed_if_empty(db)
        except Exception as exc:  # noqa: BLE001 - seeding must not block startup
            logger.warning("demo_seed_failed", error=str(exc))

    # Start scheduler
    scheduler.add_job(check_expiring_batches, "cron", hour=6, minute=0, id="expiration_check")
    scheduler.start()
    logger.info("scheduler_started")

    yield

    # Shutdown
    scheduler.shutdown()
    await close_db()
    logger.info("application_shutdown")


app = FastAPI(
    title=settings.APP_NAME,
    version="0.1.0",
    description="Grocery Keeper - Restaurant Inventory Management API",
    docs_url="/docs" if settings.DEBUG else None,
    redoc_url="/redoc" if settings.DEBUG else None,
    openapi_url="/openapi.json" if settings.DEBUG else None,
    default_response_class=ORJSONResponse,
    lifespan=lifespan,
)

# Metrics middleware
app.add_middleware(MetricsMiddleware)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Exception handlers
app.add_exception_handler(AppException, app_exception_handler)
app.add_exception_handler(ValueError, validation_exception_handler)
app.add_exception_handler(IntegrityError, integrity_exception_handler)
app.add_exception_handler(Exception, generic_exception_handler)

# Include routers
app.include_router(api_router, prefix=settings.API_PREFIX)

# Metrics endpoint
app.add_route("/metrics", metrics_endpoint, methods=["GET"])


@app.get("/health")
async def health_check():
    return {"status": "ok", "service": settings.APP_NAME}


@app.get("/health/details")
async def health_check_details():
    """Detailed health check with dependency status and measured latency."""
    return await get_health_details()


@app.get("/")
async def root():
    return {
        "name": settings.APP_NAME,
        "version": "0.1.0",
        "docs": "/docs",
        "health": "/health",
    }