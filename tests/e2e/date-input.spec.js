import { expect, test } from '@playwright/test'

// AspDateInput (system_3 #12810, design_conventions §3.184): the browser's own
// date and datetime-local control in AspInput's field shell. The fixture
// renders the story's variants with an AspInput beside them, so the shell is
// checked against AspInput itself, not against numbers copied from it.

const FIXTURE = '/tests/e2e/fixtures/date-input.html'
const open = async (page, theme, extra = '') => {
  await page.goto(`${FIXTURE}?theme=${theme}${extra}`, { waitUntil: 'networkidle' })
  await page.locator('#text input').waitFor()
}

const probe = (page, id) => page.locator(`#${id}`)
const input = (page, id) => page.locator(`#${id} input`)
const line = (page, id) => page.locator(`#${id} .field__empty-text`)
const clear = (page, id) => page.locator(`#${id} [data-asp-date-clear]`)
const events = (page) => page.evaluate(() => window.__events.splice(0))

// The line exists only where the engine draws its text as
// ::-webkit-datetime-edit (Chromium, WebKit). Firefox shows its own mask,
// muted from the field's ink, and no line (§3.184 Decision 5).
const hasLine = (browserName) => browserName !== 'firefox'

// An empty, unfocused field reads as empty: data-empty, and the line where the
// engine has one.
const expectShownEmpty = async (page, id, browserName) => {
  await expect(input(page, id)).toHaveAttribute('data-empty', '')
  if (hasLine(browserName)) await expect(line(page, id)).toBeVisible()
  else await expect(line(page, id)).toBeHidden()
}

// The colour an element gets from `rule` under an ancestor whose colour is
// --text-body: the field's own ink, as the component mutes from it.
const inkUnderBody = (page, rule) =>
  page.evaluate((rule) => {
    const outer = document.createElement('span')
    outer.style.color = 'var(--text-body)'
    const inner = document.createElement('span')
    inner.style.color = rule
    outer.append(inner)
    document.body.append(outer)
    const c = getComputedStyle(inner).color
    outer.remove()
    return c
  }, rule)

// One segment typed by keyboard, then focus leaves: the value is '' but the
// field holds a partial entry (validity.badInput). Returns whether the engine
// took one: Playwright's Linux WebKit draws no segments and takes no typing
// into a date field, so there is no partial entry to test there.
const typePartly = async (page, id) => {
  await input(page, id).focus()
  await page.keyboard.type('1')
  await input(page, id).evaluate((el) => el.blur())
  return input(page, id).evaluate((el) => el.validity.badInput)
}
// Only WebKit may skip; every other engine must hold the partial entry.
const typePartlyOrSkip = async (page, id, browserName) => {
  const partial = await typePartly(page, id)
  test.skip(browserName === 'webkit' && !partial, 'this WebKit build takes no typing into a date field')
  expect(partial, 'the field holds a partial entry').toBe(true)
}

// Decode a PNG in the page, so pixels are read without a dependency.
const PIXELS = `async (b64) => {
  const blob = await (await fetch('data:image/png;base64,' + b64)).blob()
  const bmp = await createImageBitmap(blob)
  const cv = new OffscreenCanvas(bmp.width, bmp.height)
  const cx = cv.getContext('2d')
  cx.drawImage(bmp, 0, 0)
  return { w: bmp.width, h: bmp.height, d: cx.getImageData(0, 0, bmp.width, bmp.height).data }
}`

// The text contrast of a locator on screen: the shot's most frequent colour is
// the ground, and the pixel furthest from it is the ink. Measured from pixels,
// not tokens (acceptance 5).
const pixelContrast = async (page, locator) => {
  await locator.scrollIntoViewIfNeeded()
  const box = await locator.boundingBox()
  const pad = 2
  const png = await page.screenshot({
    clip: { x: box.x - pad, y: box.y - pad, width: box.width + 2 * pad, height: box.height + 2 * pad },
  })
  return page.evaluate(
    async ({ b64, PIXELS }) => {
      // eslint-disable-next-line no-eval
      const { d } = await eval(PIXELS)(b64)
      const counts = new Map()
      for (let i = 0; i < d.length; i += 4) {
        const k = `${d[i]},${d[i + 1]},${d[i + 2]}`
        counts.set(k, (counts.get(k) || 0) + 1)
      }
      const ground = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0].split(',').map(Number)
      const lum = ([r, g, b]) => {
        const f = (c) => {
          const s = c / 255
          return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
        }
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
      }
      const ratio = (a, b) => {
        const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
        return (hi + 0.05) / (lo + 0.05)
      }
      let best = 1
      for (const k of counts.keys()) best = Math.max(best, ratio(k.split(',').map(Number), ground))
      return best
    },
    { b64: png.toString('base64'), PIXELS }
  )
}

