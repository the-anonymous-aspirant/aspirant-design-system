import { expect, test } from '@playwright/test'

// AspSplitPane pinPrimary (system_3 #15491, §3.204 Decision 2). Below md the
// stacked primary pane sticks to the top of the page while it is at most 40%
// of the viewport high, paints --surface-page while stuck, and the open
// watcher lands the secondary just below it. From md up the prop changes no
// rect. Every pinned read has a pin=0 control that must read differently, so
// a suite where the prop did nothing would go red.

const FIXTURE = '/tests/e2e/fixtures/split-pane-pin.html'
const PHONE = { width: 390, height: 844 }

const primary = (page) => page.locator('.split-pane__primary')
const secondary = (page) => page.locator('.split-pane__secondary')
const topOf = (loc) => loc.evaluate((el) => el.getBoundingClientRect().top)

const load = async (page, query) => {
  await page.goto(`${FIXTURE}?${query}`)
  await expect(page.locator('#board')).toBeVisible()
}

const scrollToFraction = async (page, f) => {
  await page.evaluate((frac) => {
    const max = document.documentElement.scrollHeight - window.innerHeight
    window.scrollTo(0, Math.round(max * frac))
  }, f)
  // One frame for sticky layout to settle after the jump.
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r())))
}

test.describe('below md (390x844)', () => {
  test.use({ viewport: PHONE })

  test('a 250px primary stays at the viewport top through the secondary', async ({ page }) => {
    await load(page, 'h=250')
    await expect(page.locator('.split-pane')).toHaveClass(/split-pane--pinned/)
    // At the top of the scroll the pane sits in flow, below the toggle.
    expect(await topOf(primary(page))).toBeGreaterThan(0)
    for (const f of [0.5, 1]) {
      await scrollToFraction(page, f)
      expect(Math.abs(await topOf(primary(page))), `primary top at scroll ${f}`).toBeLessThan(1)
    }
  })

  test('control: without pinPrimary the same primary scrolls away', async ({ page }) => {
    await load(page, 'h=250&pin=0')
    await expect(page.locator('.split-pane')).not.toHaveClass(/split-pane--pinned/)
    await scrollToFraction(page, 1)
    expect(await topOf(primary(page))).toBeLessThan(-1000)
  })

  test('a 400px primary (over 40% of 844) is not pinned and scrolls away', async ({ page }) => {
    await load(page, 'h=400')
    await expect(page.locator('.split-pane')).not.toHaveClass(/split-pane--pinned/)
    await scrollToFraction(page, 1)
    expect(await topOf(primary(page))).toBeLessThan(-1000)
  })

  test('the cap is re-read on resize: 250px unpins in a 500px-high viewport', async ({ page }) => {
    await load(page, 'h=250')
    await expect(page.locator('.split-pane')).toHaveClass(/split-pane--pinned/)
    await page.setViewportSize({ width: 390, height: 500 })
    await expect(page.locator('.split-pane')).not.toHaveClass(/split-pane--pinned/)
    await page.setViewportSize(PHONE)
    await expect(page.locator('.split-pane')).toHaveClass(/split-pane--pinned/)
  })

  for (const theme of ['light', 'dark']) {
    test(`pinned, the primary paints --surface-page and hides what passes under it (${theme})`, async ({ page }) => {
      await load(page, `h=250&theme=${theme}`)
      await scrollToFraction(page, 0.5)
      // body paints --surface-page in the fixture, so it resolves the token.
      const [surface, paint] = await Promise.all([
        page.evaluate(() => getComputedStyle(document.body).backgroundColor),
        primary(page).evaluate((el) => getComputedStyle(el).backgroundColor),
      ])
      expect(paint).toBe(surface)
      expect(paint).not.toBe('rgba(0, 0, 0, 0)')
      // The striped panel is scrolled under the pane here; the point in the
      // pane's middle must hit the pane, not the panel beneath it.
      const hit = await page.evaluate(() => {
        const el = document.elementFromPoint(195, 125)
        return el && el.closest('.split-pane__primary') ? 'primary' : el && el.id
      })
      expect(hit).toBe('primary')
    })
  }

  test('control: not pinned, the primary paints nothing', async ({ page }) => {
    for (const q of ['h=250&pin=0', 'h=400']) {
      await load(page, q)
      const paint = await primary(page).evaluate((el) => getComputedStyle(el).backgroundColor)
      expect(paint, q).toBe('rgba(0, 0, 0, 0)')
    }
  })

  test('opening lands the secondary just below the pinned primary, not under it', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await load(page, 'h=250&open=0')
    await page.locator('#toggle').click()
    await expect(secondary(page)).toBeVisible()
    await expect
      .poll(async () => {
        const [p, s] = await Promise.all([
          primary(page).evaluate((el) => el.getBoundingClientRect()),
          secondary(page).evaluate((el) => el.getBoundingClientRect()),
        ])
        return { pTop: Math.round(p.top), gap: Math.round(s.top - p.bottom) }
      })
      .toEqual({ pTop: 0, gap: 0 })
  })
})

test('at 1440x900 pinPrimary changes no rect', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const rects = async (q) => {
    await load(page, q)
    const out = []
    for (const f of [0, 0.5, 1]) {
      await scrollToFraction(page, f)
      out.push(
        await page.evaluate(() =>
          ['.split-pane__primary', '.split-pane__secondary'].map((s) => {
            const r = document.querySelector(s).getBoundingClientRect()
            return [r.top, r.left, r.width, r.height]
          })
        )
      )
    }
    return out
  }
  const off = await rects('h=250&pin=0')
  const on = await rects('h=250')
  expect(on).toEqual(off)
  await expect(page.locator('.split-pane')).not.toHaveClass(/split-pane--pinned/)
})
