from hashlib import sha256

from fastapi import APIRouter, Depends, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.exceptions import NotFoundError, ConflictError
from app.models.dish import Dish, RecipeItem
from app.models.product import Product
from app.models.stop_list import StopListEntry
from app.schemas.dish import (
    DishCreate, DishUpdate, DishRead, DishWithRecipe,
    RecipeItemCreate, RecipeItemUpdate, RecipeItemRead,
)
from app.api.deps import get_current_user, require_roles
from app.models.user import RoleEnum
from app.services.stock_service import get_dish_availability

router = APIRouter(prefix="/dishes", tags=["Dishes"])


async def _lock_dish(db: AsyncSession, dish_id: int) -> Dish:
    # Serialize both single-ingredient edits and whole-recipe saves.
    dish = await db.get(Dish, dish_id, with_for_update=True)
    if not dish:
        raise NotFoundError("Dish", dish_id)
    return dish


def _recipe_revision(items: list[RecipeItem]) -> str:
    # Dish.updated_at has second precision and doesn't change on ingredient edits.
    rows = (RecipeItemRead.model_validate(i).model_dump_json() for i in sorted(items, key=lambda i: i.id))
    return sha256("\n".join(rows).encode()).hexdigest()


def _stock_unit(product: Product, unit: str | None) -> str:
    aliases = {"kg": "кг", "g": "г", "l": "л", "ml": "мл", "pcs": "шт"}

    def normalized(value: str) -> str:
        value = value.strip().lower()
        return aliases.get(value, value)

    if unit and normalized(unit) != normalized(product.unit):
        raise ValueError(f"Укажите количество для «{product.name}» в {product.unit}")
    return product.unit


async def _save_recipe(db: AsyncSession, dish_id: int, items: list[RecipeItemCreate],
                       expected_revision: str | None = None):
    current = list(await db.scalars(select(RecipeItem).where(RecipeItem.dish_id == dish_id)))
    if expected_revision is not None and _recipe_revision(current) != expected_revision:
        raise ConflictError("Рецепт уже изменён. Откройте его заново и проверьте состав.")

    ids = {i.product_id for i in items}
    if len(ids) != len(items):
        raise ConflictError("Один продукт нельзя добавить в рецепт дважды")
    products = {p.id: p for p in await db.scalars(select(Product).where(Product.id.in_(ids)))}
    remaining = {i.product_id: i for i in current}
    for data in items:
        product = products.get(data.product_id)
        if not product:
            raise NotFoundError("Product", data.product_id)
        row = remaining.pop(data.product_id, None)
        if row is None:
            row = RecipeItem(dish_id=dish_id, product_id=data.product_id)
            db.add(row)
        row.unit = _stock_unit(product, data.unit)
        row.quantity_per_portion = data.quantity_per_portion
        row.sort_order = data.sort_order
        row.notes = data.notes
    for row in remaining.values():
        await db.delete(row)


@router.post("", response_model=DishRead, status_code=status.HTTP_201_CREATED)
async def create_dish(
    dish_data: DishCreate,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(require_roles([RoleEnum.ADMIN, RoleEnum.MANAGER])),
):
    existing = await db.execute(select(Dish).where(Dish.code == dish_data.code))
    if existing.scalar_one_or_none():
        raise ConflictError("Блюдо с таким кодом уже есть")

    recipe_data = dish_data.recipe or []
    dish_dict = dish_data.model_dump(exclude={"recipe"})

    dish = Dish(**dish_dict)
    db.add(dish)
    await db.flush()

    if recipe_data:
        await _save_recipe(db, dish.id, recipe_data)

    await db.commit()
    await db.refresh(dish)
    return dish


def _with_recipe(dish: Dish, portions: int) -> DishWithRecipe:
    details = DishWithRecipe.model_validate(dish)
    details.recipe_revision = _recipe_revision(dish.recipe_items)
    details.recipe_items.sort(key=lambda i: (i.sort_order, i.id))
    details.recipe = details.recipe_items
    details.available_portions = portions
    details.is_in_stop_list = bool(dish.stop_list_entries)
    if dish.stop_list_entries:
        details.stop_list_reason = dish.stop_list_entries[0].reason
    return details


