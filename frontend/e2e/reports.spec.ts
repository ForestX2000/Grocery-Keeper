import { test, expect } from '@playwright/test';

test.describe('Reports', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[type="email"]', 'admin@example.com');
    await page.fill('input[type="password"]', 'ChangeMe123!');
    await page.click('button[type="submit"]');
    await page.click('a[href="/reports"]');
    await expect(page).toHaveURL('/reports');
  });

  test('should display reports page with tabs', async ({ page }) => {
    await expect(page.locator('h1')).toContainText('Отчёты и аналитика');
    await expect(page.locator('text=Финансовые показатели, продажи и списания')).toBeVisible();
    
    // Check all tabs are present
    await expect(page.locator('button:has-text("Сводка")')).toBeVisible();
    await expect(page.locator('button:has-text("По блюдам")')).toBeVisible();
    await expect(page.locator('button:has-text("Списания")')).toBeVisible();
    await expect(page.locator('button:has-text("Оборачиваемость")')).toBeVisible();
    await expect(page.locator('button:has-text("Склад")')).toBeVisible();
  });

  test('should switch between tabs', async ({ page }) => {
    // Default should be Summary
    await expect(page.locator('button:has-text("Сводка")')).toHaveClass(/border-primary/);
    
    // Click Dishes tab
    await page.click('button:has-text("По блюдам")');
    await expect(page.locator('button:has-text("По блюдам")')).toHaveClass(/border-primary/);
    await expect(page.locator('text=Детализация по блюдам')).toBeVisible();
    
    // Click Waste tab
    await page.click('button:has-text("Списания")');
    await expect(page.locator('button:has-text("Списания")')).toHaveClass(/border-primary/);
    await expect(page.locator('text=Списания и потери')).toBeVisible();
    
    // Click Turnover tab
    await page.click('button:has-text("Оборачиваемость")');
    await expect(page.locator('button:has-text("Оборачиваемость")')).toHaveClass(/border-primary/);
    
    // Click Stock tab
    await page.click('button:has-text("Склад")');
    await expect(page.locator('button:has-text("Склад")')).toHaveClass(/border-primary/);
    await expect(page.locator('text=Отчёт по складским остаткам')).toBeVisible();
  });

  test('should change date range', async ({ page }) => {
    const periodSelect = page.locator('select').first();
    await expect(periodSelect).toBeVisible();
    
    await periodSelect.selectOption('7d');
    await expect(periodSelect).toHaveValue('7d');
    
    await periodSelect.selectOption('90d');
    await expect(periodSelect).toHaveValue('90d');
  });

  test('should export reports', async ({ page }) => {
    // Test JSON export
    await page.selectOption('select[label="Формат"]', 'json');
    await expect(page.locator('select[label="Формат"]')).toHaveValue('json');
    
    const downloadPromise = page.waitForEvent('download');
    await page.click('button:has-text("Экспорт")');
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.json$/);
  });

  test('should display summary stats cards', async ({ page }) => {
    await expect(page.locator('text=Выручка')).toBeVisible();
    await expect(page.locator('text=Себестоимость')).toBeVisible();
    await expect(page.locator('text=Валовая прибыль')).toBeVisible();
    await expect(page.locator('text=Маржинальность')).toBeVisible();
    await expect(page.locator('text=Порций продано')).toBeVisible();
    await expect(page.locator('text=Средний чек')).toBeVisible();
  });

  test('should display top dishes table in summary', async ({ page }) => {
    await expect(page.locator('text=Топ блюд по выручке')).toBeVisible();
    await expect(page.locator('table')).toBeVisible();
    await expect(page.locator('th:has-text("Блюдо")')).toBeVisible();
    await expect(page.locator('th:has-text("Выручка")')).toBeVisible();
    await expect(page.locator('th:has-text("Прибыль")')).toBeVisible();
  });

  test('should display waste report', async ({ page }) => {
    await page.click('button:has-text("Списания")');
    await expect(page.locator('text=Списания и потери')).toBeVisible();
    await expect(page.locator('table')).toBeVisible();
    await expect(page.locator('th:has-text("Дата")')).toBeVisible();
    await expect(page.locator('th:has-text("Продукт")')).toBeVisible();
    await expect(page.locator('th:has-text("Причина")')).toBeVisible();
  });

  test('should display stock report', async ({ page }) => {
    await page.click('button:has-text("Склад")');
    await expect(page.locator('text=Отчёт по складским остаткам')).toBeVisible();
    await expect(page.locator('table')).toBeVisible();
    await expect(page.locator('th:has-text("SKU")')).toBeVisible();
    await expect(page.locator('th:has-text("Название")')).toBeVisible();
    await expect(page.locator('th:has-text("Остаток")')).toBeVisible();
    await expect(page.locator('th:has-text("Статус")')).toBeVisible();
  });
});