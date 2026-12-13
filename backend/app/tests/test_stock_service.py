from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest

from app.models.batch import Batch
from app.models.dish import Dish, RecipeItem
from app.models.product import Product
from app.services.stock_service import (
    calc_dish_availability,
    get_stock_levels,
    write_off_for_dish,
)


def make_product() -> Product:
    return Product(
        sku=f"SERVICE-{uuid4().hex[:10].upper()}",
        name="Service test product",
        unit="kg",
        min_stock_level=2,
        is_active=True,
    )


@pytest.mark.asyncio
async def test_prepare_returns_exact_movements_cost_and_user(db_session, admin_user):
    product = make_product()
    db_session.add(product)
    await db_session.flush()

    now = datetime.now(UTC)
    first_batch = Batch(
        product_id=product.id,
        batch_number="FIRST",
        quantity_received=2,
        quantity_remaining=2,
        unit_cost=10,
        produced_at=now - timedelta(days=10),
        expires_at=now + timedelta(days=1),
    )
    second_batch = Batch(
        product_id=product.id,
        batch_number="SECOND",
        quantity_received=3,
        quantity_remaining=3,
        unit_cost=20,
        produced_at=now - timedelta(days=5),
        expires_at=now + timedelta(days=5),
    )
    db_session.add_all([first_batch, second_batch])

    dish = Dish(code=f"DISH-{uuid4().hex[:8].upper()}", name="Two batch dish", sale_price=250)
    db_session.add(dish)
    await db_session.flush()
    db_session.add(
        RecipeItem(
            dish_id=dish.id,
            product_id=product.id,
            quantity_per_portion=1.5,
            unit="kg",
            sort_order=1,
        )
    )
    await db_session.flush()

    write_offs = await write_off_for_dish(
        db_session,
        dish.id,
        portions=2,
        user_id=admin_user.id,
        notes="Service preparation",
    )

    assert [item.batch.id for item in write_offs] == [first_batch.id, second_batch.id]
    assert [item.quantity for item in write_offs] == [2.0, 1.0]
    assert sum(item.cost for item in write_offs) == 40.0
    assert all(item.movement.user_id == admin_user.id for item in write_offs)
    assert all(item.movement.notes == "Service preparation" for item in write_offs)
    assert float(first_batch.quantity_remaining) == 0
    assert float(second_batch.quantity_remaining) == 2
    assert await calc_dish_availability(db_session, dish.id) == 1


@pytest.mark.asyncio
async def test_prepare_validates_all_stock_before_changing_batches(db_session, admin_user):
    product = make_product()
    other_product = make_product()
    db_session.add_all([product, other_product])
    await db_session.flush()

    now = datetime.now(UTC)
    batch = Batch(
        product_id=product.id,
        batch_number="LIMITED",
        quantity_received=5,
        quantity_remaining=5,
        unit_cost=10,
        produced_at=now,
        expires_at=now + timedelta(days=2),
    )
    db_session.add(batch)
    dish = Dish(code=f"DISH-{uuid4().hex[:8].upper()}", name="Incomplete dish", sale_price=100)
    db_session.add(dish)
    await db_session.flush()
    db_session.add_all(
        [
            RecipeItem(dish_id=dish.id, product_id=product.id, quantity_per_portion=1, unit="kg"),
            RecipeItem(
                dish_id=dish.id,
                product_id=other_product.id,
                quantity_per_portion=1,
                unit="kg",
                sort_order=2,
            ),
        ]
    )
    await db_session.flush()

    with pytest.raises(Exception):
        await write_off_for_dish(db_session, dish.id, portions=1, user_id=admin_user.id)

    assert float(batch.quantity_remaining) == 5


@pytest.mark.asyncio
async def test_stock_levels_include_empty_products_and_aggregate_batches(db_session):
    empty_product = make_product()
    stocked_product = make_product()
    db_session.add_all([empty_product, stocked_product])
    await db_session.flush()

    now = datetime.now(UTC)
    db_session.add_all(
        [
            Batch(
                product_id=stocked_product.id,
                batch_number="STOCK-1",
                quantity_received=2,
                quantity_remaining=2,
                unit_cost=10,
                produced_at=now,
                expires_at=now + timedelta(days=1),
            ),
            Batch(
                product_id=stocked_product.id,
                batch_number="STOCK-2",
                quantity_received=3,
                quantity_remaining=3,
                unit_cost=10,
                produced_at=now,
                expires_at=now + timedelta(days=3),
            ),
        ]
    )
    await db_session.flush()

    levels = {item["product_id"]: item for item in await get_stock_levels(db_session)}

    assert levels[empty_product.id]["total_quantity"] == 0
    assert levels[empty_product.id]["batches_count"] == 0
    assert levels[empty_product.id]["is_low_stock"] is True
    assert levels[stocked_product.id]["total_quantity"] == 5
    assert levels[stocked_product.id]["batches_count"] == 2
    assert levels[stocked_product.id]["is_low_stock"] is False
