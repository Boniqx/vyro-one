import { test as base, expect } from '@playwright/test'

const nonStoreCopy =
  /\b(?:demo|simulat(?:ed|ion)|staging|fake|test|sample|concept|supplier|alibaba|w610)\b/i

async function checkPanel(panel, title) {
  await expect(panel).toBeVisible()
  await expect(panel).toHaveAccessibleName(title)
  await expect(panel.locator('.sheet-content')).not.toContainText(nonStoreCopy)
  if (title !== 'Tech specs') {
    await expect(panel).toHaveAccessibleDescription('Demo only. No charges or shipments.')
    await expect(panel.locator('#checkout-notice')).toBeVisible()
  }
}

async function click(panel, name) {
  await panel.getByRole('button', { name, exact: true }).click()
}

const test = base.extend({
  page: async ({ page, baseURL }, use) => {
    const origin = new URL(baseURL).origin
    const blocked = []
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url())
      if (url.origin === origin || !/^https?:$/.test(url.protocol)) return route.continue()
      blocked.push(url.origin)
      await route.abort()
    })
    await use(page)
    expect(blocked, 'Checkout must make no external requests').toEqual([])
  },
})

test('tech specs lead to editable lens, fit and quantity choices', async ({ page }) => {
  await page.goto('/')
  const panel = page.getByRole('dialog')
  await page.locator('[data-popup="specs"]').click()
  await checkPanel(panel, 'Tech specs')
  await expect(panel.getByText('Camera', { exact: true })).toBeVisible()
  await expect(panel.getByRole('link')).toHaveCount(0)
  await click(panel, 'Choose your lenses')
  await checkPanel(panel, 'Vyro One')
  await expect(panel.getByRole('button', { name: 'Fewer pairs' })).toBeDisabled()
  await click(panel, 'Amber lenses')
  await click(panel, 'Wide')
  await click(panel, 'More pairs')
  await expect(panel.getByRole('status')).toHaveText('6 in stock')
  await expect(panel.locator('.total')).toContainText('$298')
  await click(panel, 'Checkout')
  await checkPanel(panel, 'Checkout')
  await expect(panel.locator('.mini')).toContainText('Amber · Wide · Qty 2')
  await expect(panel.getByText('VY-ONE-BLK-AMBER-W')).toBeVisible()
  await expect(panel.locator('dl')).toContainText('$298')
  await expect(panel.getByText('Visa •••• 4242')).toBeVisible()
  await expect(panel.locator('input, textarea, iframe')).toHaveCount(0)
  await click(panel, 'Back')
  await expect(panel.getByRole('button', { name: 'Wide', pressed: true })).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Amber lenses', pressed: true })).toBeVisible()
  await click(panel, 'Fewer pairs')
  await expect(panel.locator('.total')).toContainText('$149')
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
})

test('order status progresses to delivery and the same receipt survives a reload', async ({ page }) => {
  await page.clock.install()
  await page.goto('/')
  const panel = page.getByRole('dialog')
  await page.locator('.purchase button').click()
  await click(panel, 'Clear lenses')
  await click(panel, 'Checkout')
  await click(panel, 'Place order')
  await checkPanel(panel, 'Order VY-1001')
  await expect(panel.getByText('VYUS1001')).toBeVisible()
  const currentStep = panel.locator('[aria-current="step"]')
  await expect(currentStep).toHaveText('Order received')
  for (const step of ['Packed', 'Shipped', 'Delivered']) {
    await page.clock.fastForward(4000)
    await expect(currentStep).toHaveText(step)
  }
  await page.reload()
  await page.locator('.purchase button').click()
  await click(panel, 'Clear lenses')
  await expect(panel.getByRole('status')).toHaveText('13 in stock')
  await click(panel, 'Order history')
  await checkPanel(panel, 'Order history')
  await expect(panel.locator('[data-act="track"]')).toHaveCount(1)
  await panel.getByRole('button', { name: /VY-1001/ }).click()
  await checkPanel(panel, 'Order VY-1001')
  await expect(panel.getByText('VYUS1001')).toBeVisible()
  await expect(currentStep).toHaveText('Delivered')
  await click(panel, 'Back to Vyro One')
  await expect(panel).toBeHidden()
})

test('selling out one fit blocks checkout until order history is deliberately cleared', async ({
  page,
}) => {
  await page.goto('/')
  const panel = page.getByRole('dialog')
  await page.locator('.purchase button').click()
  await click(panel, 'Amber lenses')
  await click(panel, 'Wide')
  for (let count = 1; count < 6; count++) await click(panel, 'More pairs')
  await expect(panel.getByRole('button', { name: 'More pairs' })).toBeDisabled()
  await click(panel, 'Checkout')
  await click(panel, 'Place order')
  await click(panel, 'Order history')
  await click(panel, 'Clear order history')
  await checkPanel(panel, 'Clear order history?')
  await click(panel, 'Cancel')
  await expect(panel.locator('[data-act="track"]')).toHaveCount(1)
  await click(panel, 'Choose your lenses')
  await expect(panel.getByRole('status')).toHaveText('12 in stock')
  await click(panel, 'Wide')
  await expect(panel.getByRole('status')).toHaveText('Out of stock')
  await expect(panel.getByRole('button', { name: 'Checkout' })).toBeDisabled()
  await click(panel, 'Order history')
  await click(panel, 'Clear order history')
  await click(panel, 'Clear history')
  await expect(panel.getByText('No orders yet.')).toBeVisible()
  await page.reload()
  await page.locator('.purchase button').click()
  await click(panel, 'Amber lenses')
  await click(panel, 'Wide')
  await expect(panel.getByRole('status')).toHaveText('6 in stock')
  await click(panel, 'Order history')
  await expect(panel.getByText('No orders yet.')).toBeVisible()
  await click(panel, 'Close')
  await expect(panel).toBeHidden()
})
