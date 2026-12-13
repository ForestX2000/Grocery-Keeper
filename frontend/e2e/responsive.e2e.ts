import { test, expect, type Page } from '@playwright/test'

test.use({ serviceWorkers: 'block' })

const user = {
  id: 1, role: 'admin', email: 'admin@example.org', is_active: true,
  full_name: 'Владимир Владимирович Смирнов-Александров (администратор)',
}
const product = { id: 1, sku: 'TM-101', name: 'Томаты розовые фермерские', unit: 'кг', total_stock: 12, batches_count: 1, min_stock_level: 5 }
const batch = {
  id: 1, batch_number: 'ТМ-2026-001', product, product_id: 1, unit_cost: 102.33,
  quantity_received: 40, quantity_remaining: 12, expires_at: new Date(Date.now() + 86400000).toISOString(),
  produced_at: new Date().toISOString(),
}
const dish = {
  id: 1, code: 'VEG-01', name: 'Салат из свежих томатов с моцареллой', category: 'Холодные закуски',
  sale_price: 1300, is_active: true, is_in_stop_list: true, available_portions: 0,
  recipe_items: [{ id: 1, product, quantity_per_portion: 0.3, unit: 'кг' }],
}
const data: Record<string, unknown> = {
  '/auth/me': user, '/users': [user], '/products': [product], '/batches': [batch], '/dishes': [dish],
  '/stop-list': [{ id: 1, dish, dish_id: 1, reason: 'Не хватает ингредиентов' }],
  '/stock/levels': [{ product_id: 1, batches_count: 1, total_value: 1227.96 }],
  '/stock/movements': [{ id: 1, movement_type: 'in', batch, user, created_at: batch.produced_at, quantity: 12 }],
  '/recommendations/expiring': [{ ...batch, batch_id: 1, product_name: product.name, unit: 'кг', days_until_expiry: 1 }],
  '/reports/sales': { total_revenue: 1254253.45, total_portions: 123, total_cost: 1134159, total_profit: 120094.45, items: [] },
  '/reports/waste': { items: [] }, '/reports/waste-summary': { top_wasted_products: [] },
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('auth-storage', JSON.stringify({ state: { accessToken: 'test-only' }, version: 0 }))
  })
  await page.route('https://**', route => route.abort())
  await page.route('**/api/v1/**', route => {
    const url = new URL(route.request().url())
    return route.fulfill({ json: data[url.pathname.replace('/api/v1', '')] ?? [] })
  })
})

async function checkLayout(page: Page) {
  await expect(page.locator('main h1')).toBeVisible()
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width)
  const errors = await page.locator('.card-header, .stat-card, .header-popup, .modal-body, .dashboard-controls').evaluateAll(nodes =>
    nodes.filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.className))
  expect(errors).toEqual([])
}

for (const width of [320, 390, 768, 900, 1025, 1440]) {
  test('Вёрстка с заполненными данными, ширина ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/dashboard')
    const summary = page.locator('summary').getByText(product.name)
    await expect(summary).toBeVisible()
    expect((await summary.boundingBox())!.width).toBeGreaterThan(100)
    await checkLayout(page)
    const field = page.locator('main input[type=search]')
    const searchBox = (await field.boundingBox())!
    const refresh = (await page.getByRole('button', { name: 'Обновить', exact: true }).boundingBox())!
    expect(refresh.y).toBeCloseTo(searchBox.y, 0)
    expect(refresh.x).toBeGreaterThan(searchBox.x + searchBox.width)
    if (width > 768) {
      expect((await page.locator('header input').boundingBox())!.width).toBeGreaterThan(220)
    }
    for (const path of ['recipes', 'admin', 'warehouse', 'kitchen', 'reports', 'settings']) {
      await page.goto('/' + path)
      if (path === 'recipes') await expect(page.getByText(dish.name)).toBeVisible()
      await checkLayout(page)
    }
  })
}

