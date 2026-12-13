from datetime import UTC, datetime, timedelta
from unittest import IsolatedAsyncioTestCase

from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.api.deps import get_current_user, get_db
from app.api.v1.endpoints import dishes, stock
from app.core.exceptions import AppException, app_exception_handler, validation_exception_handler
from app.models.base import Base
from app.models.user import User, RoleEnum
from app.models.batch import Batch
from app.models.dish import Dish, RecipeItem
from app.models.product import Product
from app.models.stop_list import StopListEntry


class TestInventoryViews(IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        engine = create_async_engine("sqlite+aiosqlite://")
        self.addAsyncCleanup(engine.dispose)
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        sessions = async_sessionmaker(engine, expire_on_commit=False)
        now = datetime.now(UTC)
        async with sessions() as db:
            db.add_all([
                Product(id=1, name="Tomato", sku="TM-01", unit="kg"),
                Product(id=2, name="Milk", sku="ML-02", unit="л"),
                Dish(id=1, name="Salad", code="S-01"),
                Dish(id=2, name="Soup", code="S-02"),
                RecipeItem(dish_id=1, product_id=1, quantity_per_portion=0.1, unit="kg"),
                StopListEntry(dish_id=2, reason="Unavailable", auto_generated=False),
            ])
            for number, archived in enumerate([False, True], start=1):
                db.add(Batch(
                    product_id=1, batch_number=str(number), quantity_received=3,
                    quantity_remaining=1.2, unit_cost=10, produced_at=now,
                    expires_at=now + timedelta(days=2), is_archived=archived,
                ))
            await db.commit()

        async def test_session():
            async with sessions() as db:
                yield db
                await db.commit()

        app = FastAPI()
        app.include_router(dishes.router)
        app.include_router(stock.router)
        app.add_exception_handler(AppException, app_exception_handler)
        app.add_exception_handler(ValueError, validation_exception_handler)
        app.dependency_overrides[get_current_user] = lambda: User(role=RoleEnum.MANAGER)
        app.dependency_overrides[get_db] = test_session
        self.client = AsyncClient(transport=ASGITransport(app=app), base_url="http://test")
        self.addAsyncCleanup(self.client.aclose)

    async def get_json(self, path):
        response = await self.client.get(path)
        response.raise_for_status()
        return response.json()

    async def test_dish_search_and_details(self):
        basic = await self.get_json("/dishes?search=S-01")
        self.assertEqual(len(basic), 1)
        self.assertNotIn("recipe_items", basic[0])
        salad, soup = await self.get_json("/dishes?include_details=true")
        self.assertTrue(soup["is_in_stop_list"])
        self.assertEqual(soup["available_portions"], 0)
        self.assertEqual(salad["available_portions"], 12)
        self.assertEqual(salad["recipe_items"][0]["product"]["name"], "Tomato")
        self.assertEqual(salad, await self.get_json("/dishes/1"))
        self.assertEqual(basic, await self.get_json("/dishes?available_only=true"))

    async def test_stock_value_excludes_archived_batches(self):
        levels = await self.get_json("/stock/levels")
        tomato = next(level for level in levels if level["product_id"] == 1)
        self.assertEqual(tomato["total_value"], 12)
        self.assertEqual(tomato["batches_count"], 1)

    async def test_prepare_exactly_the_available_portions(self):
        dish = await self.get_json("/dishes/1")
        response = await self.client.post("/stock/prepare", json={
            "dish_id": 1, "portions": dish["available_portions"],
        })
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json()["written_off_batches"][0]["quantity"], 1.2)
        self.assertEqual((await self.get_json("/dishes/1"))["available_portions"], 0)

    async def test_recipe_save_order_and_concurrent_edit(self):
        original = await self.get_json("/dishes/1")
        item_id = original["recipe_items"][0]["id"]
        payload = {
            "recipe": [
                {"product_id": 1, "quantity_per_portion": 0.003, "sort_order": 1, "notes": "Dice"},
                {"product_id": 2, "quantity_per_portion": 0.05, "sort_order": 0, "unit": "л"},
            ],
            "expected_recipe_revision": original["recipe_revision"],
        }
        response = await self.client.patch("/dishes/1", json=payload)
        response.raise_for_status()
        saved = await self.get_json("/dishes/1")
        milk, tomato = saved["recipe_items"]
        self.assertEqual(milk["product_id"], 2)
        self.assertEqual(tomato["id"], item_id)
        self.assertEqual(tomato["notes"], "Dice")
        self.assertEqual(tomato["quantity_per_portion"], 0.003)
        self.assertEqual(tomato["unit"], "kg")
        self.assertNotEqual(saved["recipe_revision"], original["recipe_revision"])

        change = await self.client.patch(f"/dishes/1/recipe/{item_id}", json={"quantity_per_portion": 0.07})
        change.raise_for_status()
        conflict = await self.client.patch("/dishes/1", json={
            "recipe": [], "expected_recipe_revision": saved["recipe_revision"],
        })
        self.assertEqual(conflict.status_code, 409)
        self.assertEqual((await self.get_json("/dishes/1"))["recipe_items"][1]["quantity_per_portion"], 0.07)
        clear = await self.client.patch("/dishes/1", json={"recipe": []})
        clear.raise_for_status()
        self.assertEqual((await self.get_json("/dishes/1"))["recipe_items"], [])

    async def test_invalid_recipe_does_not_replace_saved_ingredients(self):
        original = await self.get_json("/dishes/1")
        tomato = {"product_id": 1, "quantity_per_portion": 0.003}
        milk = {"product_id": 2, "quantity_per_portion": 0.1}
        for item, status in [
            (tomato, 409), (dict(milk, product_id=404), 404), (dict(milk, unit="kg"), 422),
            (dict(milk, quantity_per_portion=0.0001), 422), (dict(milk, quantity_per_portion=0), 422),
            (dict(milk, quantity_per_portion=10000000), 422),
        ]:
            with self.subTest(item=item):
                response = await self.client.patch("/dishes/1", json={"recipe": [tomato, item]})
                self.assertEqual(response.status_code, status)
                self.assertEqual(await self.get_json("/dishes/1"), original)

    async def test_single_ingredient_stock_units_and_duplicates(self):
        item = {"product_id": 1, "quantity_per_portion": 0.003}
        response = await self.client.post("/dishes/2/recipe", json=item)
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()["unit"], "kg")
        self.assertEqual((await self.client.post("/dishes/2/recipe", json=item)).status_code, 409)
        path = f"/dishes/2/recipe/{response.json()['id']}"
        for bad in [{"unit": "г"}, {"quantity_per_portion": None}, {"quantity_per_portion": 0.0001}]:
            self.assertEqual((await self.client.patch(path, json=bad)).status_code, 422)
        change = await self.client.patch(path, json={"product_id": 2})
        self.assertEqual(change.json()["unit"], "л")
        self.assertEqual((await self.client.delete(path)).status_code, 204)
        self.assertEqual((await self.get_json("/dishes/2"))["recipe_items"], [])
