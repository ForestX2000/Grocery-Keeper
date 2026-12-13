import { test, expect } from '@playwright/test';

test.describe('Warehouse', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[type="email"]', 'admin@example.com');
    await page.fill('input[type="password"]', 'ChangeMe123!');
    await page.click('button[type="submit"]');
    await page.click('a[href="/warehouse"]');
    await expect(page).toHaveURL('/warehouse');
  });

  test('should display warehouse page with products list', async ({ page }) => {
    await expect(page.locator('h1')).toContainText('Склад');
    await expect(page.locator('text=Управление продуктами, партиями и остатками')).toBeVisible();
  });

  test('should have search functionality', async ({ page }) => {
    const searchInput = page.locator('input[placeholder="Поиск по названию или SKU..."]');
    await expect(searchInput).toBeVisible();
    await searchInput.fill('test');
    await expect(searchInput).toHaveValue('test');
  });

  test('should display products table with columns', async ({ page }) => {
    await expect(page.locator('table')).toBeVisible();
    await expect(page.locator('th:has-text("SKU")')).toBeVisible();
    await expect(page.locator('th:has-text("Название")')).toBeVisible();
    await expect(page.locator('th:has-text("Ед. изм.")')).toBeVisible();
    await expect(page.locator('th:has-text("Мин. уровень")')).toBeVisible();
    await expect(page.locator('th:has-text("Остаток")')).toBeVisible();
  });

  test('should open batch modal', async ({ page }) => {
    await page.click('button:has-text("Приёмка партии")');
    await expect(page.locator('text=Новая партия')).toBeVisible({ timeout: 10000 });
    await page.click('button:has-text("Отмена")');
    await expect(page.locator('text=Новая партиция')).toBeHidden();
  });
});