// system_3 #14524 (design ack c93193 on #14504): the sparkline's tooltip is a
// DOM node drawn through Chart.js's `external` hook, so it is no longer clipped
// by the 48px canvas (probe c93189). Every test reads the page.
//
// Hovering slot 3 of 7 (14 Dec) on the paired card gives `created: y: 1` and
// `done: y: 3`; the second line is the one the canvas cut off.
import { test, expect } from '@playwright/test'

const URL = '/tests/e2e/fixtures/sparkline-tooltip.html'
const TIP = '.asp-sparkline-tooltip'
const PAIRED_SLOT3 = ['x: 14 Dec', 'created: y: 1', 'done: y: 3']

const open = async (page, theme) => {
  await page.goto(`${URL}?theme=${theme}`)
  await expect(page.locator('.asp-chart[data-rendered="true"]')).toHaveCount(6)
}

// The pointer on slot `i` of `n`: the middle of the slot's share of the canvas.
// For the bar mark that is the bar's centre; for the line mark, slot 3 of 7
// is the exact point, and index mode picks the nearest slot either way.
const hoverSlot = async (page, id, i, n = 7) => {
  const canvas = page.locator(`#${id} canvas`)
  await canvas.scrollIntoViewIfNeeded()
  const b = await canvas.boundingBox()
  const x = i === n - 1 ? b.width - 2 : (b.width * (i + 0.5)) / n
  // Enter from outside the canvas, as the probe did, then settle on the slot.
  await page.mouse.move(b.x + x, b.y - 30)
  await page.mouse.move(b.x + x, b.y + b.height / 2, { steps: 4 })
  b.pointer = { x: b.x + x, y: b.y + b.height / 2 }
  return b
}

const tipState = (page) =>
  page.evaluate((sel) => {
    const nodes = [...document.querySelectorAll(sel)]
    // One node per chart: report the one showing, else the first.
    const el = nodes.find((n) => getComputedStyle(n).visibility === 'visible') || nodes[0]
    if (!el) return { count: 0 }
    const r = el.getBoundingClientRect()
    const cs = getComputedStyle(el)
    return {
      count: nodes.length,
      visible: cs.visibility === 'visible',
      lines: [...el.children].map((c) => c.textContent),
      box: {
        left: r.left,
        top: r.top,
        right: r.right,
        bottom: r.bottom,
        width: r.width,
        height: r.height,
      },
      clientWidth: document.documentElement.clientWidth,
      clientHeight: document.documentElement.clientHeight,
      parentIsBody: el.parentElement === document.body,
      ariaHidden: el.getAttribute('aria-hidden'),
      pointerEvents: cs.pointerEvents,
      position: cs.position,
      zIndex: cs.zIndex,
      bg: cs.backgroundColor,
      ink: cs.color,
      radius: cs.borderTopLeftRadius,
      padding: cs.paddingTop,
      border: cs.borderTopWidth,
    }
  }, TIP)

const pageScrollsSideways = (page) =>
  page.evaluate(() => {
    const se = document.scrollingElement
    se.scrollLeft = 50
    const left = se.scrollLeft
    se.scrollLeft = 0
    return { left, over: se.scrollWidth - se.clientWidth }
  })

