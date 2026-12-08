from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict
from typing import Optional, List


class RecipeItemBase(BaseModel):
    product_id: int
    quantity_per_portion: float = Field(..., gt=0)
    unit: str = Field(..., min_length=1, max_length=20)
    notes: Optional[str] = None
    sort_order: int = 0


class RecipeItemCreate(RecipeItemBase):
    pass


class RecipeItemUpdate(BaseModel):
    product_id: Optional[int] = None
    quantity_per_portion: Optional[float] = Field(None, gt=0)
    unit: Optional[str] = Field(None, min_length=1, max_length=20)
    notes: Optional[str] = None
    sort_order: Optional[int] = None


class RecipeItemRead(RecipeItemBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    dish_id: int


class RecipeItemWithProduct(RecipeItemRead):
    product: Optional["ProductRead"] = None


class DishBase(BaseModel):
    code: str = Field(..., min_length=1, max_length=50, pattern=r"^[A-Z0-9\-_]+$")
    name: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    category: Optional[str] = Field(None, max_length=100)
    sale_price: float = Field(default=0, ge=0)
    is_active: bool = True
    popularity_score: float = Field(default=0, ge=0)
    prep_time_minutes: Optional[int] = Field(None, ge=0)


class DishCreate(DishBase):
    recipe: List[RecipeItemCreate] = []


class DishUpdate(BaseModel):
    code: Optional[str] = Field(None, min_length=1, max_length=50, pattern=r"^[A-Z0-9\-_]+$")
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = None
    category: Optional[str] = Field(None, max_length=100)
    sale_price: Optional[float] = Field(None, ge=0)
    is_active: Optional[bool] = None
    popularity_score: Optional[float] = Field(None, ge=0)
    prep_time_minutes: Optional[int] = Field(None, ge=0)
    recipe: Optional[List[RecipeItemCreate]] = None


class DishRead(DishBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: int
    updated_at: int


class DishWithRecipe(DishRead):
    recipe: List[RecipeItemWithProduct] = []
    # Kept for backwards compatibility with the current frontend list views.
    recipe_items: List[RecipeItemWithProduct] = []
    available_portions: int = 0
    is_in_stop_list: bool = False
    stop_list_reason: Optional[str] = None


# Forward references
from app.schemas.product import ProductRead
RecipeItemWithProduct.model_rebuild()
DishWithRecipe.model_rebuild()