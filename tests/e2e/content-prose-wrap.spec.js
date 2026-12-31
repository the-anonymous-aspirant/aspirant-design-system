/**
 * system_3 #15330 (design ack c100518; D11, §3.122 P3): a bare token wider
 * than its column breaks inside it. `.asp-content__prose` takes
 * `overflow-wrap: break-word`; before it, a 60-character token with no break
 * point ran out of a 318px column (a 390px phone, less its gutters): the prose
 * measured 578px wide and was cut at the column's edge, to be swiped inside
 * the content box. On a console page without that box's clip, the page
 * itself scrolled sideways (#15209). A fenced block with the same token still scrolls in
 * its own box, and so does a table that holds it in a cell (§3.162 Decision 7).
 */
import { expect, test } from '@playwright/test'

const open = async (page, theme) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`/tests/e2e/fixtures/content-prose-wrap.html?theme=${theme}`, {
    waitUntil: 'networkidle',
  })
  await expect(page.locator('#prose pre')).toHaveCount(1)
  await expect(page.locator("#bubble .asp-content__prose")).toHaveCount(1)
}

for (const theme of ['light', 'dark']) {
  test(`a 60-character bare token wraps inside a 318px column; its pre still scrolls (${theme})`, async ({
    page,
  }) => {
    await open(page, theme)
    const g = await page.locator('#prose').evaluate((section) => {
      const prose = section.querySelector('.asp-content__prose')
      const p = prose.querySelector('p')
      const pre = prose.querySelector('pre')
      const s = section.getBoundingClientRect()
      return {
        wrap: getComputedStyle(prose).overflowWrap,
        preWrap: getComputedStyle(pre).overflowWrap,
        proseScroll: prose.scrollWidth,
        proseClient: prose.clientWidth,
        pRight: p.getBoundingClientRect().right,
        lastLineRight: Math.max(...[...p.getClientRects()].map((r) => r.right)),
        pLines: Math.round(p.getBoundingClientRect().height / parseFloat(getComputedStyle(p).lineHeight)),
        sectionRight: s.right,
        preScrolls: pre.scrollWidth > pre.clientWidth,
        preRight: pre.getBoundingClientRect().right,
      }
    })
    expect(g.wrap).toBe('break-word')
    // The column does not overflow: the token broke inside it.
    expect(g.proseScroll, JSON.stringify(g)).toBeLessThanOrEqual(g.proseClient)
    expect(g.lastLineRight).toBeLessThanOrEqual(g.sectionRight + 0.5)
    expect(g.pLines).toBeGreaterThan(1)
    // The fenced block keeps its own scroll, and its box still fits.
    expect(g.preWrap).toBe('normal')
    expect(g.preScrolls).toBe(true)
    expect(g.preRight).toBeLessThanOrEqual(g.sectionRight + 0.5)
    // Nothing scrolls the page sideways at 390 (true before the rule too, as
    // the content box clips; the column checks above are the discriminators).
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  })
}

test('a table cell holding the token keeps `normal`, so the table scrolls in its own box', async ({ page }) => {
  await open(page, 'light')
  const g = await page.locator('#table').evaluate((section) => {
    const td = section.querySelector('td')
    const scroller = section.querySelector('table').parentElement
    return {
      tdWrap: getComputedStyle(td).overflowWrap,
      scrolls: scroller.scrollWidth > scroller.clientWidth,
      scrollerRight: scroller.getBoundingClientRect().right,
      sectionRight: section.getBoundingClientRect().right,
    }
  })
  expect(g.tdWrap).toBe('normal')
  expect(g.scrolls).toBe(true)
  expect(g.scrollerRight).toBeLessThanOrEqual(g.sectionRight + 0.5)
})

test("a chat bubble's prose keeps the bubble's `anywhere`, and the token stays inside it (c100535)", async ({
  page,
}) => {
  await open(page, 'light')
  const g = await page.locator('#bubble').evaluate((section) => {
    const bubble = section.querySelector('.chat-bubble__content')
    const prose = bubble.querySelector('.asp-content__prose')
    return {
      wrap: getComputedStyle(prose).overflowWrap,
      proseScroll: prose.scrollWidth,
      proseClient: prose.clientWidth,
      bubbleRight: bubble.getBoundingClientRect().right,
      sectionRight: section.getBoundingClientRect().right,
    }
  })
  expect(g.wrap).toBe('anywhere')
  expect(g.proseScroll, JSON.stringify(g)).toBeLessThanOrEqual(g.proseClient)
  expect(g.bubbleRight).toBeLessThanOrEqual(g.sectionRight + 0.5)
})
