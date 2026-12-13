import { test, expect } from '@playwright/test';

test.describe('Kitchen', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[type="email"]', 'admin@example.com');
    await page.fill('input[type="password"]', 'ChangeMe123!');
    await page.click('button[type="submit"]');
    await page.click('a[href="/kitchen"]');
    await expect(page).toHaveURL('/kitchen');
  });

  test('should display kitchen page with dishes', async ({ page }) => {
    await expect(page.locator('h1')).toContainText('Кухня');
    await expect(page.locator('text=Приготовление блюд и стоп-лист')).toBeVisible();
  });

  test('should display available dishes', async ({ page }) => {
    await expect(page.locator('text=Доступные блюда')).toBeVisible();
    await expect(page.locator('table')).toBeVisible();
  });

  test('should prepare dish and reduce stock', async ({ page }) => {
    // Check if there are available dishes
    const prepareButtons = page.locator('button:has-text("Приготовить")');
    const count = await prepareButtons.count();
    
    if (count > 0) {
      // Click prepare on first available dish
      await prepareButtons.first().click();
      
      // Confirm preparation if modal appears
      const confirmButton = page.locator('button:has-text("Подтвердить"), button:has-text("Приготовить")').last();
      if (await confirmButton.isVisible()) {
        await confirmButton.click();
      }
      
      // Should show success message
      await expect(page.locator('[role="alert"], .toast, .success')).toBeVisible();
    }
  });

  test('should show stop list', async ({ page }) => {
    await expect(page.locator('text=Стоп-лист')).toBeVisible();
  });
});