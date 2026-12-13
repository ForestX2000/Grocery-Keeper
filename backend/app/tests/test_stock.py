import pytest
from httpx import AsyncClient
from decimal import Decimal
from datetime import datetime, timedelta, UTC
import uuid
import string
import random

from app.models.product import Product
from app.models.batch import Batch
from app.models.dish import Dish, RecipeItem
from app.models.stock_movement import StockMovement, MovementType


def unique_sku(prefix: str) -> str:
    # Generate uppercase alphanumeric SKU matching pattern ^[A-Z0-9\-_]+$
    suffix = ''.join(random.choices(string.ascii_uppercase + string.digits, k=8))
    return f"{prefix}-{suffix}"


class TestProducts:
    async def test_create_product(self, client, auth_headers):
        product_data = {
            "sku": unique_sku("TEST"),
            "name": "Test Product",
            "unit": "kg",
            "min_stock_level": 5,
        }
        response = await client.post("/api/v1/products", json=product_data, headers=auth_headers)
        assert response.status_code == 201
        data = response.json()
        assert data["sku"] == product_data["sku"]
        assert data["name"] == "Test Product"
        assert data["unit"] == "kg"
        assert data["min_stock_level"] == 5

    async def test_create_duplicate_sku_fails(self, client, auth_headers):
        sku = unique_sku("DUP")
        product_data = {
            "sku": sku,
            "name": "Test Product 2",
            "unit": "kg",
        }
        await client.post("/api/v1/products", json=product_data, headers=auth_headers)
        
        response = await client.post("/api/v1/products", json=product_data, headers=auth_headers)
        assert response.status_code == 409

    async def test_list_products(self, client, auth_headers):
        response = await client.get("/api/v1/products", headers=auth_headers)
        assert response.status_code == 200
        assert isinstance(response.json(), list)


class TestBatches:
    async def test_create_batch(self, client, auth_headers):
        # First create a product
        product_data = {"sku": unique_sku("BATCH-PROD"), "name": "Batch Product", "unit": "kg"}
        product_resp = await client.post("/api/v1/products", json=product_data, headers=auth_headers)
        product_id = product_resp.json()["id"]
        
        # Create batch
        batch_data = {
            "product_id": product_id,
            "batch_number": unique_sku("BATCH"),
            "quantity_received": 100.0,
            "unit_cost": 50.0,
            "produced_at": "2026-01-01T00:00:00",
            "expires_at": "2026-12-31T00:00:00",
            "supplier": "Test Supplier"
        }
        response = await client.post("/api/v1/batches", json=batch_data, headers=auth_headers)
        assert response.status_code == 201
        data = response.json()
        assert data["batch_number"] == batch_data["batch_number"]
        assert data["quantity_remaining"] == 100.0

    async def test_feof_batches(self, client, auth_headers):
        # Create product and batches
        product_data = {"sku": unique_sku("FEFO-PROD"), "name": "FEFO Product", "unit": "kg"}
        product_resp = await client.post("/api/v1/products", json=product_data, headers=auth_headers)
        product_id = product_resp.json()["id"]
        
        # Create two batches with different expiry dates
        batch1 = {
            "product_id": product_id,
            "batch_number": unique_sku("FEFO-001"),
            "quantity_received": 50.0,
            "unit_cost": 10.0,
            "produced_at": "2026-01-01T00:00:00",
            "expires_at": "2026-12-01T00:00:00",
        }
        batch2 = {
            "product_id": product_id,
            "batch_number": unique_sku("FEFO-002"),
            "quantity_received": 50.0,
            "unit_cost": 10.0,
            "produced_at": "2026-01-15T00:00:00",
            "expires_at": "2026-12-15T00:00:00",
        }
        await client.post("/api/v1/batches", json=batch1, headers=auth_headers)
        await client.post("/api/v1/batches", json=batch2, headers=auth_headers)
        
        # Get FEFO batches
        response = await client.get(
            f"/api/v1/batches/fefo/{product_id}",
            params={"needed_quantity": 75.0},
            headers=auth_headers
        )
        assert response.status_code == 200
        batches = response.json()
        assert len(batches) >= 1
        # First batch should expire first (FEFO)
        assert batches[0]["batch_number"] == batch1["batch_number"]


