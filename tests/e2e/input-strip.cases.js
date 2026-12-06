import { expect, test } from '@playwright/test'

// AspInput's whole drawn control belongs to the field (system_3 #13547,
// design c85132, on #12310's ruling 2, §3.122 P8 and c84997). The input fills
// its control and the search icon is drawn over the input's start padding,
// out of the pointer's way, so a tap or a click anywhere 2px or more inside
// the bordered box lands on the input itself (on Chromium, but for the ties
// and the one known defect below). Before the fix the control's own padding
// took a 13px strip on each side, 33px beside the search icon: a click there
// focused nothing, and a tap could open a label's "?" hint.
//
// Shared by input-strip.spec.js (Chromium) and input-strip.webkit.spec.js
// (Playwright's WebKit, which is not iOS Safari): a browser can only be
// chosen per file. The shape is date-input-strip.cases.js's (#13541).

// The ties (design c85185, on c85122's terms). On Chromium, Chromium's tap
// adjustment gives the mark a tap close to its hit area, though the point
// hit-tests to the input:
// - TOP: the row 2px below the control's top, within the mark's columns;
// - END: where the mark sits over the control's end, also the row 6px below
//   the top, 4 to 9px in from the right edge, and nowhere else.
// Each is pinned by place and by exact count: a miss anywhere else, on WebKit,
// or a larger residue fails. Rows 10px or more inside always focus the field.
// Chromium at 390 is the phone engine the app is designed for, so these are
// the ties a person meets, and a real finger (a larger contact area than
// Playwright's tap) is unverified.
const ZERO = { 'strip-one': 0, 'strip-two': 0, 'strip-three': 0, 'strip-plain': 0, 'strip-search': 0 }
const TIE_TOP = { chromium: { ...ZERO, 'strip-one': 12, 'strip-two': 18, 'strip-three': 18 }, webkit: ZERO }
const TIE_END = { chromium: { ...ZERO, 'strip-two': 5, 'strip-three': 5 }, webkit: ZERO }
// A known defect, not a tie (design c85211). On Chromium, strip-two's tap 6px
// in from the left edge and 30px below the top goes to strip-three's mark in
// the row below: Chromium's tap adjustment hands it to the neighbouring
// field's "?", though the point hit-tests to strip-two's input (#13547's
// point-probe-strip-two.log: 9 of 9 taps at dy 29 to 31). system_3 #13553
// closed without a fix (c85357, design c85360): no app form uses this stacked
// layout, and cutting the mark's reach costs every mark. Pinned by place,
// count 1, and the spec asserts that exact outcome: focusing nothing, or
// focusing strip-two, fails too, so a layout change that moves it fails here.
const CROSS_FIELD = { chromium: { 'strip-two': { dx: 6, dy: 30, to: 'strip-three' } }, webkit: {} }
const MARK_REACH = 22
const TAP_GAP = 450

const FIXTURE = '/tests/e2e/fixtures/input.html?strip=1'
const IDS = ['strip-one', 'strip-two', 'strip-three', 'strip-plain', 'strip-search']
const HINTED = ['strip-one', 'strip-two', 'strip-three']
const STEP = 4
const INSET = 2

const open = async (page) => {
  await page.goto(FIXTURE, { waitUntil: 'networkidle' })
  for (const id of IDS) await page.locator(`#${id} input`).waitFor()
}

// The control's box, the input's, the icon's (search), the mark's centre and
// the bottom of its hit area (its ::before, whose containing block is the
// label row), and the label row's height.
const geometry = (page, id) =>
  page.locator(`#${id}`).evaluate((root) => {
    const box = (el) => {
      if (!el) return null
      const r = el.getBoundingClientRect()
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }
    }
    const row = root.querySelector('.field__label-row').getBoundingClientRect()
    const mark = root.querySelector('[data-asp-label-hint]')
    let markX = null
    let markRight = null
    let hitBottom = null
    if (mark) {
      const cs = getComputedStyle(mark, '::before')
      const m = mark.getBoundingClientRect()
      markX = m.left + m.width / 2
      markRight = m.right
      hitBottom = row.top + parseFloat(cs.top) + parseFloat(cs.height)
    }
    return {
      markX,
      markRight,
      hitBottom,
      control: box(root.querySelector('.field__control')),
      input: box(root.querySelector('input')),
      icon: box(root.querySelector('.field__icon')),
      rowHeight: row.height,
    }
  })

