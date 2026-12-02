from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.exceptions import NotFoundError, ConflictError
from app.models.product import Product, Category
from app.schemas.product import (
    CategoryCreate, CategoryUpdate, CategoryRead,
    ProductCreate, ProductUpdate, ProductRead, ProductWithBatches,
)
from app.api.deps import get_current_user, require_roles
from app.models.user import RoleEnum

router = APIRouter(prefix="/products", tags=["Products"])


# Categories
@router.post("/categories", response_model=CategoryRead, status_code=status.HTTP_201_CREATED)
async def create_category(
    category_data: CategoryCreate,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(require_roles([RoleEnum.ADMIN, RoleEnum.MANAGER])),
):
    existing = await db.execute(select(Category).where(Category.name == category_data.name))
    if existing.scalar_one_or_none():
        raise ConflictError("Category already exists")
    category = Category(**category_data.model_dump())
    db.add(category)
    await db.commit()
    await db.refresh(category)
    return category


@router.get("/categories", response_model=list[CategoryRead])
async def list_categories(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    is_active: bool | None = None,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_user),
):
    query = select(Category).order_by(Category.sort_order, Category.name)
    if is_active is not None:
        query = query.where(Category.is_active == is_active)
    result = await db.execute(query.offset(skip).limit(limit))
    return result.scalars().all()


@router.get("/categories/{category_id}", response_model=CategoryRead)
async def get_category(
    category_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_user),
):
    result = await db.execute(select(Category).where(Category.id == category_id))
    category = result.scalar_one_or_none()
    if not category:
        raise NotFoundError("Category", category_id)
    return category


@router.patch("/categories/{category_id}", response_model=CategoryRead)
async def update_category(
    category_id: int,
    category_data: CategoryUpdate,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(require_roles([RoleEnum.ADMIN, RoleEnum.MANAGER])),
):
    result = await db.execute(select(Category).where(Category.id == category_id))
    category = result.scalar_one_or_none()
    if not category:
        raise NotFoundError("Category", category_id)
    for field, value in category_data.model_dump(exclude_unset=True).items():
        setattr(category, field, value)
    await db.commit()
    await db.refresh(category)
    return category


@router.delete("/categories/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_category(
    category_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(require_roles([RoleEnum.ADMIN])),
):
    result = await db.execute(select(Category).where(Category.id == category_id))
    category = result.scalar_one_or_none()
    if not category:
        raise NotFoundError("Category", category_id)
    await db.delete(category)
    await db.commit()


# Products
@router.post("", response_model=ProductRead, status_code=status.HTTP_201_CREATED)
async def create_product(
    product_data: ProductCreate,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(require_roles([RoleEnum.ADMIN, RoleEnum.MANAGER])),
):
    existing = await db.execute(select(Product).where(Product.sku == product_data.sku))
    if existing.scalar_one_or_none():
        raise ConflictError("SKU already exists")
    if product_data.category_id:
        cat = await db.execute(select(Category).where(Category.id == product_data.category_id))
        if not cat.scalar_one_or_none():
            raise NotFoundError("Category", product_data.category_id)

    product = Product(**product_data.model_dump())
    db.add(product)
    await db.commit()
    await db.refresh(product)
    return product


@router.get("", response_model=list[ProductRead])
async def list_products(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    category_id: int | None = None,
    is_active: bool | None = None,
    search: str | None = None,
    low_stock: bool = False,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_user),
):
    query = select(Product)
    if category_id:
        query = query.where(Product.category_id == category_id)
    if is_active is not None:
        query = query.where(Product.is_active == is_active)
    if search:
        query = query.where(
            or_(
                Product.name.ilike(f"%{search}%"),
                Product.sku.ilike(f"%{search}%"),
            )
        )
    if low_stock:
        # Subquery for total stock
        from app.models.batch import Batch
        subq = select(
            Batch.product_id,
            func.sum(Batch.quantity_remaining).label("total_qty")
        ).where(Batch.is_archived == False).group_by(Batch.product_id).subquery()
        query = query.outerjoin(subq, Product.id == subq.c.product_id).where(
            (subq.c.total_qty.is_(None)) | (subq.c.total_qty <= Product.min_stock_level)
        )

    query = query.order_by(Product.name).offset(skip).limit(limit)
    result = await db.execute(query)
    return result.scalars().all()


@router.get("/{product_id}", response_model=ProductWithBatches)
async def get_product(
    product_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_user),
):
    result = await db.execute(
        select(Product)
        .options(selectinload(Product.batches))
        .where(Product.id == product_id)
    )
    product = result.scalar_one_or_none()
    if not product:
        raise NotFoundError("Product", product_id)

    # Calculate total stock
    from app.models.batch import Batch
    total_stock = sum(b.quantity_remaining for b in product.batches if not b.is_archived)

    return ProductWithBatches(
        **product.__dict__,
        batches=product.batches,
        total_stock=total_stock,
    )


@router.patch("/{product_id}", response_model=ProductRead)
async def update_product(
    product_id: int,
    product_data: ProductUpdate,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(require_roles([RoleEnum.ADMIN, RoleEnum.MANAGER])),
):
    result = await db.execute(select(Product).where(Product.id == product_id))
    product = result.scalar_one_or_none()
    if not product:
        raise NotFoundError("Product", product_id)

    update_data = product_data.model_dump(exclude_unset=True)
    if "sku" in update_data:
        existing = await db.execute(
            select(Product).where(Product.sku == update_data["sku"], Product.id != product_id)
        )
        if existing.scalar_one_or_none():
            raise ConflictError("SKU already exists")

    for field, value in update_data.items():
        setattr(product, field, value)

    await db.commit()
    await db.refresh(product)
    return product


@router.delete("/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_product(
    product_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(require_roles([RoleEnum.ADMIN])),
):
    result = await db.execute(select(Product).where(Product.id == product_id))
    product = result.scalar_one_or_none()
    if not product:
        raise NotFoundError("Product", product_id)

    # Check if has batches
    from app.models.batch import Batch
    batch_count = await db.execute(
        select(func.count(Batch.id)).where(Batch.product_id == product_id)
    )
    if batch_count.scalar() > 0:
        raise ConflictError("Cannot delete product with existing batches")

    await db.delete(product)
    await db.commit()