for (const theme of ['light', 'dark']) {
  test.describe(`behaviour (${theme})`, () => {
    test.use({ viewport: { width: 1440, height: 900 } })

    test('hovering a slot shows the whole tooltip, both series lines, past the 48px canvas', async ({
      page,
    }) => {
      await open(page, theme)
      const canvas = await hoverSlot(page, 'paired', 3)
      await expect.poll(async () => (await tipState(page)).visible).toBe(true)
      const t = await tipState(page)
      expect(t.lines).toEqual(PAIRED_SLOT3)
      expect(canvas.height).toBe(48)
      // Taller than the canvas it used to be painted on, and whole.
      expect(t.box.height).toBeGreaterThan(48)
      expect(t.box.left).toBeGreaterThanOrEqual(0)
      expect(t.box.top).toBeGreaterThanOrEqual(0)
      expect(t.box.right).toBeLessThanOrEqual(t.clientWidth)
      expect(t.box.bottom).toBeLessThanOrEqual(t.clientHeight)
      // Over the card and above its neighbours: fixed on <body>, tooltip layer.
      expect(t.parentIsBody).toBe(true)
      expect(t.position).toBe('fixed')
      expect(t.zIndex).toBe('1100')
      expect(t.ariaHidden).toBe('true')
      expect(t.pointerEvents).toBe('none')
    })

    test("it wears the canvas tooltip's tokens", async ({ page }) => {
      await open(page, theme)
      await hoverSlot(page, 'paired', 3)
      await expect.poll(async () => (await tipState(page)).visible).toBe(true)
      const t = await tipState(page)
      const want = await page.evaluate(() => {
        const probe = document.createElement('div')
        probe.style.background = 'var(--surface-card)'
        document.body.appendChild(probe)
        const bg = getComputedStyle(probe).backgroundColor
        probe.remove()
        return bg
      })
      expect(t.bg).toBe(want)
      expect(t.ink).not.toBe(t.bg)
      expect([t.padding, t.radius, t.border]).toEqual(['10px', '8px', '1px'])
    })

    test('a single series and a position line show their one value line', async ({ page }) => {
      await open(page, theme)
      await hoverSlot(page, 'single', 3)
      await expect.poll(async () => (await tipState(page)).lines?.join('|')).toBe('x: 14 Dec|y: 14')
      await hoverSlot(page, 'stock', 3)
      await expect.poll(async () => (await tipState(page)).lines?.join('|')).toBe('x: 14 Dec|y: 44')
      // One node per chart: two hovered charts, two nodes.
      expect((await tipState(page)).count).toBe(2)
    })

    test("at the viewport's right edge it is clamped, and the page does not scroll sideways", async ({
      page,
    }) => {
      await open(page, theme)
      await hoverSlot(page, 'edge', 6)
      await expect.poll(async () => (await tipState(page)).visible).toBe(true)
      const t = await tipState(page)
      expect(t.lines).toEqual(['x: 17 Dec', 'created: y: 2', 'done: y: 3'])
      expect(t.box.right).toBeLessThanOrEqual(t.clientWidth - 8 + 0.5)
      const s = await pageScrollsSideways(page)
      expect(s).toEqual({ left: 0, over: 0 })
    })

    test('it hides on pointer leave and on scroll', async ({ page }) => {
      await open(page, theme)
      await hoverSlot(page, 'paired', 3)
      await expect.poll(async () => (await tipState(page)).visible).toBe(true)
      await page.mouse.move(2, 2)
      await expect.poll(async () => (await tipState(page)).visible).toBe(false)

      const { pointer } = await hoverSlot(page, 'paired', 3)
      await expect.poll(async () => (await tipState(page)).visible).toBe(true)
      // A scroll small enough that the canvas stays under the pointer: only the
      // scroll listener can hide the node here, not Chart.js's pointer leave.
      await page.evaluate(() => window.scrollBy(0, 4))
      const under = await page.evaluate(
        ([x, y]) => document.elementFromPoint(x, y)?.closest('#paired canvas') !== null,
        [pointer.x, pointer.y]
      )
      expect(under).toBe(true)
      await expect.poll(async () => (await tipState(page)).visible).toBe(false)
    })

    // #14540: a rebuild under the pointer left a new chart with no active
    // point, so on leave Chart.js saw no change and never called `external`
    // with opacity 0. The node stayed visible until a scroll.
    // #14557: a card's re-poll is the same path. The sparkline's options are
    // built from its data, so new data means new options and a rebuild.
    for (const [cause, rebuild] of [
      ['a fresh options object', (page) => page.evaluate(() => window.__rebuild())],
      ['a re-poll with fresh data', (page) => page.evaluate(() => window.__poll())],
      [
        'a theme flip',
        (page, theme) =>
          page.evaluate((t) => {
            document.documentElement.setAttribute('data-theme', t === 'dark' ? 'light' : 'dark')
          }, theme),
      ],
    ]) {
      test(`a rebuild mid-hover (${cause}) leaves no tooltip once the pointer leaves`, async ({
        page,
      }) => {
        await open(page, theme)
        await hoverSlot(page, 'paired', 3)
        await expect.poll(async () => (await tipState(page)).visible).toBe(true)
        const before = await page.evaluate(() => window.__chartId('paired'))
        await rebuild(page, theme)
        // Control: the chart under the pointer really was rebuilt.
        await expect.poll(() => page.evaluate(() => window.__chartId('paired'))).not.toBe(before)
        await page.mouse.move(2, 2)
        await expect.poll(async () => (await tipState(page)).visible).toBe(false)
        expect(
          await page.evaluate(
            (sel) =>
              [...document.querySelectorAll(sel)].filter(
                (n) => getComputedStyle(n).visibility === 'visible'
              ).length,
            TIP
          )
        ).toBe(0)
        // The rebuilt chart still draws the tooltip on the next hover.
        await hoverSlot(page, 'paired', 3)
        await expect.poll(async () => (await tipState(page)).lines).toEqual(PAIRED_SLOT3)
        await expect.poll(async () => (await tipState(page)).visible).toBe(true)
      })
    }

    test('a click on the card goes through the tooltip to the link', async ({ page }) => {
      await open(page, theme)
      await hoverSlot(page, 'paired', 3)
      await expect.poll(async () => (await tipState(page)).visible).toBe(true)
      const t = await tipState(page)
      const cx = t.box.left + t.box.width / 2
      const cy = t.box.top + t.box.height / 2
      // Control: the tooltip's centre is over the paired card's link, so a
      // tooltip that took the click would stop this navigation.
      const link = await page.locator('#paired').boundingBox()
      expect(
        cx > link.x && cx < link.x + link.width && cy > link.y && cy < link.y + link.height
      ).toBe(true)
      // The node is drawn at that point, and hit testing passes through it to the card.
      const hit = await page.evaluate(
        ([x, y, sel]) => {
          const el = document.elementFromPoint(x, y)
          const node = document.querySelector(sel)
          const r = node.getBoundingClientRect()
          return {
            nodeCoversPoint: x > r.left && x < r.right && y > r.top && y < r.bottom,
            hitIsNode: !!el && !!el.closest(sel),
            hitInLink: !!el && !!el.closest('#paired'),
          }
        },
        [cx, cy, TIP]
      )
      expect(hit).toEqual({ nodeCoversPoint: true, hitIsNode: false, hitInLink: true })
      await page.mouse.click(cx, cy)
      await expect(page).toHaveURL(/#open-paired$/)
    })

    test('the node is removed when the chart unmounts', async ({ page }) => {
      await open(page, theme)
      await hoverSlot(page, 'paired', 3)
      await expect.poll(async () => (await tipState(page)).count).toBe(1)
      await page.mouse.move(2, 2)
      await page.locator('#unmount').click()
      await expect(page.locator('#paired canvas')).toHaveCount(0)
      expect((await tipState(page)).count).toBe(0)
    })
  })
}

test.describe('behaviour: 390, touch', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('under (hover: none) a tap navigates and draws no tooltip, DOM or canvas', async ({
    page,
  }) => {
    await open(page, 'light')
    // Control: this context really is a no-hover device.
    expect(await page.evaluate(() => matchMedia('(hover: none)').matches)).toBe(true)
    // The canvas tooltip is off on the sparkline here too, so nothing paints
    // inside the 48px either. Its positive control, the same slot drawing a
    // node under `(hover: hover)` at 390, is in the next describe.
    expect(await page.evaluate(() => window.__chartTooltip('paired'))).toEqual({
      enabled: false,
      external: true,
    })
    const canvas = page.locator('#paired canvas')
    await canvas.scrollIntoViewIfNeeded()
    await canvas.tap()
    await expect(page).toHaveURL(/#open-paired$/)
    expect((await tipState(page)).count).toBe(0)
  })
})

test.describe('behaviour: 390, mouse', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('positive control for the touch test: the same slot at 390 draws the node under (hover: hover)', async ({
    page,
  }) => {
    await open(page, 'light')
    expect(await page.evaluate(() => matchMedia('(hover: hover)').matches)).toBe(true)
    await hoverSlot(page, 'paired', 3)
    await expect.poll(async () => (await tipState(page)).visible).toBe(true)
    expect((await tipState(page)).lines).toEqual(PAIRED_SLOT3)
  })

  test('at 390 the edge tooltip is clamped and the page does not scroll sideways', async ({
    page,
  }) => {
    await open(page, 'dark')
    await hoverSlot(page, 'edge', 6)
    await expect.poll(async () => (await tipState(page)).visible).toBe(true)
    const t = await tipState(page)
    expect(t.lines).toEqual(['x: 17 Dec', 'created: y: 2', 'done: y: 3'])
    expect(t.box.left).toBeGreaterThanOrEqual(8 - 0.5)
    expect(t.box.right).toBeLessThanOrEqual(t.clientWidth - 8 + 0.5)
    expect(await pageScrollsSideways(page)).toEqual({ left: 0, over: 0 })
  })
})

test.describe('guard: regular and compact keep the canvas tooltip', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('Chart.js resolves the canvas tooltip on them, and hovering draws no DOM node', async ({
    page,
  }) => {
    await open(page, 'light')
    for (const id of ['regular', 'compact']) {
      expect(await page.evaluate((i) => window.__chartTooltip(i), id)).toEqual({
        enabled: true,
        external: false,
      })
      await hoverSlot(page, id, 3)
    }
    expect((await tipState(page)).count).toBe(0)
  })
})
