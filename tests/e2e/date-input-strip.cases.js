import { expect, test } from '@playwright/test'

// AspDateInput's whole drawn control belongs to the field (system_3 #13541,
// design c84997 and c85084, on #12310's ruling 2 and §3.122 P8). The input
// fills its control, so a tap or a click anywhere 2px or more inside the
// bordered box lands on the input itself (on Chromium, but for the tie below). Before the fix the control's own
// 12px padding took those points: a tap there could open the label's "?"
// hint beside it, and a click there focused nothing.
//
// Shared by date-input-strip.spec.js (Chromium) and
// date-input-strip.webkit.spec.js (Playwright's WebKit, which is not iOS
// Safari): a browser can only be chosen per file.

// The one tie (design c85122, as #13532's border tie, c84984): on Chromium,
// the top row (2px in) under the mark. Chromium's tap adjustment gives the
// mark a tap that close to its hit area, though the point hit-tests to the
// input. Pinned by place and by size: a miss anywhere else, on WebKit, or a
// larger residue fails. A real finger is unverified.
const TIE = { chromium: { 'strip-one': 10, 'strip-two': 14 }, webkit: { 'strip-one': 0, 'strip-two': 0 } }
const MARK_REACH = 22

const FIXTURE = '/tests/e2e/fixtures/date-input.html?strip=1'
const IDS = ['strip-one', 'strip-two']
const STEP = 4
const INSET = 2

const open = async (page) => {
  await page.goto(FIXTURE, { waitUntil: 'networkidle' })
  for (const id of IDS) await page.locator(`#${id} input`).waitFor()
}

// The control's box, the input's, the mark's hit area (its ::before, whose
// containing block is the label row), and the label row's height.
const geometry = (page, id) =>
  page.locator(`#${id}`).evaluate((root) => {
    const box = (el) => {
      const r = el.getBoundingClientRect()
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }
    }
    const mark = root.querySelector('[data-asp-label-hint]')
    const row = root.querySelector('.field__label-row').getBoundingClientRect()
    const cs = getComputedStyle(mark, '::before')
    const hitTop = row.top + parseFloat(cs.top)
    const m = mark.getBoundingClientRect()
    return {
      markX: m.left + m.width / 2,
      control: box(root.querySelector('.field__control')),
      input: box(root.querySelector('input')),
      hitBottom: hitTop + parseFloat(cs.height),
      rowHeight: row.height,
    }
  })

// Every point of the control's padding strips (the four columns 2-14px in
// from each side, at every row), the whole width of the right 44px, and every
// column within 22px of the mark above: 2px or more inside the drawn box.
const stripPoints = (c, markX) => {
  const xs = new Set()
  for (let d = INSET; d <= 14; d += STEP) {
    xs.add(c.left + d)
    xs.add(c.right - d)
  }
  for (let x = c.right - 44; x <= c.right - INSET; x += STEP) xs.add(x)
  for (let dx = -22; dx <= 22; dx += STEP) {
    const x = markX + dx
    if (x >= c.left + INSET && x <= c.right - INSET) xs.add(x)
  }
  const pts = []
  for (const x of xs) for (let y = c.top + INSET; y <= c.bottom - INSET; y += STEP) pts.push({ x, y })
  return pts
}

const state = (page, id) =>
  page.evaluate((id) => {
    const root = document.getElementById(id)
    return {
      focused: document.activeElement === root.querySelector('input'),
      hint: root.querySelector('[data-asp-label-hint]').getAttribute('aria-expanded'),
    }
  }, id)

const reset = (page) => page.evaluate(() => document.activeElement && document.activeElement.blur())

export function stripCases() {
  test.describe('at 390 with touch', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

    for (const id of IDS) {
      test(`${id}: the mark's hit area ends at the control's top`, async ({ page }) => {
        await open(page)
        const g = await geometry(page, id)
        expect(g.hitBottom).toBeLessThanOrEqual(g.control.top + 0.5)
      })

      test(`${id}: every tap 2px or more inside the drawn control focuses the input, but the tie row under the mark`, async ({ page, browserName }) => {
        // About 140 taps, each read back: room for a loaded host.
        test.setTimeout(600_000)
        await open(page)
        const g = await geometry(page, id)
        expect(await page.evaluate(() => window.innerWidth)).toBe(390)
        const misses = []
        const ties = []
        for (const p of stripPoints(g.control, g.markX)) {
          await reset(page)
          await page.touchscreen.tap(p.x, p.y)
          // A tap's focus lands after its touchend; read once it has.
          await page.waitForTimeout(120)
          const s = await state(page, id)
          if (!s.focused || s.hint !== 'false') {
            const under = await page.evaluate(({ x, y }) => {
              const el = document.elementFromPoint(x, y)
              return el ? el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/)[0] : '') : 'null'
            }, p)
            const miss = `(${Math.round(p.x - g.control.right)},${Math.round(p.y - g.control.top)}) focused=${s.focused} hint=${s.hint} under=${under}`
            const inTie = p.y - g.control.top < INSET + STEP && Math.abs(p.x - g.markX) <= MARK_REACH
            ;(inTie ? ties : misses).push(miss)
          }
        }
        expect(misses, 'points relative to the control\'s top-right corner').toEqual([])
        expect(ties.length, `the tie row on ${browserName}: ${ties.join('; ')}`).toBe(TIE[browserName][id])
      })
    }

    test('the two labels are one line and two', async ({ page }) => {
      await open(page)
      const one = await geometry(page, 'strip-one')
      const two = await geometry(page, 'strip-two')
      expect(two.rowHeight).toBeGreaterThan(one.rowHeight * 1.5)
    })
  })

  test.describe('at 1440 with a mouse', () => {
    test.use({ viewport: { width: 1440, height: 900 } })

    for (const id of IDS) {
      for (const side of ['left', 'right']) {
        test(`${id}: a click 4px inside the control's ${side} edge focuses the input`, async ({ page }) => {
          await open(page)
          const { control: c } = await geometry(page, id)
          await reset(page)
          await page.mouse.click(side === 'left' ? c.left + 4 : c.right - 4, (c.top + c.bottom) / 2)
          expect(await state(page, id)).toEqual({ focused: true, hint: 'false' })
        })
      }
    }
  })
}
