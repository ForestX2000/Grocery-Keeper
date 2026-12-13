from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict
from typing import Optional, List

from app.models.stock_movement import MovementType


class StockMovementBase(BaseModel):
    batch_id: int
    movement_type: MovementType
    quantity: float
    reference_id: Optional[int] = None
    reference_type: Optional[str] = Field(None, max_length=50)
    notes: Optional[str] = None


class StockMovementCreate(StockMovementBase):
    quantity: float = Field(..., gt=0)


class StockMovementRead(StockMovementBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    quantity_before: float
    quantity_after: float
    user_id: Optional[int] = None
    created_at: datetime


class StockMovementWithDetails(StockMovementRead):
    batch: Optional["BatchWithProduct"] = None
    user: Optional["UserRead"] = None


class InventoryAdjustment(BaseModel):
    batch_id: int
    new_quantity: float = Field(..., ge=0)
    notes: Optional[str] = None


class DishPreparationRequest(BaseModel):
    dish_id: int
    portions: int = Field(..., gt=0)
    notes: Optional[str] = None


class BatchWriteOff(BaseModel):
    batch_id: int
    quantity: float = Field(..., gt=0)


class DishPreparationResponse(BaseModel):
    dish_id: int
    portions: int
    written_off_batches: List[BatchWriteOff]
    total_cost: float


class WasteWriteOff(BaseModel):
    batch_id: int
    quantity: float = Field(..., gt=0)
    reason: str = Field(..., min_length=1, max_length=500)


class WasteWriteOffResponse(BaseModel):
    batch_id: int
    quantity: float
    movement_id: int
    reason: str


class StockLevelRead(BaseModel):
    product_id: int
    product_name: str
    product_sku: str
    unit: str
    total_quantity: float
    total_value: float
    batches_count: int
    earliest_expiry: Optional[datetime] = None
    is_low_stock: bool
    min_stock_level: float


class ProductAvailability(BaseModel):
    product_id: int
    product_name: str
    available_quantity: float
    unit: str
    batches: List["BatchAvailability"] = []


class BatchAvailability(BaseModel):
    batch_id: int
    batch_number: str
    quantity_remaining: float
    expires_at: datetime
    produced_at: datetime


# Forward references
from app.schemas.batch import BatchWithProduct
from app.schemas.user import UserRead
StockMovementWithDetails.model_rebuild()
