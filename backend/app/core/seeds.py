"""Минимальный набор демо-данных для первого запуска.

Заполняется только если в системе ещё нет данных — позволяет сразу
показать рабочий склад, стоп-лист и рекомендации без ручного ввода.
"""

from __future__ import annotations

from datetime import datetime, timedelta, UTC

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.batch import Batch
from app.models.dish import Dish, RecipeItem
from app.models.product import Category, Product


async def seed_if_empty(db: AsyncSession) -> None:
    """Заполнить демо-данными, если в системе ещё нет данных.

    Проверяем не только продукты, но и категории/блюда: при частично
    заполненной базе повторный сид упал бы на уникальных ограничениях.
    """
    has_data = (
        await db.scalar(select(Product.id).limit(1))
        or await db.scalar(select(Category.id).limit(1))
        or await db.scalar(select(Dish.id).limit(1))
    )
    if has_data:
        return  # Данные уже есть — не перезаписываем

    now = datetime.now(UTC)

    # --- Категории -------------------------------------------------------
    categories = {
        'meat': Category(name='Мясо и птица', sort_order=1),
        'veg': Category(name='Овощи', sort_order=2),
        'dairy': Category(name='Молочное', sort_order=3),
        'bakery': Category(name='Мучное и выпечка', sort_order=4),
        'drinks': Category(name='Напитки', sort_order=5),
    }
    db.add_all(categories.values())
    await db.flush()

    # --- Продукты --------------------------------------------------------
    products = {
        'chicken': Product(
            sku='PROD-001', name='Куриная грудка', unit='kg',
            min_stock_level=2.0, category_id=categories['meat'].id,
        ),
        'beef': Product(
            sku='PROD-002', name='Телятина', unit='kg',
            min_stock_level=1.5, category_id=categories['meat'].id,
        ),
        'potato': Product(
            sku='PROD-003', name='Картофель', unit='kg',
            min_stock_level=5.0, category_id=categories['veg'].id,
        ),
        'tomato': Product(
            sku='PROD-004', name='Помидоры', unit='kg',
            min_stock_level=1.0, category_id=categories['veg'].id,
        ),
        'milk': Product(
            sku='PROD-005', name='Молоко', unit='л',
            min_stock_level=10.0, category_id=categories['dairy'].id,
        ),
        'cheese': Product(
            sku='PROD-006', name='Сыр твёрдый', unit='kg',
            min_stock_level=1.0, category_id=categories['dairy'].id,
        ),
        'flour': Product(
            sku='PROD-007', name='Пшеничная мука', unit='kg',
            min_stock_level=3.0, category_id=categories['bakery'].id,
        ),
        'eggs': Product(
            sku='PROD-008', name='Яйца', unit='шт',
            min_stock_level=30.0, category_id=categories['dairy'].id,
        ),
        'oil': Product(
            sku='PROD-009', name='Растительное масло', unit='л',
            min_stock_level=2.0, category_id=categories['bakery'].id,
        ),
    }
    db.add_all(products.values())
    await db.flush()

    # --- Партии (разные сроки годности, в т.ч. истекающие) ---------------
    batches = [
        # Свежие
        Batch(product_id=products['chicken'].id, batch_number='CH-2026-001',
              quantity_received=20, quantity_remaining=20, unit_cost=350,
              produced_at=now - timedelta(days=1),
              expires_at=now + timedelta(days=5), supplier='ООО "Ферма"'),
        Batch(product_id=products['beef'].id, batch_number='BF-2026-001',
              quantity_received=15, quantity_remaining=15, unit_cost=650,
              produced_at=now - timedelta(hours=6),
              expires_at=now + timedelta(days=4), supplier='ООО "Агро"'),
        Batch(product_id=products['potato'].id, batch_number='PT-2026-002',
              quantity_received=30, quantity_remaining=28, unit_cost=45,
              produced_at=now - timedelta(days=2),
              expires_at=now + timedelta(days=12), supplier='ООО "Ферма"'),
        Batch(product_id=products['tomato'].id, batch_number='TM-2026-001',
              quantity_received=10, quantity_remaining=9, unit_cost=180,
              produced_at=now - timedelta(hours=12),
              expires_at=now + timedelta(days=3), supplier='ООО "Ферма"'),
        Batch(product_id=products['milk'].id, batch_number='MK-2026-003',
              quantity_received=50, quantity_remaining=48, unit_cost=65,
              produced_at=now - timedelta(hours=18),
              expires_at=now + timedelta(days=6), supplier='ООО "МолокоПром"'),
        Batch(product_id=products['cheese'].id, batch_number='CHS-2026-001',
              quantity_received=8, quantity_remaining=8, unit_cost=720,
              produced_at=now - timedelta(days=1),
              expires_at=now + timedelta(days=10), supplier='ООО "МолокоПром"'),
        Batch(product_id=products['flour'].id, batch_number='FW-2026-005',
              quantity_received=25, quantity_remaining=25, unit_cost=55,
              produced_at=now - timedelta(days=3),
              expires_at=now + timedelta(days=30), supplier='ООО "Зерно"'),
        Batch(product_id=products['eggs'].id, batch_number='EG-2026-010',
              quantity_received=120, quantity_remaining=118, unit_cost=12,
              produced_at=now - timedelta(days=1),
              expires_at=now + timedelta(days=14), supplier='ООО "Птицефабрика"'),
        Batch(product_id=products['oil'].id, batch_number='OL-2026-002',
              quantity_received=10, quantity_remaining=10, unit_cost=150,
              produced_at=now - timedelta(hours=8),
              expires_at=now + timedelta(days=45), supplier='ООО "Масло"'),
        # Истекают сегодня / через 1 день — для демо стоп-листа и рекомендаций
        Batch(product_id=products['tomato'].id, batch_number='TM-2026-002',
              quantity_received=5, quantity_remaining=5, unit_cost=180,
              produced_at=now - timedelta(days=2),
              expires_at=now + timedelta(hours=10), supplier='ООО "Ферма"'),
        Batch(product_id=products['milk'].id, batch_number='MK-2026-004',
              quantity_received=20, quantity_remaining=20, unit_cost=65,
              produced_at=now - timedelta(days=3),
              expires_at=now + timedelta(hours=14), supplier='ООО "МолокоПром"'),
        Batch(product_id=products['chicken'].id, batch_number='CH-2026-002',
              quantity_received=10, quantity_remaining=10, unit_cost=350,
              produced_at=now - timedelta(days=3),
              expires_at=now + timedelta(days=1), supplier='ООО "Агро"'),
    ]
    db.add_all(batches)
    await db.flush()

    # --- Блюда и рецепты -------------------------------------------------
    dishes = [
        Dish(code='DSH-001', name='Куриный бульон', category='Первые блюда',
             sale_price=320, popularity_score=85, is_active=True),
        Dish(code='DSH-002', name='Картофельное пюре с отбивной',
             category='Основные блюда', sale_price=450,
             popularity_score=92, is_active=True),
        Dish(code='DSH-003', name='Омлет с сыром', category='Завтраки',
             sale_price=240, popularity_score=78, is_active=True),
        Dish(code='DSH-004', name='Сырники со сметаной', category='Завтраки',
             sale_price=290, popularity_score=88, is_active=True),
        Dish(code='DSH-005', name='Салат из помидоров', category='Холодные закуски',
             sale_price=180, popularity_score=70, is_active=True),
    ]
    db.add_all(dishes)
    await db.flush()

    recipes = [
        # Куриный бульон: курица 0.3 кг, картофель 0.2 кг
        RecipeItem(dish_id=dishes[0].id, product_id=products['chicken'].id,
                   quantity_per_portion=0.3, unit='kg', sort_order=1),
        RecipeItem(dish_id=dishes[0].id, product_id=products['potato'].id,
                   quantity_per_portion=0.2, unit='kg', sort_order=2),
        # Пюре с отбивной: телятина 0.2, картофель 0.25, молоко 0.05, масло 0.01
        RecipeItem(dish_id=dishes[1].id, product_id=products['beef'].id,
                   quantity_per_portion=0.2, unit='kg', sort_order=1),
        RecipeItem(dish_id=dishes[1].id, product_id=products['potato'].id,
                   quantity_per_portion=0.25, unit='kg', sort_order=2),
        RecipeItem(dish_id=dishes[1].id, product_id=products['milk'].id,
                   quantity_per_portion=0.05, unit='л', sort_order=3),
        RecipeItem(dish_id=dishes[1].id, product_id=products['oil'].id,
                   quantity_per_portion=0.01, unit='л', sort_order=4),
        # Омлет с сыром: яйца 2, сыр 0.05, молоко 0.03, масло 0.01
        RecipeItem(dish_id=dishes[2].id, product_id=products['eggs'].id,
                   quantity_per_portion=2, unit='шт', sort_order=1),
        RecipeItem(dish_id=dishes[2].id, product_id=products['cheese'].id,
                   quantity_per_portion=0.05, unit='kg', sort_order=2),
        RecipeItem(dish_id=dishes[2].id, product_id=products['milk'].id,
                   quantity_per_portion=0.03, unit='л', sort_order=3),
        RecipeItem(dish_id=dishes[2].id, product_id=products['oil'].id,
                   quantity_per_portion=0.01, unit='л', sort_order=4),
        # Сырники: сыр 0.15, мука 0.1, яйца 1, масло 0.02
        RecipeItem(dish_id=dishes[3].id, product_id=products['cheese'].id,
                   quantity_per_portion=0.15, unit='kg', sort_order=1),
        RecipeItem(dish_id=dishes[3].id, product_id=products['flour'].id,
                   quantity_per_portion=0.1, unit='kg', sort_order=2),
        RecipeItem(dish_id=dishes[3].id, product_id=products['eggs'].id,
                   quantity_per_portion=1, unit='шт', sort_order=3),
        RecipeItem(dish_id=dishes[3].id, product_id=products['oil'].id,
                   quantity_per_portion=0.02, unit='л', sort_order=4),
        # Салат из помидоров: помидоры 0.15, масло 0.01
        RecipeItem(dish_id=dishes[4].id, product_id=products['tomato'].id,
                   quantity_per_portion=0.15, unit='kg', sort_order=1),
        RecipeItem(dish_id=dishes[4].id, product_id=products['oil'].id,
                   quantity_per_portion=0.01, unit='л', sort_order=2),
    ]
    db.add_all(recipes)
    await db.commit()
