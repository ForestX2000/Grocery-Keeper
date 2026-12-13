import { test, expect } from '@playwright/test';

test.describe('Navigation & UI', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[type="email"]', 'admin@example.com');
    await page.fill('input[type="password"]', 'ChangeMe123!');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL('/dashboard');
  });

  test('should navigate through all main pages via sidebar', async ({ page }) => {
    const routes = [
      { href: '/dashboard', title: 'Дашборд' },
      { href: '/warehouse', title: 'Склад' },
      { href: '/kitchen', title: 'Кухня' },
      { href: '/recipes', title: 'Рецепты и блюда' },
      { href: '/reports', title: 'Отчёты и аналитика' },
      { href: '/settings', title: 'Настройки' },
    ];

    for (const route of routes) {
      await page.click(`a[href="${route.href}"]`);
      await expect(page).toHaveURL(route.href);
      await expect(page.locator('h1')).toContainText(route.title);
      
      // Small delay to ensure page loads
      await page.waitForTimeout(500);
    }
  });

  test('should collapse and expand sidebar', async ({ page }) => {
    // Find collapse button
    const collapseButton = page.locator('button[aria-label*="Свернуть"]');
    await expect(collapseButton).toBeVisible();
    
    // Click to collapse
    await collapseButton.click();
    await expect(page.locator('.sidebar.collapsed')).toBeVisible();
    
    // Check that text labels are hidden
    await expect(page.locator('span:has-text("Дашборд")')).toBeHidden();
    
    // Click to expand
    const expandButton = page.locator('button[aria-label*="Раскрыть"]');
    await expandButton.click();
    await expect(page.locator('.sidebar:not(.collapsed)')).toBeVisible();
    await expect(page.locator('span:has-text("Дашборд")')).toBeVisible();
  });

  test('should open mobile menu on small screens', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    
    const mobileMenuButton = page.locator('button[aria-label*="Открыть меню"]');
    await expect(mobileMenuButton).toBeVisible();
    
    await mobileMenuButton.click();
    await expect(page.locator('.sidebar.open')).toBeVisible();
    
    // Click a nav item
    await page.click('a[href="/warehouse"]');
    await expect(page).toHaveURL('/warehouse');
    await expect(page.locator('.sidebar')).not.toHaveClass('open');
  });

  test('should show notifications dropdown', async ({ page }) => {
    const notificationButton = page.locator('button[aria-label*="уведомлений"]');
    await expect(notificationButton).toBeVisible();
    
    await notificationButton.click();
    await expect(page.locator('text=Уведомления')).toBeVisible();
    await expect(page.locator('text=Все прочитаны')).toBeVisible();
  });

  test('should show user info in header', async ({ page }) => {
    await expect(page.locator('text=System Administrator')).toBeVisible();
    await expect(page.locator('text=ADMIN')).toBeVisible();
  });

  test('should handle browser back/forward navigation', async ({ page }) => {
    await page.goto('/warehouse');
    await expect(page).toHaveURL('/warehouse');
    
    await page.goto('/kitchen');
    await expect(page).toHaveURL('/kitchen');
    
    await page.goBack();
    await expect(page).toHaveURL('/warehouse');
    
    await page.goForward();
    await expect(page).toHaveURL('/kitchen');
  });

  test('should not show empty pages on navigation', async ({ page }) => {
    await page.goto('/recipes');
    await expect(page.locator('h1')).toContainText('Рецепты');
    
    await page.goBack();
    await expect(page.locator('h1')).toContainText('Дашборд');
    
    await page.goForward();
    // Page should not be empty - should have content
    await expect(page.locator('h1')).toContainText('Рецепты');
    await expect(page.locator('button:has-text("Новое блюдо")')).toBeVisible();
  });
});