def _detail_options():
    return (
        selectinload(Dish.recipe_items).selectinload(RecipeItem.product),
        selectinload(Dish.stop_list_entries.and_(StopListEntry.resolved_at.is_(None))),
    )


@router.get("", response_model=list[DishWithRecipe | DishRead])
async def list_dishes(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    category: str | None = None,
    is_active: bool | None = None,
    search: str | None = None,
    available_only: bool = False,
    include_details: bool = False,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(get_current_user),
):
    query = select(Dish)
    if include_details:
        query = query.options(*_detail_options())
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

    portions = {}
    if include_details or available_only:
        portions = await get_dish_availability(db, [dish.id for dish in dishes])
    if available_only:
        dishes = [dish for dish in dishes if portions.get(dish.id, 0) > 0]
    if not include_details:
        return [DishRead.model_validate(dish) for dish in dishes]
    return [_with_recipe(dish, portions.get(dish.id, 0)) for dish in dishes]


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
        .options(*_detail_options())
        .where(Dish.id == dish_id)
    )
    dish = result.scalar_one_or_none()
    if not dish:
        raise NotFoundError("Dish", dish_id)

    portions = await get_dish_availability(db, [dish_id])
    return _with_recipe(dish, portions.get(dish_id, 0))


@router.patch("/{dish_id}", response_model=DishRead)
async def update_dish(
    dish_id: int,
    dish_data: DishUpdate,
    db: AsyncSession = Depends(get_db),
    current_user = Depends(require_roles([RoleEnum.ADMIN, RoleEnum.MANAGER])),
):
    dish = await _lock_dish(db, dish_id)
    update_data = dish_data.model_dump(exclude_unset=True, exclude={"recipe", "expected_recipe_revision"})
    if "code" in update_data:
        existing = await db.execute(
            select(Dish).where(Dish.code == update_data["code"], Dish.id != dish_id)
        )
        if existing.scalar_one_or_none():
            raise ConflictError("Блюдо с таким кодом уже есть")

    for field, value in update_data.items():
        setattr(dish, field, value)

    if dish_data.recipe is not None:
        await _save_recipe(db, dish_id, dish_data.recipe, dish_data.expected_recipe_revision)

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
    await _lock_dish(db, dish_id)
    product = await db.get(Product, item_data.product_id)
    if not product:
        raise NotFoundError("Product", item_data.product_id)

    existing = await db.execute(
        select(RecipeItem).where(RecipeItem.dish_id == dish_id, RecipeItem.product_id == item_data.product_id)
    )
    if existing.scalar_one_or_none():
        raise ConflictError("Этот продукт уже есть в рецепте")

    recipe_item = RecipeItem(dish_id=dish_id, **item_data.model_dump(exclude={"unit"}),
                             unit=_stock_unit(product, item_data.unit))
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
    await _lock_dish(db, dish_id)
    result = await db.execute(
        select(RecipeItem).where(RecipeItem.id == item_id, RecipeItem.dish_id == dish_id)
    )
    item = result.scalar_one_or_none()
    if not item:
        raise NotFoundError("Recipe item", item_id)

    if item_data.product_id is not None or "unit" in item_data.model_fields_set:
        product_id = item_data.product_id if item_data.product_id is not None else item.product_id
        product = await db.get(Product, product_id)
        if not product:
            raise NotFoundError("Product", product_id)
        if product_id != item.product_id and await db.scalar(
            select(RecipeItem.id).where(RecipeItem.dish_id == dish_id, RecipeItem.product_id == product_id)
        ):
            raise ConflictError("Этот продукт уже есть в рецепте")
        item.unit = _stock_unit(product, item_data.unit)

    for field, value in item_data.model_dump(exclude_unset=True, exclude={"unit"}).items():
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
    await _lock_dish(db, dish_id)
    result = await db.execute(
        select(RecipeItem).where(RecipeItem.id == item_id, RecipeItem.dish_id == dish_id)
    )
    item = result.scalar_one_or_none()
    if not item:
        raise NotFoundError("Recipe item", item_id)

    await db.delete(item)
    await db.commit()
