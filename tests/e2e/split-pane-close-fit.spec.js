/**
 * system_3 #14508 (#14319 UX walk P.1; D11): AspSplitPane's 44px close button
 * stays inside its pane. It used to be pulled out past the pane's end edge by
 * `-var(--space-xs)`, and the secondary pane, `overflow-y: auto` at md and up,
 * then scrolled sideways (served: scrollWidth 389 in clientWidth 381). Uses the
 * existing split-pane fixture, unchanged.
 */
import { expect, test } from '@playwright/test'

const FIXTURE = '/tests/e2e/fixtures/split-pane.html'

const fit = (page, region) =>
  page.locator(`#${region} .split-pane__secondary`).evaluate((pane) => {
    const close = pane.querySelector('.split-pane__close')
    pane.scrollLeft = 40
    return {
      over: pane.scrollWidth - pane.clientWidth,
      scrollLeft: pane.scrollLeft,
      closeRight: close.getBoundingClientRect().right,
      paneRight: pane.getBoundingClientRect().right,
      closeWidth: close.getBoundingClientRect().width,
    }
  })

for (const width of [1280, 390, 360]) {
  for (const theme of ['light', 'dark']) {
    test(`at ${width}px (${theme}) the close button is inside its pane and the pane does not scroll sideways`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(`${FIXTURE}?theme=${theme}`, { waitUntil: 'networkidle' })
      await page.locator('#toggle').click()
      await expect(page.locator('#interactive .split-pane__close')).toBeVisible()
      for (const region of ['interactive', 'contrast-page', 'contrast-card']) {
        const f = await fit(page, region)
        // Still a 44px hit area (WCAG 2.5.8).
        expect(f.closeWidth, region).toBeGreaterThanOrEqual(44)
        expect(f.closeRight, `${region}: the button reaches past the pane`).toBeLessThanOrEqual(
          f.paneRight + 0.5
        )
        expect(f.over, `${region}: the pane is wider than its box`).toBeLessThanOrEqual(0)
        expect(f.scrollLeft, `${region}: the pane scrolled sideways`).toBe(0)
      }
      // The page itself, read back the same way (the done-when's wording).
      const pageScroll = await page.evaluate(() => {
        const el = document.scrollingElement
        el.scrollLeft = 40
        return { over: el.scrollWidth - el.clientWidth, scrollLeft: el.scrollLeft }
      })
      expect(pageScroll.over, 'the page is wider than the viewport').toBeLessThanOrEqual(0)
      expect(pageScroll.scrollLeft, 'the page scrolled sideways').toBe(0)
    })
  }
}
