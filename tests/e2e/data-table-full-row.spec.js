import { expect, test } from '@playwright/test'

// A full row (system_3 #12301): a row for which `fullRow` answers true draws
// one cell across every column, filled by the `full-row` slot, in its own
// place in the order. It carries rowAttrs, is never a tab stop and never
// emits row-click, so only its own controls act. In a card it spans the card.

const open = (page, q = '') =>
  page.goto(`/tests/e2e/fixtures/data-table-full-row.html${q}`, { waitUntil: 'networkidle' })
const table = (page) => page.locator('#box table')
const line = (page) => page.locator('#box tr[data-test="line"]')

test('the full row is one cell across every column, in its own place', async ({ page }) => {
  await open(page)
  expect(await table(page).getAttribute('class')).not.toContain('data-table--cards')
  const rows = page.locator('#box tbody tr.data-table__row')
  await expect(rows).toHaveCount(3)
  await expect(rows.nth(1)).toHaveAttribute('data-test', 'line')
  const cells = line(page).locator('td')
  await expect(cells).toHaveCount(1)
  await expect(cells).toHaveAttribute('colspan', '5')
  await expect(cells).toHaveClass(/data-table__full-cell/)
  await expect(line(page).locator('[data-test="line-text"]')).toHaveText('Removed: Galerie Beispiel, €220.00. Taken off its draft.')
  // As wide as a whole row.
  const [l, r] = await Promise.all([line(page).boundingBox(), rows.nth(0).boundingBox()])
  expect(Math.abs(l.width - r.width)).toBeLessThanOrEqual(1)
  // The other rows keep their five cells.
  await expect(rows.nth(0).locator('td')).toHaveCount(5)
  await expect(rows.nth(2).locator('td')).toHaveCount(5)
})

test('the full row is no tab stop and opens nothing; its own button acts', async ({ page }) => {
  await open(page)
  await expect(line(page)).not.toHaveAttribute('tabindex', /.*/)
  await expect(line(page)).not.toHaveClass(/data-table__row--interactive/)
  await expect(page.locator('#box tr[data-test="row"]').first()).toHaveAttribute('tabindex', '0')
  await line(page).locator('[data-test="line-text"]').click()
  await expect(page.locator('#clicks')).toHaveText('0')
  await line(page).locator('[data-test="line-restore"]').focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('#restored')).toHaveText('2')
  await expect(page.locator('#clicks')).toHaveText('0')
  // A row beside it still opens.
  await page.locator('#box tr[data-test="row"]').first().click()
  await expect(page.locator('#clicks')).toHaveText('1')
})

test('in a card the full row spans the card', async ({ page }) => {
  await open(page, '?width=390')
  expect(await table(page).getAttribute('class')).toContain('data-table--cards')
  const cell = line(page).locator('td.data-table__full-cell')
  await expect(cell).toHaveCount(1)
  await expect(cell).toHaveAttribute('role', 'cell')
  const [c, card] = await Promise.all([cell.boundingBox(), line(page).boundingBox()])
  const pad = await line(page).evaluate((el) => parseFloat(getComputedStyle(el).paddingLeft) + parseFloat(getComputedStyle(el).paddingRight))
  expect(Math.abs(c.width - (card.width - pad))).toBeLessThanOrEqual(1)
  await expect(line(page).locator('[data-test="line-restore"]')).toBeVisible()
})