// Every point of the old padding strips (the columns 2-14px in from each
// side, and for search every column up to the input's old start, 34px in), the
// whole width of the right 44px, and every column within 22px of the mark
// above: at every row 2px or more inside the drawn box.
const stripPoints = (c, markX, search) => {
  const xs = new Set()
  for (let d = INSET; d <= (search ? 34 : 14); d += STEP) xs.add(c.left + d)
  for (let d = INSET; d <= 14; d += STEP) xs.add(c.right - d)
  for (let x = c.right - 44; x <= c.right - INSET; x += STEP) xs.add(x)
  if (markX !== null) {
    for (let dx = -MARK_REACH; dx <= MARK_REACH; dx += STEP) {
      const x = markX + dx
      if (x >= c.left + INSET && x <= c.right - INSET) xs.add(x)
    }
  }
  const pts = []
  for (const x of xs) for (let y = c.top + INSET; y <= c.bottom - INSET; y += STEP) pts.push({ x, y })
  return pts
}

// A hint that is not there reads as 'none'.
const state = (page, id) =>
  page.evaluate((id) => {
    const root = document.getElementById(id)
    const mark = root.querySelector('[data-asp-label-hint]')
    return {
      focused: document.activeElement === root.querySelector('input'),
      hint: mark ? mark.getAttribute('aria-expanded') : 'none',
    }
  }, id)

const closed = (id) => (HINTED.includes(id) ? 'false' : 'none')

const reset = (page) => page.evaluate(() => document.activeElement && document.activeElement.blur())

const under = (page, p) =>
  page.evaluate(({ x, y }) => {
    const el = document.elementFromPoint(x, y)
    return el ? el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/)[0] : '') : 'null'
  }, p)

