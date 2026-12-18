/**
 * system_3 #14514 (§3.162 Decision 7, as amended by #14513): once a table's
 * default layout overflows its AspContent box, it takes its cells' width, each
 * cell up to `min(30ch, the box)`, so a long cell reads on one or two lines
 * instead of a word or two per line. A table that fits keeps today's layout.
 *
 * Two groups, as content-wide-table.spec.js (#14508) has:
 *   - `behaviour`: what this change adds. Each test fails on the component
 *     before it (875ea68), where the wide table settles at 711px and its
 *     tallest row is 4 lines.
 *   - `guard`: what it must not break. Each holds before and after, and each
 *     carries a positive control showing its read can see what it guards.
 */
import { expect, test } from '@playwright/test'

const FIXTURE = '/tests/e2e/fixtures/content-table-width.html'
const REGIONS = ['page', 'bubble', 'own']
// The tables in each region, in the fixture's order.
const WIDE = 0
const NARROW = 1
const PROSE = 2
const CODE = 3
const MIXED = 4

const open = async (page, theme) => {
  await page.goto(`${FIXTURE}?theme=${theme}`, { waitUntil: 'networkidle' })
  await expect(page.locator('.asp-content[data-ready="true"]')).toHaveCount(3)
  await expect(page.locator('#page table')).toHaveCount(5)
  // Widths measured before the web font loads are the fallback face's.
  await page.evaluate(() => document.fonts.ready)
}

/**
 * One table's geometry. `cap` is min(30ch in the cell's font, the box). A
 * cell's `lines` counts its distinct line boxes, read from its text's rects.
 */
const table = (page, region, index) =>
  page.evaluate(
    ([region, index]) => {
      const t = document.querySelectorAll(`#${region} table`)[index]
      const s = t.closest('.asp-content__wide-scroll')
      const cells = [...t.querySelectorAll('th, td')]
      const probe = document.createElement('span')
      probe.textContent = '0'.repeat(30)
      probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap'
      cells[0].appendChild(probe)
      const ch30 = probe.getBoundingClientRect().width
      probe.remove()
      const lines = (cell) => {
        const range = document.createRange()
        range.selectNodeContents(cell)
        const mids = []
        for (const r of range.getClientRects()) {
          if (r.width < 1) continue
          const mid = r.top + r.height / 2
          if (!mids.some((m) => Math.abs(m - mid) < 10)) mids.push(mid)
        }
        return mids.length
      }
      const content = (cell) => {
        const st = getComputedStyle(cell)
        return (
          cell.getBoundingClientRect().width -
          parseFloat(st.paddingLeft) -
          parseFloat(st.paddingRight) -
          parseFloat(st.borderLeftWidth) -
          parseFloat(st.borderRightWidth)
        )
      }
      return {
        client: s.clientWidth,
        scroll: s.scrollWidth,
        width: t.getBoundingClientRect().width,
        tabindex: s.getAttribute('tabindex'),
        cap: Math.min(ch30, s.clientWidth),
        cells: cells.map((c) => ({
          text: c.textContent.trim(),
          width: c.getBoundingClientRect().width,
          content: content(c),
          lines: lines(c),
        })),
        tallestBodyRow: Math.max(
          ...[...t.tBodies[0].rows].map((r) => Math.max(...[...r.cells].map(lines)))
        ),
      }
    },
    [region, index]
  )

/** Where each `code` in a table's body sits against its own cell and the next. */
const codeFit = (page, region, index) =>
  page.evaluate(
    ([region, index]) => {
      const t = document.querySelectorAll(`#${region} table`)[index]
      return [...t.tBodies[0].rows[0].cells].map((cell) => {
        const code = cell.querySelector('code')
        const c = cell.getBoundingClientRect()
        const next = cell.nextElementSibling?.getBoundingClientRect()
        if (!code) return { text: cell.textContent.trim(), width: c.width }
        const k = code.getBoundingClientRect()
        return {
          text: code.textContent,
          width: c.width,
          codeWidth: k.width,
          lines: code.getClientRects().length,
          insideCell: k.left >= c.left - 0.5 && k.right <= c.right + 0.5,
          clearOfNext: !next || k.right <= next.left + 0.5,
        }
      })
    },
    [region, index]
  )

const IDENTIFIER = 'backend.human_review_queue.subject_review_state_for_task'
const READ_SITE = 'backend/db.py::get_connection_string_for_role'

