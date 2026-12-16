import { expect, test } from '@playwright/test'

// system_3 #14486: someone reads a chart that refreshes while they watch (Logs
// per minute, every 10 s) and asks what the value is now. The bars and the
// caption above them must give the same answer at every moment. A change to
// `data` alone updates the existing chart in place, in one frame; a change to
// anything else, or a theme flip, rebuilds it; first paint is unchanged.
// Fixture: tests/e2e/fixtures/chart-live-update.js.

const FIXTURE = '/tests/e2e/fixtures/chart-live-update.html'

const call = (page, fn, ...args) => page.evaluate(([f, a]) => window[f](...a), [fn, args])

// Every bar stands at the pixel its value maps to: nothing is growing toward it.
const expectAtRest = async (page, id) => {
  const bars = await call(page, '__bars', id)
  expect(bars.length).toBeGreaterThan(0)
  for (const [i, b] of bars.entries()) {
    expect(Math.abs(b.drawn - b.target), `bar ${i} of #${id} at its value`).toBeLessThan(0.5)
  }
}

test.describe('AspChart: a data-only change updates in place', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(FIXTURE)
    await expect(page.locator('.asp-chart[data-rendered="true"]')).toHaveCount(2)
  })

  test('first paint plays the entrance by default', async ({ page }) => {
    await expect.poll(() => call(page, '__animatedFrames', 'live')).toBeGreaterThan(0)
  })

  test('a data change keeps the instance and draws the new values in one frame', async ({
    page,
  }) => {
    // Let the first-paint entrance finish, so any motion seen later is the update's.
    await expect.poll(() => call(page, '__running', 'live'), { timeout: 5000 }).toBe(false)
    expect(await call(page, '__keep', 'live')).toBe(true)
    const fill = await call(page, '__fill', 'live')
    expect(typeof fill === 'string' && fill.length > 0, 'the palette themed the bars').toBe(true)

    // Three refreshes, as a timer would make them.
    expect(await call(page, '__resetFrames', 'live')).toBe(true)
    for (const values of [
      [10, 2, 9, 1, 12],
      [3, 3, 14, 6, 0],
      [7, 11, 4, 9, 5],
    ]) {
      const before = (await call(page, '__bars', 'live')).map((b) => b.drawn)
      await call(page, '__setData', values)
      expect(await call(page, '__same', 'live'), 'the same Chart.js instance').toBe(true)
      expect(await call(page, '__running', 'live'), 'no animation after the update').toBe(false)
      await expectAtRest(page, 'live')
      const after = (await call(page, '__bars', 'live')).map((b) => b.drawn)
      expect(after, 'the bars moved to the new values').not.toEqual(before)
      expect(await call(page, '__fill', 'live'), 'data drawn in place keeps its theme').toBe(fill)
    }
    // Give a replayed entrance time to draw, had one started.
    await page.waitForTimeout(300)
    expect(await call(page, '__animatedFrames', 'live'), 'no frame drawn mid-animation').toBe(0)
  })

  test('an options change rebuilds the chart', async ({ page }) => {
    expect(await call(page, '__keep', 'live')).toBe(true)
    await call(page, '__setOptions', { plugins: { legend: { display: true } } })
    await expect.poll(() => call(page, '__same', 'live')).toBe(false)
  })

  test('a theme flip rebuilds the chart', async ({ page }) => {
    expect(await call(page, '__keep', 'live')).toBe(true)
    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
    await expect.poll(() => call(page, '__same', 'live')).toBe(false)
  })

  test("the consumer's animation: false keeps first paint still", async ({ page }) => {
    expect(await call(page, '__animatedFrames', 'noanim')).toBe(0)
    await expectAtRest(page, 'noanim')
  })
})

test.describe('AspChart: first paint under prefers-reduced-motion', () => {
  test('a new chart has no entrance', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(FIXTURE)
    await expect(page.locator('.asp-chart[data-rendered="true"]')).toHaveCount(2)
    expect(await call(page, '__animatedFrames', 'live')).toBe(0)
    await expectAtRest(page, 'live')
  })
})
