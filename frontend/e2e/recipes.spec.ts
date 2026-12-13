import { test, expect } from '@playwright/test';

test.describe('Recipes', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[type="email"]', 'admin@example.com');
    await page.fill('input[type="password"]', 'ChangeMe123!');
    await page.click('button[type="submit"]');
    await page.click('a[href="/recipes"]');
    await expect(page).toHaveURL('/recipes');
    await page.waitForLoadState('networkidle');
  });

  test('should display recipes page with dishes list', async ({ page }) => {
    await expect(page.locator('h1')).toContainText('Рецепты и блюда');
    await expect(page.locator('text=Управление меню, рецептурами и нормами расхода')).toBeVisible({ timeout: 10000 });
  });

  test('should have search functionality', async ({ page }) => {
    const searchInput = page.locator('input[placeholder="Поиск по названию или коду..."]');
    await expect(searchInput).toBeVisible({ timeout: 10000 });
    await searchInput.fill('test');
    await expect(searchInput).toHaveValue('test');
  });

  test('should create new dish', async ({ page }) => {
    await page.click('button:has-text("Новое блюдо")');
    await expect(page.locator('text=Новое блюдо')).toBeVisible({ timeout: 15000 });
    
    await page.fill('input[label="Код блюда *"]', 'DISH-E2E-001', { timeout: 10000 });
    await page.fill('input[label="Название *"]', 'Test Dish E2E');
    await page.fill('input[label="Цена продажи"]', '500');
    await page.selectOption('select[label="Категория"]', 'Main');
    await page.fill('input[label="Время приготовления (мин)"]', '30');
    
    await page.click('button:has-text("Создать")');
    
    await expect(page.locator('text=DISH-E2E-001')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('text=Test Dish E2E')).toBeVisible();
  });

  test('should open recipe modal for a dish', async ({ page }) => {
    // Wait for dishes to load
    await page.waitForLoadState('networkidle');
    
    const recipeButtons = page.locator('button:has-text("Рецепт")');
    const count = await recipeButtons.count();
    
    if (count > 0) {
      await recipeButtons.first().click();
      await expect(page.locator('text=Рецепт')).toBeVisible({ timeout: 15000 });
      await page.click('button:has-text("Отмена")');
    }
  });
});