for (const width of [390, 360]) {
  for (const theme of ['light', 'dark']) {
    test.describe(`behaviour: ${width}px, ${theme}`, () => {
      test.use({ viewport: { width, height: 900 } })

      test('an overflowing table takes its cells’ width: each line within min(30ch, the box), no row over 2 lines', async ({
        page,
      }) => {
        await open(page, theme)
        for (const region of REGIONS) {
          const t = await table(page, region, WIDE)
          // Still a scroller: the table is wider than its box.
          expect(t.scroll, `${region}: the wide table overflows`).toBeGreaterThan(t.client + 20)
          expect(t.cap, `${region}: 30ch at 16px Iosevka`).toBeGreaterThan(200)
          for (const cell of t.cells) {
            expect(cell.content, `${region}: "${cell.text}" is within the cap`).toBeLessThanOrEqual(
              t.cap + 0.5
            )
          }
          // The one word that is long reads whole on one line.
          const word = t.cells.find((c) => c.text === 'verify_queue_wait_seconds')
          expect(word.lines).toBe(1)
          // Before: "trailing / twenty-four / hours" and the like, 4 lines.
          expect(t.tallestBodyRow, `${region}: the tallest row`).toBeLessThanOrEqual(2)
        }
      })

      test('a code cell: an identifier longer than the cap widens its column; code with spaces wraps at the cap', async ({
        page,
      }) => {
        await open(page, theme)
        for (const region of REGIONS) {
          const t = await table(page, region, CODE)
          const [identifier, command, note] = await codeFit(page, region, CODE)

          expect(identifier.text).toBe(IDENTIFIER)
          // Control: the identifier is longer than the cap, so it is the case.
          expect(identifier.codeWidth).toBeGreaterThan(t.cap)
          expect(identifier.lines, `${region}: the identifier is one line`).toBe(1)
          expect(identifier.insideCell, `${region}: the identifier is inside its cell`).toBe(true)
          expect(
            identifier.clearOfNext,
            `${region}: the identifier is clear of the next column`
          ).toBe(true)

          // The command wraps, in a cell at the cap. Before, the cell was
          // narrower than the cap (the table sat at its minimum width).
          expect(command.lines, `${region}: the command wraps`).toBeGreaterThanOrEqual(2)
          expect(command.width, `${region}: the command's cell is at the cap`).toBeGreaterThan(
            t.cap - 1
          )
          expect(command.width).toBeLessThanOrEqual(t.cap + 0.5)
          expect(command.insideCell).toBe(true)

          // A short cell stays as wide as its text.
          expect(note.width, `${region}: "short" keeps its width`).toBeLessThan(100)
        }
      })

      // system_3 #14575: the mark for a word over the cap lifted the cap for
      // the whole cell, so prose beside a long code token set on one line
      // (861px here, and 2018px on the console's configuration inventory).
      test('prose with a code token over the cap: the cell is as wide as the token, and the prose wraps', async ({
        page,
      }) => {
        await open(page, theme)
        for (const region of REGIONS) {
          const t = await table(page, region, MIXED)
          const [, site] = await codeFit(page, region, MIXED)
          const cell = t.cells.find((c) => c.text.startsWith('read once at startup'))

          expect(site.text).toBe(READ_SITE)
          // Control: the token is longer than the cap, so the cell is marked.
          expect(site.codeWidth).toBeGreaterThan(t.cap)
          // The token stays whole, inside its cell and clear of the next.
          expect(site.lines, `${region}: the token is one line`).toBe(1)
          expect(site.insideCell, `${region}: the token is inside its cell`).toBe(true)
          expect(site.clearOfNext, `${region}: the token is clear of the next column`).toBe(true)
          // The cell is the token's width, give or take scrollWidth's rounding,
          // not its whole text on one line.
          expect(cell.content, `${region}: the cell is as wide as the token`).toBeLessThanOrEqual(
            site.codeWidth + 4
          )
          expect(cell.lines, `${region}: the prose wraps`).toBeGreaterThanOrEqual(2)
        }
      })
    })
  }
}

for (const theme of ['light', 'dark']) {
  test.describe(`behaviour: resize, ${theme}`, () => {
    test.use({ viewport: { width: 390, height: 900 } })

    test('390 → 1440 → 390: the table fits at 1440 and takes its cells’ width again at 390', async ({
      page,
    }) => {
      await open(page, theme)
      for (const region of REGIONS) {
        expect((await table(page, region, WIDE)).tallestBodyRow).toBeLessThanOrEqual(2)
      }

      await page.setViewportSize({ width: 1440, height: 900 })
      for (const region of REGIONS) {
        await expect
          .poll(async () => {
            const t = await table(page, region, WIDE)
            return t.scroll <= t.client && Math.abs(t.width - t.client) <= 1
          }, `${region}: fits at 1440, at the box's full width`)
          .toBe(true)
        expect((await table(page, region, WIDE)).tabindex).toBeNull()
      }

      await page.setViewportSize({ width: 390, height: 900 })
      for (const region of REGIONS) {
        await expect
          .poll(
            async () => (await table(page, region, WIDE)).tallestBodyRow,
            `${region}: back at 390`
          )
          .toBeLessThanOrEqual(2)
        const t = await table(page, region, WIDE)
        expect(t.scroll).toBeGreaterThan(t.client + 20)
        expect(t.tabindex).toBe('0')
      }
    })
  })
}

