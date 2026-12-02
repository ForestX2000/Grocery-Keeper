from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.exceptions import NotFoundError, ConflictError
from app.models.dish import Dish, RecipeItem
from app.models.product import Product
from app.schemas.dish import (
    DishCreate, DishUpdate, DishRead, DishWithRecipe,
    RecipeItemCreate, RecipeItemUpdate, RecipeItemRead,
)
from app.api.deps import get_current_user, require_roles
from app.models.user import RoleEnum
from app.services.stock_service import calc_dish_availability

router = APIRouter(prefix="/dishes", tags=["Dishes"])


@router.post("", response_model=DishRead, status_code=status.HTTP_201_CREATED)
async def create_dish(
    dish_data: DishCreate,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(require_roles([RoleEnum.ADMIN, RoleEnum.MANAGER])),
):
    existing = await db.execute(select(Dish).where(Dish.code == dish_data.code))
    if existing.scalar_one_or_none():
        raise ConflictError("Dish code already exists")

    recipe_data = dish_data.recipe or []
    dish_dict = dish_data.model_dump(exclude={"recipe"})

    dish = Dish(**dish_dict)
    db.add(dish)
    await db.flush()

    for item_data in recipe_data:
        product = await db.execute(select(Product).where(Product.id == item_data.product_id))
        if not product.scalar_one_or_none():
            raise NotFoundError("Product", item_data.product_id)
        recipe_item = RecipeItem(dish_id=dish.id, **item_data.model_dump())
        db.add(recipe_item)

    await db.commit()
    await db.refresh(dish)
    return dish


@router.get("", response_model=list[DishRead])
async def list_dishes(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    category: str | None = None,
    is_active: bool | None = None,
    search: str | None = None,
    available_only: bool = False,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_user),
):
    query = select(Dish)
    if category:
        query = query.where(Dish.category == category)
    if is_active is not None:
        query = query.where(Dish.is_active == is_active)
    if search:
        query = query.where(
            or_(
                Dish.name.ilike(f"%{search}%"),
                Dish.code.ilike(f"%{search}%"),
            )
        )

    query = query.order_by(Dish.category, Dish.name).offset(skip).limit(limit)
    result = await db.execute(query)
    dishes = result.scalars().all()

    if available_only:
        available_dishes = []
        for dish in dishes:
            available = await calc_dish_availability(db, dish.id)
            if available > 0:
                available_dishes.append(dish)
        return available_dishes

    return dishes


@router.get("/categories/list", response_model=list[str])
async def list_dish_categories(
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_user),
):
    result = await db.execute(
        select(Dish.category).where(Dish.category.isnot(None)).distinct()
    )
    return [c for c in result.scalars().all() if c]


@router.get("/{dish_id}", response_model=DishWithRecipe)
async def get_dish(
    dish_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_user),
):
    result = await db.execute(
        select(Dish)
        .options(selectinload(Dish.recipe_items).selectinload(RecipeItem.product))
        .where(Dish.id == dish_id)
    )
    dish = result.scalar_one_or_none()
    if not dish:
        raise NotFoundError("Dish", dish_id)

    available = await calc_dish_availability(db, dish_id)

    # Check stop list
    from app.models.stop_list import StopListEntry
    stop_entry = await db.execute(
        select(StopListEntry)
        .where(StopListEntry.dish_id == dish_id, StopListEntry.resolved_at.is_(None))
    )
    stop_entry = stop_entry.scalar_one_or_none()

    recipe_with_products = []
    for item in dish.recipe_items:
        recipe_with_products.append(RecipeItemRead(
            **item.__dict__,
            product=item.product,
        ))

    return DishWithRecipe(
        **dish.__dict__,
        recipe=recipe_with_products,
        available_portions=available,
        is_in_stop_list=stop_entry is not None,
        stop_list_reason=stop_entry.reason if stop_entry else None,
    )


