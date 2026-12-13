import { test, expect } from '@playwright/test';

test.describe('Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[type="email"]', 'admin@example.com');
    await page.fill('input[type="password"]', 'ChangeMe123!');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL('/dashboard');
  });

  test('should display dashboard with stats cards', async ({ page }) => {
    await expect(page.locator('h1')).toContainText('Дашборд');
    await expect(page.locator('text=Продуктов')).toBeVisible();
    await expect(page.locator('text=Активных партий')).toBeVisible();
    await expect(page.locator('text=Низкий остаток')).toBeVisible();
    await expect(page.locator('text=Истекает скоро')).toBeVisible();
    await expect(page.locator('text=В стоп-листе')).toBeVisible();
    await expect(page.locator('text=Стоимость остатков')).toBeVisible();
  });

  test('should display expiring batches section', async ({ page }) => {
    await expect(page.locator('text=Истекают сроки годности')).toBeVisible();
  });

  test('should display recent movements table', async ({ page }) => {
    await expect(page.locator('text=Последние движения склада')).toBeVisible();
    await expect(page.locator('table')).toBeVisible();
  });

  test('should have working search input', async ({ page }) => {
    const searchInput = page.locator('input[placeholder*="Поиск на дашборде"]');
    await expect(searchInput).toBeVisible();
    await searchInput.fill('test');
    await expect(searchInput).toHaveValue('test');
  });

  test('should navigate to other pages via sidebar', async ({ page }) => {
    await page.click('a[href="/warehouse"]');
    await expect(page).toHaveURL('/warehouse');
    await expect(page.locator('h1')).toContainText('Склад');
  });
});