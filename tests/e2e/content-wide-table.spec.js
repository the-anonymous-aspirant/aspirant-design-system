/**
 * system_3 #14508 (§3.162 Decision 7; design ack c93013 on #14319, item 3): a
 * table or a fenced block in AspContent that is wider than its column scrolls
 * in its own box, so neither the page, nor a chat bubble, nor AspContent's own
 * box scrolls sideways. The box shows the side with more by an edge fade that
 * dissolves into the surface behind it, and is a keyboard stop only while it
 * overflows. In a chat bubble, table cells break between words only, so the
 * table can outgrow the bubble and the scroller engages at all.
 */
import { expect, test } from '@playwright/test'

const FIXTURE = '/tests/e2e/fixtures/content-wide-table.html'

const open = async (page, theme) => {
  await page.goto(`${FIXTURE}?theme=${theme}`, { waitUntil: 'networkidle' })
  // Every AspContent has rendered and every table and fenced block is wrapped.
  await expect(page.locator('.asp-content[data-ready="true"]')).toHaveCount(3)
  await expect(page.locator('.asp-content__wide')).toHaveCount(5)
}

const scroller = (page, region) => page.locator(`#${region} .asp-content__wide-scroll`).first()
const holder = (page, region) => page.locator(`#${region} .asp-content__wide`).first()

// Decode a PNG in the page, so pixels are read without a dependency (as
// date-input.spec.js does).
const PIXELS = `async (b64) => {
  const blob = await (await fetch('data:image/png;base64,' + b64)).blob()
  const bmp = await createImageBitmap(blob)
  const cv = new OffscreenCanvas(bmp.width, bmp.height)
  const cx = cv.getContext('2d')
  cx.drawImage(bmp, 0, 0)
  return Array.from(cx.getImageData(0, 0, bmp.width, bmp.height).data)
}`

const shotPixels = async (page, clip) => {
  const png = await page.screenshot({ clip })
  return page.evaluate(
    // eslint-disable-next-line no-eval
    async ({ b64, PIXELS }) => eval(PIXELS)(b64),
    { b64: png.toString('base64'), PIXELS }
  )
}