@router.patch("/{dish_id}", response_model=DishRead)
async def update_dish(
    dish_id: int,
    dish_data: DishUpdate,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(require_roles([RoleEnum.ADMIN, RoleEnum.MANAGER])),
):
    result = await db.execute(select(Dish).where(Dish.id == dish_id))
    dish = result.scalar_one_or_none()
    if not dish:
        raise NotFoundError("Dish", dish_id)

    update_data = dish_data.model_dump(exclude_unset=True, exclude={"recipe"})
    if "code" in update_data:
        existing = await db.execute(
            select(Dish).where(Dish.code == update_data["code"], Dish.id != dish_id)
        )
        if existing.scalar_one_or_none():
            raise ConflictError("Dish code already exists")

    for field, value in update_data.items():
        setattr(dish, field, value)

    if dish_data.recipe is not None:
        # Delete existing recipe items
        await db.execute(
            select(RecipeItem).where(RecipeItem.dish_id == dish_id).delete(synchronize_session=False)
        )
        # Add new recipe items
        for item_data in dish_data.recipe:
            product = await db.execute(select(Product).where(Product.id == item_data.product_id))
            if not product.scalar_one_or_none():
                raise NotFoundError("Product", item_data.product_id)
            recipe_item = RecipeItem(dish_id=dish.id, **item_data.model_dump())
            db.add(recipe_item)

    await db.commit()
    await db.refresh(dish)
    return dish


@router.delete("/{dish_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_dish(
    dish_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(require_roles([RoleEnum.ADMIN])),
):
    result = await db.execute(select(Dish).where(Dish.id == dish_id))
    dish = result.scalar_one_or_none()
    if not dish:
        raise NotFoundError("Dish", dish_id)

    await db.delete(dish)
    await db.commit()


@router.post("/{dish_id}/recipe", response_model=RecipeItemRead, status_code=status.HTTP_201_CREATED)
async def add_recipe_item(
    dish_id: int,
    item_data: RecipeItemCreate,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(require_roles([RoleEnum.ADMIN, RoleEnum.MANAGER])),
):
    dish = await db.execute(select(Dish).where(Dish.id == dish_id))
    if not dish.scalar_one_or_none():
        raise NotFoundError("Dish", dish_id)

    product = await db.execute(select(Product).where(Product.id == item_data.product_id))
    if not product.scalar_one_or_none():
        raise NotFoundError("Product", item_data.product_id)

    existing = await db.execute(
        select(RecipeItem).where(RecipeItem.dish_id == dish_id, RecipeItem.product_id == item_data.product_id)
    )
    if existing.scalar_one_or_none():
        raise ConflictError("Product already in recipe")

    recipe_item = RecipeItem(dish_id=dish_id, **item_data.model_dump())
    db.add(recipe_item)
    await db.commit()
    await db.refresh(recipe_item)
    return recipe_item


@router.patch("/{dish_id}/recipe/{item_id}", response_model=RecipeItemRead)
async def update_recipe_item(
    dish_id: int,
    item_id: int,
    item_data: RecipeItemUpdate,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(require_roles([RoleEnum.ADMIN, RoleEnum.MANAGER])),
):
    result = await db.execute(
        select(RecipeItem).where(RecipeItem.id == item_id, RecipeItem.dish_id == dish_id)
    )
    item = result.scalar_one_or_none()
    if not item:
        raise NotFoundError("Recipe item", item_id)

    for field, value in item_data.model_dump(exclude_unset=True).items():
        setattr(item, field, value)

    await db.commit()
    await db.refresh(item)
    return item


@router.delete("/{dish_id}/recipe/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_recipe_item(
    dish_id: int,
    item_id: int,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(require_roles([RoleEnum.ADMIN, RoleEnum.MANAGER])),
):
    result = await db.execute(
        select(RecipeItem).where(RecipeItem.id == item_id, RecipeItem.dish_id == dish_id)
    )
    item = result.scalar_one_or_none()
    if not item:
        raise NotFoundError("Recipe item", item_id)

    await db.delete(item)
    await db.commit()