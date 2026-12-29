import { test, expect } from '@playwright/test'

test('static first view and a complete 3D product tour', async ({ page, request }, info) => {
  const response = await request.get('/')
  const html = await response.text()
  expect(html).toContain('<h1>Vyro One</h1>')
  expect(html).toContain('Your point of view.')
  expect(html).toContain('AI camera glasses')
  expect(html).toContain('>Demo</span>')
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 200))
  })
  const files = []
  page.on('request', (r) => files.push(r.url()))
  await page.goto('/')
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex,\s*nofollow/)
  await expect(page.getByRole('heading', { name: 'Vyro One' })).toBeVisible()
  await expect(page.getByText('Demo', { exact: true })).toBeInViewport()
  await page.evaluate(() => document.fonts.ready)
  expect(files.some((s) => /amber|clear|model-/.test(s))).toBeFalsy()
  const shots = process.env.SCREENSHOTS
  const capture = async (key) => {
    if (shots) await page.screenshot({ path: shots + '/' + info.project.name + key + '.png' })
  }
  await capture('hero')
  const button = page.getByRole('button', { name: 'Next chapter' })
  await page.mouse.wheel(0, 400)
  for (let i = 1; i <= 5; i++) {
    if (i !== 1) await button.click()
    await expect(page.locator('.stage')).toHaveAttribute('data-scene', String(i))
    await expect(page.locator('.purchase button')).toBeVisible()
    if (i < 5) {
      await expect(page.locator('.assembly canvas')).not.toHaveAttribute('hidden', '')
      await expect
        .poll(() => page.locator('canvas').evaluate((canvas) => canvas.height))
        .toBeGreaterThan(150)
      await expect(page.locator('.chapters')).toHaveCSS('opacity', '1')
      await expect(page.locator('.assembly .fallback')).not.toHaveAttribute('src', /.+/)
      await expect(page.locator('.callout')).toHaveCount(2)
      await expect(page.locator('.callout').first()).not.toBeEmpty()
      await expect(page.locator('canvas')).toBeVisible()
    } else await expect(page.locator('.finish')).toHaveCSS('opacity', '1')
    await capture(String(i))
  }
  await page.getByRole('button', { name: 'Replay tour' }).click()
  await expect(page.locator('.hero-copy')).toHaveCSS('opacity', '1')
  await page.locator('footer [data-lens=amber]').click()
  await expect(page.locator('.photos img')).toHaveAttribute('src', '/assets/amber.webp')
  expect(errors).toEqual([])
})
test('no WebGL uses stills without fetching the 3D bundle', async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : getContext.call(this, type, ...args)
    }
  })
  await page.goto('/')
  const scripts = []
  page.on('request', (request) => {
    if (request.resourceType() === 'script') scripts.push(request.url())
  })
  await page.getByRole('button', { name: 'Next chapter' }).click()
  await expect(page.locator('.chapters')).toHaveCSS('opacity', '1')
  await expect(page.locator('.fallback')).toHaveAttribute('src', '/assets/model-smoke1.webp')
  await expect(page.locator('.assembly canvas')).toBeHidden()
  expect(scripts).toEqual([])
})

test('reduced motion uses the stills and keeps navigation accessible', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.locator('.purchase').waitFor()
  await page.getByRole('button', { name: 'Next chapter' }).click()
  await expect(page.locator('.fallback')).toHaveAttribute('src', '/assets/model-smoke1.webp')
  await page.keyboard.press('End')
  await expect(page.locator('.stage')).toHaveAttribute('data-scene', '5')
  await page.keyboard.press('Home')
  await expect(page.locator('.stage')).toHaveAttribute('data-scene', '0')
})

test.describe('touch navigation', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 }, isMobile: true })
  test('a vertical swipe moves a single chapter, including in reverse', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    await page.locator('.purchase').waitFor()
    const session = await page.context().newCDPSession(page)
    let y = 460
    for (const [direction, expected] of [
      [-1, 1],
      [-1, 2],
      [1, 1],
      [1, 0],
    ]) {
      const send = (type) =>
        session.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: type === 'touchEnd' ? [] : [{ x: 172, y }],
        })
      await send('touchStart')
      for (let n = 0; n < 4; n++) {
        y += direction * 27
        await send('touchMove')
      }
      await send('touchEnd')
      await expect(page.locator('.stage')).toHaveAttribute('data-scene', String(expected))
    }
  })
})
