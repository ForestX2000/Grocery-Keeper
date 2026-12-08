from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict
from typing import Optional, List


class CategoryBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    description: Optional[str] = None
    sort_order: int = 0
    is_active: bool = True


class CategoryCreate(CategoryBase):
    pass


class CategoryUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    description: Optional[str] = None
    sort_order: Optional[int] = None
    is_active: Optional[bool] = None


class CategoryRead(CategoryBase):
    model_config = ConfigDict(from_attributes=True)

    id: int


class ProductBase(BaseModel):
    sku: str = Field(..., min_length=1, max_length=50, pattern=r"^[A-Z0-9\-_]+$")
    name: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    category_id: Optional[int] = None
    unit: str = Field(..., min_length=1, max_length=20)
    min_stock_level: float = Field(default=0, ge=0)
    is_active: bool = True


class ProductCreate(ProductBase):
    pass


class ProductUpdate(BaseModel):
    sku: Optional[str] = Field(None, min_length=1, max_length=50, pattern=r"^[A-Z0-9\-_]+$")
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = None
    category_id: Optional[int] = None
    unit: Optional[str] = Field(None, min_length=1, max_length=20)
    min_stock_level: Optional[float] = Field(None, ge=0)
    is_active: Optional[bool] = None


class ProductRead(ProductBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: int
    updated_at: int


class ProductListItem(ProductRead):
    category: Optional[CategoryRead] = None
    total_stock: float = 0
    batches_count: int = 0
    is_low_stock: bool = False


class ProductWithBatches(ProductRead):
    batches: List["BatchRead"] = []
    total_stock: float = 0


class CategoryWithProducts(CategoryRead):
    products: List[ProductRead] = []


# Forward reference resolution
from app.schemas.batch import BatchRead
ProductWithBatches.model_rebuild()