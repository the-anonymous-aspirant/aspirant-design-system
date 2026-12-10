import { expect, test } from '@playwright/test'

// system_3 #12390: "Flowah opens a payment or a draft on zir phone. The client
// has a long name. Can ze read, in the 'Client' field, which client is chosen?"
// AspSelect's trigger grows with its value: the value wraps from its own left
// edge, every line inside the trigger with a 4px inset, and the caret stays
// whole and centred. A value that fits on one line changes nothing, and a call
// site that sets `white-space: nowrap` keeps its one line.
// Fixture: tests/e2e/fixtures/select-grow.js (one select per case, 312px box).
//
// Lines are counted from the text's client rects, grouped by line; each
// line's left and right edges come from them too. The value is a block, so its
// own box is the union of its line boxes: its top is the first line box's top
// and its bottom the last one's bottom. Character counts are never used, so
// the spec holds in whatever face the fixture loads.

const WIDTHS = [360, 1440]
const THEMES = ['light', 'dark']
const MIN = 34 // the trigger's least height, --asp-select-height's default
const INSET = 4 // ruling 3: line box to border, above and below
const PX = 0.5 // sub-pixel tolerance

const measure = (page, id) =>
  page.evaluate((id) => {
    const trigger = document.querySelector(`#${id} .select__trigger`)
    const value = trigger.querySelector('.select__value')
    const caret = trigger.querySelector('.select__caret')
    const t = trigger.getBoundingClientRect()
    const ts = getComputedStyle(trigger)
    const vs = getComputedStyle(value)
    const v = value.getBoundingClientRect()
    const range = document.createRange()
    range.selectNodeContents(value)
    const byLine = new Map()
    for (const r of range.getClientRects()) {
      if (r.width === 0) continue
      const mid = Math.round(r.top + r.height / 2)
      const e = byLine.get(mid) || { left: Infinity, right: -Infinity, mid }
      e.left = Math.min(e.left, r.left)
      e.right = Math.max(e.right, r.right)
      byLine.set(mid, e)
    }
    const lines = [...byLine.values()]
      .sort((a, b) => a.mid - b.mid)
      .map((e) => ({ left: e.left, right: e.right }))
    const c = caret.getBoundingClientRect()
    return {
      text: value.textContent.trim(),
      textOverflow: vs.textOverflow,
      trigger: {
        top: t.top + parseFloat(ts.borderTopWidth),
        bottom: t.bottom - parseFloat(ts.borderBottomWidth),
        left: t.left + parseFloat(ts.borderLeftWidth),
        right: t.right - parseFloat(ts.borderRightWidth),
        height: t.height,
        mid: t.top + t.height / 2,
      },
      value: { left: v.left, top: v.top, bottom: v.bottom },
      lines,
      caret: {
        left: c.left,
        right: c.right,
        top: c.top,
        bottom: c.bottom,
        width: c.width,
        mid: c.top + c.height / 2,
      },
    }
  }, id)

for (const width of WIDTHS) {
  for (const theme of THEMES) {
    test.describe(`AspSelect trigger grows with its value (${width}, ${theme})`, () => {
      test.beforeEach(async ({ page }) => {
        await page.setViewportSize({ width, height: 900 })
        await page.goto(
          `/tests/e2e/fixtures/select-grow.html${theme === 'dark' ? '?theme=dark' : ''}`,
          {
            waitUntil: 'networkidle',
          }
        )
        await page.evaluate(() => document.fonts.ready)
        await expect(page.locator('.select__trigger')).toHaveCount(6)
      })

      // Which cases wrap depends on the width: at 1440 the trigger is
      // --text-sm, so the 43-character value may still fit. Each case that
      // wraps is held to the rule; the 74-character value must wrap at both.
      for (const id of ['long', 'longest', 'placeholder', 'searchable']) {
        test(`${id}: every line lies inside the trigger with a 4px inset, from one left edge`, async ({
          page,
        }) => {
          const m = await measure(page, id)
          if (id !== 'long') expect(m.lines.length, `${id} wraps`).toBeGreaterThanOrEqual(2)
          if (width === 360) expect(m.lines.length, `${id} wraps at 360`).toBeGreaterThanOrEqual(2)
          if (m.lines.length < 2) return
          expect(
            m.value.top - m.trigger.top,
            'first line box to the top border'
          ).toBeGreaterThanOrEqual(INSET - PX)
          expect(
            m.trigger.bottom - m.value.bottom,
            'last line box to the bottom border'
          ).toBeGreaterThanOrEqual(INSET - PX)
          for (const l of m.lines) {
            expect(l.left).toBeGreaterThanOrEqual(m.trigger.left - PX)
            expect(l.right).toBeLessThanOrEqual(m.caret.left + PX)
          }
          expect(m.trigger.height, 'a wrapped value grows the trigger').toBeGreaterThan(MIN + PX)
          for (const l of m.lines)
            expect(
              Math.abs(l.left - m.value.left),
              'lines start at the value edge'
            ).toBeLessThanOrEqual(PX)
        })
      }

      test('the whole text is in the DOM, with no text-overflow cut', async ({ page }) => {
        const values = await page.evaluate(() => window.__values)
        for (const id of ['short', 'long', 'longest', 'searchable']) {
          const m = await measure(page, id)
          expect(m.text).toBe(values[id === 'searchable' ? 'longest' : id])
          expect(m.textOverflow).not.toBe('ellipsis')
        }
        expect((await measure(page, 'placeholder')).text).toBe(values.longest)
      })

      test('a value on one line keeps the trigger at exactly 34px', async ({ page }) => {
        const m = await measure(page, 'short')
        expect(m.lines).toHaveLength(1)
        expect(Math.abs(m.trigger.height - MIN)).toBeLessThanOrEqual(PX)
      })

      test('the caret is whole, inside the trigger and centred beside the lines', async ({
        page,
      }) => {
        const short = await measure(page, 'short')
        for (const id of ['long', 'longest', 'searchable']) {
          const m = await measure(page, id)
          expect(
            Math.abs(m.caret.width - short.caret.width),
            `${id} caret width`
          ).toBeLessThanOrEqual(PX)
          expect(m.caret.top).toBeGreaterThanOrEqual(m.trigger.top - PX)
          expect(m.caret.bottom).toBeLessThanOrEqual(m.trigger.bottom + PX)
          expect(m.caret.right).toBeLessThanOrEqual(m.trigger.right + PX)
          expect(Math.abs(m.caret.mid - m.trigger.mid), `${id} caret centre`).toBeLessThanOrEqual(1)
        }
      })

      test('a call site that sets nowrap keeps one line and 34px', async ({ page }) => {
        const m = await measure(page, 'nowrap')
        expect(m.lines).toHaveLength(1)
        expect(Math.abs(m.trigger.height - MIN)).toBeLessThanOrEqual(PX)
      })
    })
  }
}
