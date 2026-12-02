from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict
from typing import Optional


class BatchBase(BaseModel):
    product_id: int
    batch_number: str = Field(..., min_length=1, max_length=100)
    quantity_received: float = Field(..., gt=0)
    unit_cost: float = Field(default=0, ge=0)
    produced_at: datetime
    expires_at: datetime
    supplier: Optional[str] = Field(None, max_length=255)
    notes: Optional[str] = None


class BatchCreate(BatchBase):
    pass


class BatchUpdate(BaseModel):
    batch_number: Optional[str] = Field(None, min_length=1, max_length=100)
    unit_cost: Optional[float] = Field(None, ge=0)
    produced_at: Optional[datetime] = None
    expires_at: Optional[datetime] = None
    supplier: Optional[str] = Field(None, max_length=255)
    notes: Optional[str] = None
    is_archived: Optional[bool] = None


class BatchRead(BatchBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    quantity_remaining: float
    received_at: datetime
    created_by: Optional[int] = None
    is_archived: bool


class BatchWithProduct(BatchRead):
    product: Optional["ProductRead"] = None


# Forward reference
from app.schemas.product import ProductRead
BatchWithProduct.model_rebuild()