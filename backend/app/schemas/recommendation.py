from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict
from typing import Optional, List


class ExpiringBatchRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    batch_id: int
    batch_number: str
    product_id: int
    product_name: str
    product_sku: str
    quantity_remaining: float
    unit: str
    produced_at: datetime
    expires_at: datetime
    days_until_expiry: int
    supplier: Optional[str] = None


class PriorityDishRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    dish_id: int
    dish_code: str
    dish_name: str
    category: Optional[str] = None
    sale_price: float
    available_portions: int
    urgency_score: float
    popularity_score: float
    expiring_ingredients: List[ExpiringBatchRead] = []


class RecommendationResponse(BaseModel):
    priority_dishes: List[PriorityDishRead] = []
    expiring_soon: List[ExpiringBatchRead] = []
    expiring_today: List[ExpiringBatchRead] = []
    total_expiring_value: float = 0