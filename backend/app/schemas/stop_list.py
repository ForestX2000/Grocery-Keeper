from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict
from typing import Optional, List


class StopListEntryBase(BaseModel):
    dish_id: int
    reason: str = Field(..., min_length=1)
    missing_product_id: Optional[int] = None
    auto_generated: bool = True


class StopListEntryCreate(StopListEntryBase):
    pass


class StopListEntryRead(StopListEntryBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    resolved_at: Optional[datetime] = None
    resolved_by: Optional[int] = None
    created_at: datetime


class StopListEntryWithDetails(StopListEntryRead):
    dish: Optional["DishRead"] = None
    missing_product: Optional["ProductRead"] = None


class StopListBulkUpdate(BaseModel):
    entries: List[StopListEntryCreate]


class StopListResolve(BaseModel):
    entry_ids: List[int]
    resolved_by: int


# Forward references
from app.schemas.dish import DishRead
from app.schemas.product import ProductRead
StopListEntryWithDetails.model_rebuild()