export function stripCases() {
  test.describe('at 390 with touch', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

    for (const id of HINTED) {
      test(`${id}: the mark's hit area ends at the control's top`, async ({ page }) => {
        await open(page)
        const g = await geometry(page, id)
        expect(g.hitBottom).toBeLessThanOrEqual(g.control.top + 0.5)
      })
    }

    test('search: the icon is drawn over the input and lets the pointer through', async ({ page }) => {
      await open(page)
      const g = await geometry(page, 'strip-search')
      expect(g.icon.left).toBeGreaterThanOrEqual(g.input.left)
      expect(g.icon.right).toBeLessThanOrEqual(g.input.right)
      const x = (g.icon.left + g.icon.right) / 2
      const y = (g.icon.top + g.icon.bottom) / 2
      expect(await under(page, { x, y })).toBe('input.field__input')
    })

    for (const id of IDS) {
      test(`${id}: every tap 2px or more inside the drawn control focuses the input, but the tie row under the mark`, async ({ page, browserName }) => {
        // Up to about 250 taps, each read back and 450ms apart: room for a
        // loaded host.
        test.setTimeout(1_200_000)
        await open(page)
        expect(await page.evaluate(() => window.innerWidth)).toBe(390)
        const g = await geometry(page, id)
        expect(g.control.right, 'the control lies inside the viewport').toBeLessThanOrEqual(390)
        const misses = []
        const top = []
        const end = []
        const cross = []
        let lastTap = 0
        // A mark "over the control's end" ends within 2px of the control's right edge.
        const overEnd = g.markRight !== null && g.control.right - g.markRight <= 2
        const known = CROSS_FIELD[browserName][id]
        for (const p of stripPoints(g.control, g.markX, id === 'strip-search')) {
          await reset(page)
          // Two quick taps a few px apart pair into a double tap on Chromium
          // (it fires dblclick), which a person tapping a field once never
          // makes. Keep taps beyond the double-tap window.
          const since = Date.now() - lastTap
          if (since < TAP_GAP) await page.waitForTimeout(TAP_GAP - since)
          await page.touchscreen.tap(p.x, p.y)
          lastTap = Date.now()
          const dy = Math.round(p.y - g.control.top)
          const atCross = known && Math.round(p.x - g.control.left) === known.dx && dy === known.dy
          // A tap's focus lands after its touchend. Wait for an outcome (the
          // input focused, the hint open, or at the known cross-field point
          // the neighbour's mark focused) rather than a fixed time: a loaded
          // host can take longer than any fixed wait. A tap that does none of
          // these costs the full wait and is then read as it stands.
          await page
            .waitForFunction(
              ({ id, to }) => {
                const root = document.getElementById(id)
                const mark = root.querySelector('[data-asp-label-hint]')
                const theirs = to && document.querySelector(`#${to} [data-asp-label-hint]`)
                return (
                  document.activeElement === root.querySelector('input') ||
                  mark?.getAttribute('aria-expanded') === 'true' ||
                  (theirs && document.activeElement === theirs)
                )
              },
              { id, to: atCross ? known.to : null },
              { timeout: 1500 }
            )
            .catch(() => {})
          const s = await state(page, id)
          const point = `(${Math.round(p.x - g.control.right)},${dy}) focused=${s.focused} hint=${s.hint} under=${await under(page, p)}`
          if (atCross) {
            // Only the recorded outcome passes: the neighbour's mark focused.
            const toTheirs = await page.evaluate(
              (to) => document.activeElement === document.querySelector(`#${to} [data-asp-label-hint]`),
              known.to
            )
            if (toTheirs) cross.push(point)
            else misses.push(`${point} (expected ${known.to}'s mark focused, #13553)`)
          } else if (!s.focused || s.hint !== closed(id)) {
            const fromRight = Math.round(g.control.right - p.x)
            if (g.markX !== null && dy === INSET && Math.abs(p.x - g.markX) <= MARK_REACH) top.push(point)
            else if (overEnd && dy === INSET + STEP && fromRight >= 4 && fromRight <= 9) end.push(point)
            else misses.push(point)
          }
        }
        expect.soft(misses, "points relative to the control's top-right corner").toEqual([])
        expect.soft(top.length, `the top tie on ${browserName}: ${top.join('; ')}`).toBe(TIE_TOP[browserName][id])
        expect.soft(end.length, `the end tie on ${browserName}: ${end.join('; ')}`).toBe(TIE_END[browserName][id])
        expect(cross.length, `the known cross-field point (#13553) on ${browserName}: ${cross.join('; ')}`).toBe(known ? 1 : 0)
      })
    }

    test('the hinted labels are one line, two and three', async ({ page }) => {
      await open(page)
      const one = await geometry(page, 'strip-one')
      const two = await geometry(page, 'strip-two')
      const three = await geometry(page, 'strip-three')
      expect(two.rowHeight).toBeGreaterThan(one.rowHeight * 1.5)
      expect(two.rowHeight).toBeLessThan(one.rowHeight * 2.5)
      expect(three.rowHeight).toBeGreaterThan(one.rowHeight * 2.5)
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
          expect(await state(page, id)).toEqual({ focused: true, hint: closed(id) })
        })
      }
    }

    test('search: a click on the icon focuses the input', async ({ page }) => {
      await open(page)
      const { icon } = await geometry(page, 'strip-search')
      await reset(page)
      await page.mouse.click((icon.left + icon.right) / 2, (icon.top + icon.bottom) / 2)
      expect(await state(page, 'strip-search')).toEqual({ focused: true, hint: 'none' })
    })
  })
}