for (const width of [390, 360]) {
  for (const theme of ['light', 'dark']) {
    test.describe(`guard: ${width}px, ${theme}`, () => {
      test.use({ viewport: { width, height: 900 } })

      test('a table that fits keeps its layout: full width, no scroll, no keyboard stop', async ({
        page,
      }) => {
        await open(page, theme)
        for (const region of REGIONS) {
          // Control: the read sees a table that overflows, in the same region.
          const wide = await table(page, region, WIDE)
          expect(wide.scroll).toBeGreaterThan(wide.client)
          expect(wide.tabindex).toBe('0')

          for (const [name, index] of [
            ['narrow', NARROW],
            ['prose', PROSE],
          ]) {
            const t = await table(page, region, index)
            expect(
              Math.abs(t.width - t.client),
              `${region} ${name}: as wide as its box`
            ).toBeLessThanOrEqual(1)
            expect(t.scroll, `${region} ${name}: does not scroll`).toBeLessThanOrEqual(t.client)
            expect(t.tabindex, `${region} ${name}: not a stop`).toBeNull()
          }
        }
      })

      test('the page, AspContent and the bubbles never scroll sideways', async ({ page }) => {
        await open(page, theme)
        // Control: the same read-back moves a box that does scroll.
        const moved = await page
          .locator('#page .asp-content__wide-scroll')
          .first()
          .evaluate((el) => {
            el.scrollLeft = 60
            return el.scrollLeft
          })
        expect(moved).toBeGreaterThan(0)

        const still = await page.evaluate(() =>
          [
            ['document', document.scrollingElement],
            ...[...document.querySelectorAll('.asp-content')].map((el, i) => [
              `asp-content ${i}`,
              el,
            ]),
            ...[...document.querySelectorAll('.chat-bubble__content, .chat-bubble__body')].map(
              (el, i) => [`bubble ${i}`, el]
            ),
          ].map(([name, el]) => {
            el.scrollLeft = 60
            return { name, scrollLeft: el.scrollLeft }
          })
        )
        for (const b of still) expect(b.scrollLeft, `${b.name} scrolled sideways`).toBe(0)
      })
    })
  }
}

for (const theme of ['light', 'dark']) {
  test.describe(`guard: 1440, ${theme}`, () => {
    test.use({ viewport: { width: 1440, height: 900 } })

    test('at 1440 the wide table fits on the page and in the bubbles, and does not scroll', async ({
      page,
    }) => {
      await open(page, theme)
      for (const region of REGIONS) {
        const t = await table(page, region, WIDE)
        expect(t.scroll, `${region}: fits`).toBeLessThanOrEqual(t.client)
        expect(
          Math.abs(t.width - t.client),
          `${region}: at the box's full width`
        ).toBeLessThanOrEqual(1)
        expect(t.tabindex).toBeNull()
      }
      expect((await table(page, 'page', WIDE)).client).toBe(1408)
      expect((await table(page, 'bubble', WIDE)).client).toBe(1032)

      // Control: the same read sees the scroll once the box is narrow.
      await page.setViewportSize({ width: 390, height: 900 })
      await expect
        .poll(async () => {
          const t = await table(page, 'bubble', WIDE)
          return t.scroll - t.client
        })
        .toBeGreaterThan(20)
    })

    test('a refresh while scrolled keeps the reader’s place', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 900 })
      await open(page, theme)
      const s = page.locator('#page .asp-content__wide-scroll').first()
      const end = await s.evaluate((el) => {
        el.scrollLeft = el.scrollWidth
        return el.scrollLeft
      })
      // Control: the box was scrolled, to its end.
      expect(end).toBeGreaterThan(100)
      // A theme flip re-reads every block (#14508), here the sizing with it.
      await page.evaluate((t) => {
        if (t === 'dark') document.documentElement.removeAttribute('data-theme')
        else document.documentElement.setAttribute('data-theme', 'dark')
      }, theme)
      await page.waitForTimeout(100)
      expect(await s.evaluate((el) => el.scrollLeft)).toBe(end)
    })
  })
}
