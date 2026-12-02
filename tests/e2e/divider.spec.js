import { expect, test } from '@playwright/test'

// system_3 #12292: a table's row rule and an open select's edge are
// decoration. In dark, --border-subtle (#cccccc in both themes) ruled every row
// as brightly as the text, and the open panel's fill met the page at about
// 1.2:1 with no edge. --border-divider is a share of the ink (20% on the light
// theme's light surfaces, 14% in dark, 13% on a card or the panel's dark fill),
// so every rule is 1.3-1.6:1 on every surface in both themes.

// Runs in the page: the contrast of an element's border (or outline) against
// the surface under it, both composited from what the browser resolved.
const MEASURE = ({ selector, side }) => {
  const parse = (c) => {
    let m = /^rgba?\(([^)]+)\)$/.exec(c)
    if (m) {
      const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number)
      return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }
    }
    m = /^color\(srgb ([^)]+)\)$/.exec(c)
    if (m) {
      const p = m[1].split(/[\s/]+/).filter(Boolean).map(Number)
      return { r: p[0] * 255, g: p[1] * 255, b: p[2] * 255, a: p.length > 3 ? p[3] : 1 }
    }
    throw new Error(`unparsed colour ${c}`)
  }
  const over = (top, under) => ({
    r: top.r * top.a + under.r * (1 - top.a),
    g: top.g * top.a + under.g * (1 - top.a),
    b: top.b * top.a + under.b * (1 - top.a),
    a: 1,
  })
  // The opaque surface an element is drawn on: its own background (for an
  // outline inside the box) or its ancestors', composited down to the root.
  const surfaceOf = (el, includeSelf) => {
    const layers = []
    for (let n = includeSelf ? el : el.parentElement; n; n = n.parentElement) {
      const c = parse(getComputedStyle(n).backgroundColor)
      if (c.a > 0) layers.push(c)
      if (c.a === 1) break
    }
    let base = { r: 255, g: 255, b: 255, a: 1 }
    for (const c of layers.reverse()) base = over(c, base)
    return base
  }
  const lum = ({ r, g, b }) => {
    const f = (v) => {
      v /= 255
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    }
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
  }
  const ratio = (x, y) => {
    const [a, b] = [lum(x), lum(y)].sort((p, q) => q - p)
    return (a + 0.05) / (b + 0.05)
  }
  const el = document.querySelector(selector)
  const cs = getComputedStyle(el)
  const ink = side === 'outline' ? cs.outlineColor : cs.borderBottomColor
  const under = surfaceOf(el, side === 'outline')
  const rule = over(parse(ink), under)
  const out = { rule: ratio(rule, under) }
  if (side === 'outline') {
    out.width = cs.outlineWidth
    out.offset = cs.outlineOffset
    out.style = cs.outlineStyle
    out.fillOnPage = ratio(under, surfaceOf(el, false))
    out.edgeOnPage = ratio(rule, surfaceOf(el, false))
  }
  return out
}

const open = (page, theme) =>
  page.goto(`/tests/e2e/fixtures/divider.html${theme === 'dark' ? '?theme=dark' : ''}`, {
    waitUntil: 'networkidle',
  })

const td = (surface) => `[data-case="${surface}"] tbody tr:first-child td`
const th = (surface) => `[data-case="${surface}"] thead th`

test.describe('#12292 a row rule is decoration in both themes', () => {
  for (const theme of ['light', 'dark']) {
    for (const surface of ['page', 'card', 'elevated']) {
      test(`${theme}, on the ${surface}: between 1.3:1 and 1.6:1`, async ({ page }) => {
        await open(page, theme)
        const { rule } = await page.evaluate(MEASURE, { selector: td(surface), side: 'border' })
        expect(rule).toBeGreaterThanOrEqual(1.3)
        expect(rule).toBeLessThanOrEqual(1.6)
      })
    }
  }

  test('the header rule is a shade fainter, never brighter', async ({ page }) => {
    for (const theme of ['light', 'dark']) {
      await open(page, theme)
      const head = await page.evaluate(MEASURE, { selector: th('page'), side: 'border' })
      const body = await page.evaluate(MEASURE, { selector: td('page'), side: 'border' })
      expect(head.rule, theme).toBeGreaterThan(1.15)
      expect(head.rule, theme).toBeLessThanOrEqual(body.rule)
    }
  })
})

test.describe("#12292 the open select's panel has an edge", () => {
  for (const theme of ['light', 'dark']) {
    test(`${theme}: an outline inside the panel, brighter than the fill against the page`, async ({
      page,
    }) => {
      await open(page, theme)
      await page.locator('[data-case="page"] .select__trigger').click()
      const panel = page.locator('.select__panel')
      await expect(panel).toBeVisible()
      const m = await page.evaluate(MEASURE, { selector: '.select__panel', side: 'outline' })
      expect(m.style).toBe('solid')
      expect(m.width).toBe('1px')
      expect(m.offset).toBe('-1px')
      // The edge is decoration against the panel's own fill...
      expect(m.rule).toBeGreaterThanOrEqual(1.3)
      expect(m.rule).toBeLessThanOrEqual(1.6)
      if (theme === 'dark') {
        // In dark the fill alone meets the page at about 1.2:1: the edge is
        // what sets the panel off, so it must stand out more than the fill.
        expect(m.fillOnPage).toBeLessThan(1.3)
        expect(m.edgeOnPage).toBeGreaterThan(m.fillOnPage)
      } else {
        // In light the panel is the dark card on a light page; the fill sets
        // it off already, and the edge leaves it well clear.
        expect(m.fillOnPage).toBeGreaterThan(3)
        expect(m.edgeOnPage).toBeGreaterThan(3)
      }
    })
  }
})