// The calendar indicator lives in the input's user-agent shadow root, out of
// the page's reach, so its box is read over CDP (Chromium only).
const indicatorBox = async (page, id) => {
  const cdp = await page.context().newCDPSession(page)
  const { root } = await cdp.send('DOM.getDocument', { depth: -1, pierce: true })
  const find = (node, pred) => {
    if (pred(node)) return node
    for (const kid of [...(node.children || []), ...(node.shadowRoots || [])]) {
      const hit = find(kid, pred)
      if (hit) return hit
    }
    return null
  }
  const attr = (node, name) => {
    const a = node.attributes || []
    const i = a.indexOf(name)
    return i >= 0 ? a[i + 1] : null
  }
  const host = find(root, (n) => n.nodeName === 'INPUT' && attr(n, 'data-test') === id)
  const ind = find(host, (n) => attr(n, 'pseudo') === '-webkit-calendar-picker-indicator')
  const { model } = await cdp.send('DOM.getBoxModel', { nodeId: ind.nodeId })
  const [x1, y1, x2, , , , , y4] = model.border
  await cdp.detach()
  return { x: x1, y: y1, width: x2 - x1, height: y4 - y1 }
}

for (const theme of ['light', 'dark']) {
  test.describe(`${theme} theme`, () => {
    test.beforeEach(async ({ page }) => {
      // Transitions off, so a focus read is the settled value.
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.setViewportSize({ width: 1440, height: 900 })
      await open(page, theme)
    })

    test('1. the box matches AspInput: 34px, the same border, radius and fill, both types, empty and filled', async ({
      page,
    }) => {
      const read = (id) =>
        probe(page, id)
          .locator('.field__control')
          .evaluate((el) => {
            const s = getComputedStyle(el)
            return {
              height: el.getBoundingClientRect().height,
              border: s.borderTopColor,
              width: s.borderTopWidth,
              radius: s.borderTopLeftRadius,
              fill: s.backgroundColor,
            }
          })
      const text = await read('text')
      expect(text.height).toBe(34)
      for (const id of ['date-empty', 'date-filled', 'dt-empty', 'dt-filled']) {
        expect(await read(id), id).toEqual(text)
      }
    })

    test('2. the label names the input: getByLabel finds it, and label[for] is its id', async ({
      page,
    }) => {
      await expect(page.getByLabel('Round trip', { exact: true })).toHaveAttribute(
        'data-test',
        'roundtrip'
      )
      const [forId, id] = await probe(page, 'roundtrip').evaluate((el) => [
        el.querySelector('label').htmlFor,
        el.querySelector('input').id,
      ])
      expect(forId).toBe(id)
    })

    test("4. the value round-trips as the input's own string; a null reads as empty", async ({
      page,
      browserName,
    }) => {
      await events(page)
      await input(page, 'roundtrip').fill('2026-12-20')
      const date = (await events(page)).filter((e) => e.id === 'roundtrip' && e.kind === 'update')
      expect(date.map((e) => e.value)).toEqual(['2026-12-20'])

      await input(page, 'roundtrip-dt').fill('2026-12-20T00:00')
      const dt = (await events(page)).filter((e) => e.id === 'roundtrip-dt' && e.kind === 'update')
      expect(dt.map((e) => e.value)).toEqual(['2026-12-20T00:00'])

      await expect(input(page, 'date-null')).toHaveValue('')
      await expectShownEmpty(page, 'date-null', browserName)
    })

    test("5. empty and unfocused: data-empty, and the line in --text-muted mixed from the field's own ink", async ({
      page,
      browserName,
    }) => {
      for (const id of ['date-empty', 'dt-empty', 'card']) await expectShownEmpty(page, id, browserName)
      if (hasLine(browserName)) {
        await expect(line(page, 'date-empty')).toHaveText('Not set')
        await expect(line(page, 'clearable-empty')).toHaveText('No limit')
        // --text-muted mixed from --text-body, as AspInput's placeholder is; on
        // a dark card too, not from the card's white.
        const muted = await inkUnderBody(page, 'var(--text-muted)')
        await expect(line(page, 'date-empty')).toHaveCSS('color', muted)
        await expect(line(page, 'card')).toHaveCSS('color', muted)
      } else {
        // Firefox: the engine's own mask, and its calendar button, in the
        // field's ink muted the same way; once filled, the full ink.
        const muted = await inkUnderBody(page, 'color-mix(in srgb, var(--text-body) 88%, transparent)')
        await expect(input(page, 'date-empty')).toHaveCSS('color', muted)
        await expect(input(page, 'card')).toHaveCSS('color', muted)
        await expect(input(page, 'date-filled')).toHaveCSS(
          'color',
          await inkUnderBody(page, 'var(--text-body)')
        )
      }
    })

    test('5. focus and a value both drop data-empty and the line', async ({ page, browserName }) => {
      await input(page, 'date-empty').focus()
      await expect(input(page, 'date-empty')).not.toHaveAttribute('data-empty')
      await expect(line(page, 'date-empty')).toBeHidden()
      await input(page, 'date-empty').evaluate((el) => el.blur())
      await expectShownEmpty(page, 'date-empty', browserName)

      await input(page, 'date-empty').fill('2026-12-20')
      await input(page, 'date-empty').evaluate((el) => el.blur())
      await expect(input(page, 'date-empty')).not.toHaveAttribute('data-empty')
      await expect(line(page, 'date-empty')).toBeHidden()
      await expect(line(page, 'date-filled')).toBeHidden()
    })

    test('5. a partly typed field is not empty: no data-empty, no line', async ({
      page,
      browserName,
    }) => {
      await typePartlyOrSkip(page, 'roundtrip', browserName)
      await expect(input(page, 'roundtrip')).toHaveValue('')
      await expect(input(page, 'roundtrip')).not.toHaveAttribute('data-empty')
      await expect(line(page, 'roundtrip')).toBeHidden()
    })

    test('5. a click on the line reaches the input', async ({ page, browserName }) => {
      test.skip(!hasLine(browserName), 'Firefox draws no line')
      // The line takes no pointer events, so a click at its place lands on the
      // input under it.
      const box = await line(page, 'date-empty').boundingBox()
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
      await expect(input(page, 'date-empty')).toBeFocused()
    })

    test("5. Chromium: while empty, the engine's mask is not painted and the calendar indicator is", async ({
      page,
      browserName,
    }) => {
      test.skip(browserName !== 'chromium', 'reads the indicator over CDP')
      // Take the component's own line out, so what is left is what the engine
      // paints: no mask, only the indicator.
      await page.addStyleTag({ content: '#date-empty .field__empty { visibility: hidden }' })
      const control = probe(page, 'date-empty').locator('.field__control')
      const ind = await indicatorBox(page, 'date-empty')
      const box = await control.boundingBox()
      const png = await control.screenshot()
      const result = await page.evaluate(
        async ({ b64, indLeft, PIXELS }) => {
          // eslint-disable-next-line no-eval
          const { w, h, d } = await eval(PIXELS)(b64)
          const at = (x, y) => [d[(y * w + x) * 4], d[(y * w + x) * 4 + 1], d[(y * w + x) * 4 + 2]]
          const ground = at(Math.round(w / 2), Math.round(h / 2))
          const far = (p) => Math.max(...p.map((c, i) => Math.abs(c - ground[i])))
          let textArea = 0
          for (let y = 6; y < h - 6; y += 1)
            for (let x = 10; x < indLeft - 2; x += 1) textArea = Math.max(textArea, far(at(x, y)))
          let indicator = 0
          for (let y = 6; y < h - 6; y += 1)
            for (let x = indLeft; x < w - 6; x += 1) indicator = Math.max(indicator, far(at(x, y)))
          return { textArea, indicator }
        },
        { b64: png.toString('base64'), indLeft: Math.round(ind.x - box.x), PIXELS }
      )
      expect(result.textArea, 'nothing painted where the mask would be').toBeLessThanOrEqual(2)
      expect(result.indicator, 'the calendar indicator is painted').toBeGreaterThan(60)
    })

    test("6. focus looks like AspInput's: the same border colour and ring", async ({ page }) => {
      const focusedLook = async (id) => {
        await input(page, id).focus()
        return probe(page, id)
          .locator('.field__control')
          .evaluate((el) => {
            const s = getComputedStyle(el)
            return { border: s.borderTopColor, shadow: s.boxShadow }
          })
      }
      const text = await focusedLook('text')
      expect(await focusedLook('date-empty')).toEqual(text)
      expect(await focusedLook('dt-filled')).toEqual(text)
    })

    test("7. the input inherits the theme's color-scheme", async ({ page }) => {
      await expect(input(page, 'date-empty')).toHaveCSS('color-scheme', theme)
    })

    test('8. Clear is hidden and no button while it cannot act; its name is the word and the label', async ({
      page,
    }) => {
      for (const id of ['clearable-empty', 'disabled', 'readonly', 'required']) {
        await expect(clear(page, id), id).toBeHidden()
        await expect(probe(page, id).getByRole('button'), id).toHaveCount(0)
        // Not focusable: Tab from the input above skips it.
        await input(page, id).focus()
        await page.keyboard.press('Shift+Tab')
        await expect(clear(page, id), id).not.toBeFocused()
      }
      await expect(clear(page, 'clearable')).toBeVisible()
      await expect(
        probe(page, 'clearable').getByRole('button', { name: 'Clear Due date', exact: true })
      ).toHaveCount(1)
      await expect(clear(page, 'rensa')).toHaveText('Rensa')
      await expect(probe(page, 'rensa').getByRole('button')).toHaveAccessibleName('Rensa Slutdatum')
    })

    test('8. Clear shows once a field is partly typed', async ({ page, browserName }) => {
      await typePartlyOrSkip(page, 'clearable-empty', browserName)
      await expect(clear(page, 'clearable-empty')).toBeVisible()
    })

    test("8. pressing Clear acts as an edit: update then change with '', one native input, focus back", async ({
      page,
    }) => {
      await events(page)
      await clear(page, 'clearable').click()
      const seen = (await events(page)).filter((e) => e.id === 'clearable')
      // The component's own emits, in order: update, then change.
      expect(seen.filter((e) => e.kind !== 'native-input')).toEqual([
        { id: 'clearable', kind: 'update', value: '' },
        { id: 'clearable', kind: 'change', value: '' },
      ])
      // A consumer's own `input` listener on the input hears it once.
      expect(seen.filter((e) => e.kind === 'native-input')).toHaveLength(1)
      await expect(input(page, 'clearable')).toBeFocused()
      await expect(input(page, 'clearable')).toHaveValue('')
      await expect(clear(page, 'clearable')).toBeHidden()
    })

    test('8. Clear on a partly typed field leaves no bad input, and the line shows once focus leaves', async ({
      page,
      browserName,
    }) => {
      await typePartlyOrSkip(page, 'clearable-empty', browserName)
      await clear(page, 'clearable-empty').click()
      expect(await input(page, 'clearable-empty').evaluate((el) => el.validity.badInput)).toBe(
        false
      )
      await expect(input(page, 'clearable-empty')).toBeFocused()
      await input(page, 'clearable-empty').evaluate((el) => el.blur())
      await expectShownEmpty(page, 'clearable-empty', browserName)
      await expect(clear(page, 'clearable-empty')).toBeHidden()
    })

    test('8, 9. at 390px a wrapping label row keeps its width and height, filled and empty', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 390, height: 900 })
      const row = probe(page, 'clearable-long').locator('.field__label-row')
      const label = await probe(page, 'clearable-long').locator('label').boundingBox()
      expect(label.height, 'the label wraps').toBeGreaterThan(30)
      const filled = await row.boundingBox()
      const clearBox = await clear(page, 'clearable-long').boundingBox()
      expect(clearBox.x + clearBox.width).toBeLessThanOrEqual(filled.x + filled.width + 0.5)
      await clear(page, 'clearable-long').click()
      await expect(clear(page, 'clearable-long')).toBeHidden()
      // Within 0.01px: Firefox rounds a box's float differently between reads.
      const empty = await row.boundingBox()
      expect(empty.x).toBeCloseTo(filled.x, 2)
      expect(empty.width).toBeCloseTo(filled.width, 2)
      expect(empty.height).toBeCloseTo(filled.height, 2)
    })

    test("9. Clear's hit area is at least 24x24, also while pressed, and the row is no taller with it", async ({
      page,
    }) => {
      const hitArea = () =>
        page.evaluate(() => {
          const btn = document.querySelector('#rensa [data-asp-date-clear]')
          const row = btn.closest('.field__label-row').getBoundingClientRect()
          const b = btn.getBoundingClientRect()
          const s = getComputedStyle(btn, '::before')
          const w = parseFloat(s.width)
          const h = parseFloat(s.height)
          const top = row.top + parseFloat(s.top)
          const left = b.left + b.width / 2 - w / 2
          const e = 0.5
          const corners = [
            [left + e, top + e],
            [left + w - e, top + e],
            [left + e, top + h - e],
            [left + w - e, top + h - e],
          ]
          return {
            size: [w, h],
            hits: corners.map(([x, y]) => btn.contains(document.elementFromPoint(x, y))),
          }
        })
      await probe(page, 'rensa').scrollIntoViewIfNeeded()
      const rest = await hitArea()
      expect(rest.size[0]).toBeGreaterThanOrEqual(24)
      expect(rest.size[1]).toBeGreaterThanOrEqual(24)
      expect(rest.hits).toEqual([true, true, true, true])

      const b = await clear(page, 'rensa').boundingBox()
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
      await page.mouse.down()
      expect((await hitArea()).hits).toEqual([true, true, true, true])
      await expect(clear(page, 'rensa')).toHaveCSS('transform', 'none')
      await page.mouse.up()

      const rowOf = (id) => probe(page, id).locator('.field__label-row').boundingBox()
      const plain = await rowOf('date-filled')
      expect((await rowOf('clearable')).height).toBeCloseTo(plain.height, 2)
      await clear(page, 'clearable').click()
      await expect(clear(page, 'clearable')).toBeHidden()
      expect((await rowOf('clearable')).height).toBeCloseTo(plain.height, 2)
    })

    test('9. Chromium: the calendar indicator is at least 24x24', async ({ page, browserName }) => {
      test.skip(browserName !== 'chromium', 'reads the indicator over CDP')
      for (const id of ['date-empty', 'dt-filled']) {
        const ind = await indicatorBox(page, id)
        expect(ind.width, id).toBeGreaterThanOrEqual(24)
        expect(ind.height, id).toBeGreaterThanOrEqual(24)
      }
    })
  })

  test.describe(`${theme} theme, measured at 2x`, () => {
    test.use({ deviceScaleFactor: 2 })

    test('5. the empty line clears 4.5:1 against its field, on the page, on a dark card and in AspModal', async ({
      page,
      browserName,
    }) => {
      // Firefox has no line: its own muted mask is what an empty field shows.
      const shown = (id) => (hasLine(browserName) ? line(page, id) : input(page, id))
      await page.setViewportSize({ width: 1440, height: 1200 })
      // The page and the card without the modal's scrim over them, then the modal.
      for (const [extra, ids] of [
        ['', ['date-empty', 'card']],
        ['&modal=1', ['modal']],
      ]) {
        await open(page, theme, extra)
        for (const id of ids) {
          const ratio = await pixelContrast(page, shown(id))
          expect(ratio, `${id}: ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5)
        }
      }
    })
  })
}

test('3. the type allowlist is closed: type="time" fails the prop validator', async ({ page }) => {
  const warnings = []
  page.on('console', (msg) => {
    if (msg.type() === 'warning' || msg.type() === 'error') warnings.push(msg.text())
  })
  await open(page, 'light')
  expect(warnings.filter((w) => w.includes('Invalid prop'))).toEqual([])
  await open(page, 'light', '&bad=1')
  expect(warnings.some((w) => w.includes('Invalid prop') && w.includes('"type"'))).toBe(true)
})