for (const width of [390, 360]) {
  for (const theme of ['light', 'dark']) {
    test.describe(`${width}px, ${theme}`, () => {
      test.use({ viewport: { width, height: 900 } })

      test('the table scrolls in its own box; the page, the bubble and AspContent do not', async ({
        page,
      }) => {
        await open(page, theme)
        for (const region of ['page', 'bubble', 'own']) {
          const s = scroller(page, region)
          const more = await s.evaluate((el) => el.scrollWidth - el.clientWidth)
          expect(more, `${region}: the table is wider than its box`).toBeGreaterThan(20)
          await s.evaluate((el) => el.scrollBy(80, 0))
          await expect.poll(() => s.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0)
        }

        // Read back: each box that must stay still is asked to scroll and
        // does not, because nothing in it is wider than it.
        const still = await page.evaluate(() => {
          const boxes = [
            ['document', document.scrollingElement],
            ...[...document.querySelectorAll('.asp-content')].map((el, i) => [`asp-content ${i}`, el]),
            ...[...document.querySelectorAll('.chat-bubble__content')].map((el, i) => [`bubble ${i}`, el]),
            ...[...document.querySelectorAll('.chat-bubble__body')].map((el, i) => [`bubble body ${i}`, el]),
          ]
          return boxes.map(([name, el]) => {
            el.scrollLeft = 60
            return { name, scrollLeft: el.scrollLeft, over: el.scrollWidth - el.clientWidth }
          })
        })
        for (const b of still) {
          expect(b.over, `${b.name} is wider than its box`).toBeLessThanOrEqual(0)
          expect(b.scrollLeft, `${b.name} scrolled sideways`).toBe(0)
        }

        // The bubble stays inside the viewport.
        const bubbleRight = await page
          .locator('#bubble .chat-bubble__body')
          .evaluate((el) => el.getBoundingClientRect().right)
        expect(bubbleRight).toBeLessThanOrEqual(width)
      })

      test('the edge fade shows the side with more, and goes at each end', async ({ page }) => {
        await open(page, theme)
        const s = scroller(page, 'page')
        const h = holder(page, 'page')
        const opacity = (pseudo) =>
          h.evaluate((el, p) => getComputedStyle(el, p).opacity, pseudo)

        await expect(h).toHaveClass(/asp-content__wide--end/)
        await expect(h).not.toHaveClass(/asp-content__wide--start/)
        await expect.poll(() => opacity('::after')).toBe('1')
        await expect.poll(() => opacity('::before')).toBe('0')

        await s.evaluate((el) => el.scrollBy(40, 0))
        await expect(h).toHaveClass(/asp-content__wide--start/)
        await expect(h).toHaveClass(/asp-content__wide--end/)

        await s.evaluate((el) => {
          el.scrollLeft = el.scrollWidth
        })
        await expect(h).toHaveClass(/asp-content__wide--start/)
        await expect(h).not.toHaveClass(/asp-content__wide--end/)
        await expect.poll(() => opacity('::after')).toBe('0')
      })

      test("in a bubble the fade ends in the bubble's own colour, not the page's", async ({
        page,
      }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await open(page, theme)
        for (const region of ['bubble', 'own']) {
          const h = holder(page, region)
          await expect(h).toHaveClass(/asp-content__wide--end/)
          const box = await h.boundingBox()
          const body = await page.locator(`#${region} .chat-bubble__body`).boundingBox()
          // The ground: a pixel of the bubble's own paint, in its bottom
          // padding below the table, clear of any text.
          const ground = await shotPixels(page, {
            x: Math.round(body.x + body.width / 2),
            y: Math.round(body.y + body.height - 3),
            width: 1,
            height: 1,
          })
          // The fade's outermost pixel column, the table's full height. The
          // table's row borders cross it, so a see-through fade shows them.
          const column = await shotPixels(page, {
            x: Math.floor(box.x + box.width - 1),
            y: Math.ceil(box.y),
            width: 1,
            height: Math.floor(box.height) - 1,
          })
          let worst = 0
          for (let i = 0; i < column.length; i += 4) {
            for (let c = 0; c < 3; c += 1) worst = Math.max(worst, Math.abs(column[i + c] - ground[c]))
          }
          expect(worst, `${region}: the fade edge differs from the bubble ground`).toBeLessThanOrEqual(3)

          // And it is not the page's colour: the bubble is a surface of its own.
          const pageGround = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
          const fade = await h.evaluate((el) =>
            el.style.getPropertyValue('--asp-content-wide-surface')
          )
          expect(fade).toMatch(/^rgb\(/)
          expect(fade).not.toBe(pageGround)
        }
      })

      test('a wide box is one keyboard stop with a name; a table that fits adds none', async ({
        page,
      }) => {
        await open(page, theme)
        const wide = scroller(page, 'page')
        await expect(wide).toHaveAttribute('tabindex', '0')
        await expect(wide).toHaveAttribute('role', 'region')
        await expect(wide).toHaveAttribute('aria-label', 'Table, scrolls sideways')

        const narrow = page.locator('#page .asp-content__wide-scroll').nth(1)
        await expect(narrow).toContainText('A')
        const narrowFits = await narrow.evaluate((el) => el.scrollWidth <= el.clientWidth)
        expect(narrowFits).toBe(true)
        await expect(narrow).not.toHaveAttribute('tabindex')
        await expect(narrow).not.toHaveAttribute('role')
        await expect(narrow.locator('..')).not.toHaveClass(/--end/)

        await wide.focus()
        await page.keyboard.press('ArrowRight')
        await expect.poll(() => wide.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0)
      })

      test('a wide fenced block keeps scrolling itself, inside a holder with the fade', async ({
        page,
      }) => {
        await open(page, theme)
        const pre = page.locator('#page .asp-content__wide--code > pre')
        await expect(pre).toHaveCount(1)
        expect(await pre.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true)
        await expect(pre).toHaveAttribute('tabindex', '0')
        await expect(pre).toHaveAttribute('aria-label', 'Code, scrolls sideways')
        await expect(page.locator('#page .asp-content__wide--code')).toHaveClass(
          /asp-content__wide--end/
        )
      })

      test('in a bubble, cells break between words; inline code elsewhere still breaks anywhere', async ({
        page,
      }) => {
        await open(page, theme)
        const wraps = await page.locator('#bubble').evaluate((section) => ({
          td: getComputedStyle(section.querySelector('td')).overflowWrap,
          th: getComputedStyle(section.querySelector('th')).overflowWrap,
          cellCode: getComputedStyle(section.querySelector('td code')).overflowWrap,
          inlineCode: getComputedStyle(section.querySelector('p code')).overflowWrap,
        }))
        expect(wraps).toEqual({
          td: 'normal',
          th: 'normal',
          cellCode: 'normal',
          inlineCode: 'anywhere',
        })
      })
    })
  }
}

test.describe('re-wrap and theme', () => {
  test.use({ viewport: { width: 390, height: 900 } })

  test('a re-render is wrapped again', async ({ page }) => {
    await open(page, 'light')
    await page.locator('#swap').click()
    const s = scroller(page, 'page')
    await expect(s).toContainText('Swapped')
    await expect(s).toHaveAttribute('tabindex', '0')
    await expect(holder(page, 'page')).toHaveClass(/asp-content__wide--end/)
  })

  test("a theme flip re-reads the surface each fade dissolves into", async ({ page }) => {
    await open(page, 'light')
    const read = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('.asp-content__wide:not(.asp-content__wide--code)')].map((el) =>
          el.style.getPropertyValue('--asp-content-wide-surface')
        )
      )
    const before = await read()
    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
    await expect.poll(read).not.toEqual(before)
    const pageGround = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
    const after = await read()
    // The page's table fades into the page's new colour.
    expect(after[0]).toBe(pageGround)
  })
})
