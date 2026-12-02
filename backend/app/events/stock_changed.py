from pydantic import BaseModel
from datetime import datetime, UTC
from typing import Optional
from enum import Enum


class StockChangeType(str, Enum):
    BATCH_RECEIVED = "batch_received"
    BATCH_WRITTEN_OFF = "batch_written_off"
    INVENTORY_ADJUSTED = "inventory_adjusted"
    DISH_PREPARED = "dish_prepared"


class StockChangedEvent(BaseModel):
    event_type: StockChangeType
    product_id: int
    batch_id: Optional[int] = None
    quantity_change: float
    new_quantity: float
    user_id: Optional[int] = None
    reference_type: Optional[str] = None
    reference_id: Optional[int] = None
    timestamp: datetime = datetime.now(UTC)