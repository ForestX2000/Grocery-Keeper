from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.exceptions import NotFoundError
from app.models.stop_list import StopListEntry
from app.models.dish import Dish
from app.schemas.stop_list import (
    StopListEntryRead,
    StopListEntryCreate,
    StopListEntryWithDetails,
    StopListBulkUpdate,
    StopListResolve,
)
from app.api.deps import get_current_user, require_roles
from app.models.user import RoleEnum
from app.services.stop_list_service import recompute_stop_list

router = APIRouter(prefix="/stop-list", tags=["Stop List"])


@router.get("", response_model=list[StopListEntryWithDetails])
async def get_stop_list(
    active_only: bool = True,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_user),
):
    query = select(StopListEntry).options(
        selectinload(StopListEntry.dish),
        selectinload(StopListEntry.missing_product),
    )
    if active_only:
        query = query.where(StopListEntry.resolved_at.is_(None))
    query = query.order_by(StopListEntry.created_at.desc())
    result = await db.execute(query)
    return result.scalars().all()


@router.post("/recompute", status_code=status.HTTP_200_OK)
async def trigger_recompute(
    db: AsyncSession = Depends(get_db),
    current_user = Depends(require_roles([RoleEnum.ADMIN, RoleEnum.MANAGER])),
):
    await recompute_stop_list(db)
    return {"message": "Stop list recomputed"}


@router.post("/resolve", status_code=status.HTTP_200_OK)
async def resolve_entries(
    resolve_data: StopListResolve,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(require_roles([RoleEnum.ADMIN, RoleEnum.MANAGER, RoleEnum.COOK])),
):
    from datetime import datetime, UTC
    resolved_count = 0
    for entry_id in resolve_data.entry_ids:
        result = await db.execute(select(StopListEntry).where(StopListEntry.id == entry_id))
        entry = result.scalar_one_or_none()
        if entry and entry.resolved_at is None:
            entry.resolved_at = datetime.now(UTC)
            entry.resolved_by = current_user.id
            resolved_count += 1
    await db.commit()
    return {"message": f"Resolved {resolved_count} entries"}


@router.post("/manual", response_model=StopListEntryRead, status_code=status.HTTP_201_CREATED)
async def add_manual_entry(
    entry_data: StopListEntryCreate,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(require_roles([RoleEnum.ADMIN, RoleEnum.MANAGER])),
):
    dish = await db.execute(select(Dish).where(Dish.id == entry_data.dish_id))
    if not dish.scalar_one_or_none():
        raise NotFoundError("Dish", entry_data.dish_id)

    # Check if already in stop list
    existing = await db.execute(
        select(StopListEntry)
        .where(StopListEntry.dish_id == entry_data.dish_id, StopListEntry.resolved_at.is_(None))
    )
    if existing.scalar_one_or_none():
        from app.core.exceptions import ConflictError
        raise ConflictError("Dish already in stop list")

    entry = StopListEntry(
        **entry_data.model_dump(),
        auto_generated=False,
    )
    db.add(entry)
    await db.commit()
    await db.refresh(entry)
    return entry


@router.delete("/manual/{entry_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_manual_entry(
    entry_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(require_roles([RoleEnum.ADMIN, RoleEnum.MANAGER])),
):
    result = await db.execute(
        select(StopListEntry).where(StopListEntry.id == entry_id, StopListEntry.auto_generated == False)
    )
    entry = result.scalar_one_or_none()
    if not entry:
        raise NotFoundError("Manual stop list entry", entry_id)

    await db.delete(entry)
    await db.commit()