test('Диалоги, уведомления и фокус на телефоне', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('/dashboard')
  const trigger = page.getByRole('button', { name: 'Поиск', exact: true })
  await trigger.click()
  const dialog = page.getByRole('dialog')
  const search = dialog.getByRole('searchbox')
  await expect(search).toBeFocused()
  await search.fill('томат')
  await expect(dialog.getByText(product.name, { exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(trigger).toBeFocused()
  await page.getByRole('button', { name: /уведомлений/ }).click()
  await expect(page.locator('.header-popup')).toBeInViewport({ ratio: 1 })
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Открыть меню' }).click()
  await dialog.getByRole('link', { name: 'Склад' }).click()
  await page.getByRole('button', { name: 'Приёмка партии' }).click()
  await expect(dialog).toBeVisible()
  await checkLayout(page)
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await page.getByRole('button', { name: 'Добавить партию' }).click()
  await expect(dialog.getByRole('combobox')).toHaveValue(String(product.id))
  await expect(page.getByTitle('Архивировать')).toHaveCount(0)
})

test('Смена ширины не оставляет открытые меню поверх страницы', async ({ page }) => {
  await page.goto('/dashboard')
  await page.getByRole('button', { name: 'Свернуть меню' }).click()
  await page.setViewportSize({ width: 390, height: 800 })
  await page.getByRole('button', { name: 'Открыть меню' }).click()
  await expect(page.getByRole('dialog').getByText('Дашборд')).toBeVisible()
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Раскрыть меню' })).toBeVisible()
})

test('Поиск и обновление дашборда', async ({ page }) => {
  await page.goto('/dashboard')
  await page.locator('header input').fill('томат')
  await expect(page.getByRole('region', { name: 'Результаты поиска' })).toContainText(product.name)
  const field = page.locator('main input')
  await field.fill('ТМ-2026')
  await expect(page.locator('summary')).toContainText(product.name)
  await expect(page.getByText('Блюда не найдены')).toBeVisible()
  await field.fill('другой продукт')
  await expect(page.locator('summary')).toHaveCount(0)
  await field.clear()
  const refetch = page.waitForRequest('**/stock/levels')
  await page.getByRole('button', { name: 'Обновить', exact: true }).click()
  await refetch
})

test('Поиск не отправляет пустые значения типизированных фильтров', async ({ page }) => {
  for (const [path, endpoint] of [['admin', 'users'], ['warehouse', 'products'], ['recipes', 'dishes']]) {
    await page.goto('/' + path)
    const request = page.waitForRequest(r => {
      const url = new URL(r.url())
      return url.pathname.endsWith('/' + endpoint) && url.searchParams.get('search') === 'ABC'
    })
    await page.locator('main input[type=search]').fill('ABC')
    const params = new URL((await request).url()).searchParams
    expect(params.has('role')).toBe(false)
    expect(params.has('category_id')).toBe(false)
  }
})

for (const width of [320, 1366]) {
  test('Редактирование и сохранение рецепта, ширина ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    const potato = { id: 3, name: 'Картофель', sku: 'PROD-003', unit: 'kg' }
    const milk = { id: 5, name: 'Молоко', sku: 'PROD-005', unit: 'л' }
    const details = { ...dish, recipe_items: [], recipe_revision: 'v1' }
    await page.route('**/products?**', route => route.fulfill({ json: [potato, milk] }))
    await page.route('**/dishes?**', route => route.fulfill({ json: [details] }))
    const attempts: unknown[] = []
    await page.route('**/dishes/1', route => {
      if (route.request().method() === 'GET') return route.fulfill({ json: details })
      attempts.push(route.request().postDataJSON())
      if (attempts.length === 1) return route.fulfill({ status: 503, json: {} })
      return route.fulfill({ json: dish })
    })
    await page.goto('/recipes')
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    await button('Составить рецепт').click()
    const editor = page.getByRole('dialog')
    const products = editor.getByLabel('Продукт', { exact: true })
    const units = editor.getByLabel('Ед. изм.', { exact: true })
    const amounts = editor.getByLabel('Количество', { exact: true })
    await products.first().selectOption('3')
    await expect(units.first().locator('option:checked')).toHaveText('кг')
    await amounts.first().fill('0.0001')
    await button('Сохранить рецепт').click()
    await expect(editor.getByRole('alert')).toHaveText('До трёх знаков после запятой')
    expect(attempts).toHaveLength(0)
    await amounts.first().fill('0,003')
    await units.first().selectOption('small')
    await expect(amounts.first()).toHaveValue('3')
    await button('Примечание — Картофель').click()
    await editor.getByLabel('Примечание', { exact: true }).fill('Отварить')
    await button('Добавить ингредиент').click()
    await expect(products.last().locator('option[value="3"]')).toHaveCount(0)
    await products.last().selectOption('5')
    await amounts.last().fill('0.05')
    await button('Выше — Молоко').click()
    await checkLayout(page)
    const cancel = await button('Отмена').locator('span').boundingBox()
    expect(cancel!.height).toBeLessThan(30)
    await button('Сохранить рецепт').click()
    await expect(editor.getByRole('alert')).toContainText('Не удалось сохранить')
    await expect(amounts.last()).toHaveValue('3')
    await button('Сохранить рецепт').click()
    await expect(editor).toHaveCount(0)
    expect(attempts).toHaveLength(2)
    expect(attempts[1]).toEqual({
      expected_recipe_revision: 'v1',
      recipe: [
        { product_id: 5, quantity_per_portion: 0.05, unit: 'л', sort_order: 0, notes: null },
        { product_id: 3, quantity_per_portion: 0.003, unit: 'kg', sort_order: 1, notes: 'Отварить' },
      ],
    })
  })
}
