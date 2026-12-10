import { expect, test } from '@playwright/test'

import { AA, compositeOver, contrastRatio, parseColor } from '../../src/utils/color_contrast.js'

// system_3 #12384: "the operator reads a chart in the dark theme. Can they read
// what its axes are?" An axis title takes the ink and the face of its scale's
// tick labels; a consumer that sets its own title colour or font keeps it, and
// whether a title shows, its text and its size stay the consumer's.
// Fixture: tests/e2e/fixtures/chart-axis-titles.js (one slot per case).

for (const theme of ['light', 'dark']) {
  test.describe(`AspChart axis titles (${theme})`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(
        `/tests/e2e/fixtures/chart-axis-titles.html${theme === 'dark' ? '?theme=dark' : ''}`
      )
      await expect(page.locator('.asp-chart[data-rendered="true"]')).toHaveCount(4)
    })

    const scales = (page, id) => page.evaluate((i) => window.__scales(i), id)
    const bg = async (page, id) => parseColor(await page.evaluate((i) => window.__bg(i), id))

    for (const id of ['line-page', 'bar-card']) {
      test(`${id}: each title wears its ticks' ink and face, and clears 4.5:1`, async ({
        page,
      }) => {
        const s = await scales(page, id)
        const surface = await bg(page, id)
        for (const axis of ['x', 'y']) {
          const { title, ticks } = s[axis]
          expect(title.display, `${axis} title is on`).toBe(true)
          expect(title.color, `${axis} title colour`).toBe(ticks.color)
          expect(title.family, `${axis} title face`).toBe(ticks.family)
          const ink = compositeOver(parseColor(title.color), surface)
          expect(contrastRatio(ink, surface), `${axis} title on ${id}`).toBeGreaterThanOrEqual(AA)
        }
      })
    }

    test('consumer-colour: a consumer-set title colour is kept', async ({ page }) => {
      const s = await scales(page, 'consumer-colour')
      for (const axis of ['x', 'y']) {
        expect(s[axis].title.color).toBe('rgb(1, 2, 3)')
        expect(s[axis].ticks.color).not.toBe('rgb(1, 2, 3)')
        expect(s[axis].title.family).toBe(s[axis].ticks.family)
      }
    })

    test("consumer-size: a consumer-set title size is kept, and the face is the ticks'", async ({
      page,
    }) => {
      const s = await scales(page, 'consumer-size')
      for (const axis of ['x', 'y']) {
        expect(s[axis].title.size).toBe(17)
        expect(s[axis].title.family).toBe(s[axis].ticks.family)
        expect(s[axis].title.color).toBe(s[axis].ticks.color)
      }
    })
  })
}
