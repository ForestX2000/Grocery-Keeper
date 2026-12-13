from decimal import Decimal
from pydantic import BaseModel, Field, ConfigDict, field_validator
from typing import Annotated, Optional, List


# Match the stock precision and recipe_items.quantity_per_portion NUMERIC(10, 3).
PortionQuantity = Annotated[Decimal, Field(gt=0, max_digits=10, decimal_places=3)]


class RecipeItemBase(BaseModel):
    product_id: int
    notes: Optional[str] = None
    sort_order: int = 0


class RecipeItemCreate(RecipeItemBase):
    quantity_per_portion: PortionQuantity
    unit: Optional[str] = Field(None, max_length=20)


class RecipeItemUpdate(BaseModel):
    product_id: Optional[int] = None
    quantity_per_portion: Optional[PortionQuantity] = None
    unit: Optional[str] = Field(None, min_length=1, max_length=20)
    notes: Optional[str] = None
    sort_order: Optional[int] = None

    @field_validator("product_id", "quantity_per_portion", "sort_order")
    @classmethod
    def reject_explicit_null(cls, value):
        if value is None:
            raise ValueError("Поле не может быть пустым")
        return value


class RecipeItemRead(RecipeItemBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    dish_id: int
    quantity_per_portion: float
    unit: str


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
    expected_recipe_revision: Optional[str] = None


class DishRead(DishBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: int
    updated_at: int


class DishWithRecipe(DishRead):
    recipe_revision: str = ""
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