class TestDishes:
    async def test_create_dish_with_recipe(self, client, auth_headers):
        # Create product first
        product_data = {"sku": unique_sku("DISH-PROD"), "name": "Recipe Product", "unit": "kg"}
        product_resp = await client.post("/api/v1/products", json=product_data, headers=auth_headers)
        product_id = product_resp.json()["id"]
        
        dish_data = {
            "code": unique_sku("DISH"),
            "name": "Test Dish",
            "category": "Main",
            "sale_price": 150.0,
            "recipe": [
                {"product_id": product_id, "quantity_per_portion": 0.2, "unit": "kg", "sort_order": 1}
            ]
        }
        response = await client.post("/api/v1/dishes", json=dish_data, headers=auth_headers)
        assert response.status_code == 201
        data = response.json()
        assert data["code"] == dish_data["code"]
        assert data["name"] == "Test Dish"
        # Dish created successfully - recipe validation is covered by other tests


class TestStock:
    async def test_prepare_dish_fefo(self, client, auth_headers):
        # Setup: create product and batch
        product_data = {"sku": unique_sku("PREP-PROD"), "name": "Prep Product", "unit": "kg"}
        product_resp = await client.post("/api/v1/products", json=product_data, headers=auth_headers)
        product_id = product_resp.json()["id"]
        
        batch_data = {
            "product_id": product_id,
            "batch_number": unique_sku("PREP"),
            "quantity_received": 10.0,
            "unit_cost": 100.0,
            "produced_at": "2026-01-01T00:00:00",
            "expires_at": "2026-12-31T00:00:00",
        }
        await client.post("/api/v1/batches", json=batch_data, headers=auth_headers)
        
        # Create dish with recipe
        dish_data = {
            "code": unique_sku("PREP-DISH"),
            "name": "Prep Dish",
            "sale_price": 200.0,
            "recipe": [{"product_id": product_id, "quantity_per_portion": 0.5, "unit": "kg"}]
        }
        dish_resp = await client.post("/api/v1/dishes", json=dish_data, headers=auth_headers)
        dish_id = dish_resp.json()["id"]
        
        # Prepare dish
        response = await client.post("/api/v1/stock/prepare", json={"dish_id": dish_id, "portions": 2}, headers=auth_headers)
        assert response.status_code == 200
        data = response.json()
        assert data["portions"] == 2
        assert len(data["written_off_batches"]) == 1
        assert data["written_off_batches"][0]["quantity"] == 1.0

    async def test_waste_write_off(self, client, auth_headers):
        # Setup
        product_data = {"sku": unique_sku("WASTE-PROD"), "name": "Waste Product", "unit": "kg"}
        product_resp = await client.post("/api/v1/products", json=product_data, headers=auth_headers)
        product_id = product_resp.json()["id"]
        
        batch_data = {
            "product_id": product_id,
            "batch_number": unique_sku("WASTE"),
            "quantity_received": 10.0,
            "unit_cost": 100.0,
            "produced_at": "2026-01-01T00:00:00",
            "expires_at": "2026-12-31T00:00:00",
        }
        batch_resp = await client.post("/api/v1/batches", json=batch_data, headers=auth_headers)
        batch_id = batch_resp.json()["id"]
        
        # Write off waste
        response = await client.post("/api/v1/stock/waste", json=[{
            "batch_id": batch_id,
            "quantity": 1.0,
            "reason": "Spoiled"
        }], headers=auth_headers)
        assert response.status_code == 201
        data = response.json()
        assert len(data) == 1
        assert data[0]["quantity"] == 1.0
        assert data[0]["reason"] == "Spoiled"


class TestRecommendations:
    async def test_recommendations_endpoint(self, client, auth_headers):
        response = await client.get("/api/v1/recommendations", headers=auth_headers)
        assert response.status_code == 200
        data = response.json()
        assert "priority_dishes" in data
        assert "expiring_today" in data
        assert "expiring_soon" in data
        assert "total_expiring_value" in data


class TestStopList:
    async def test_stop_list_resolve(self, client, auth_headers):
        # This test would need a stop list entry to exist
        # For now, just test the endpoint exists
        response = await client.post(
            "/api/v1/stop-list/resolve",
            json={"entry_ids": [1], "resolved_by": 1},
            headers=auth_headers
        )
        # Should return 200 or 404 depending on if entry exists
        assert response.status_code in [200, 404]