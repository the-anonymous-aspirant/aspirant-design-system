import { expect, test } from '@playwright/test'

// AspDataTable's own sort (system_3 #13370, design ack c84318): a row whose
// sorted column is empty (null, undefined, '' or []) sorts last ascending AND
// descending, the filled rows keep their order both ways, and two empty rows
// keep their incoming order both ways. The table is sorted by its header at
// 1100 and by the card list's "Sort by" select and its toggle at 390.
//
// One test per column and direction, so each kind of empty value can be seen
// to fail on its own before the fix: a null led a descending sort ("Issued"),
// an empty string led an ascending one ("Contact"), and "PayPal email", which
// holds one of each, was wrong both ways.

// Per column: the filled rows in ascending order, then the empty rows in the
// fixture's own order, which no direction changes.
const COLUMNS = {
  Issued: {
    filled: ['Nina Platzhalter', 'Ada Muster', 'Mara Esempio', 'Atelier Ost', 'Luca Beispiel', 'Studio Sued'],
    empty: ['Galerie Nord'],
  },
  Contact: {
    filled: ['Ada Muster', 'Luca Beispiel', 'Mara Esempio', 'Nina Platzhalter', 'Galerie Nord', 'Atelier Ost'],
    empty: ['Studio Sued'],
  },
  'PayPal email': {
    filled: ['Ada Muster', 'Atelier Ost', 'Luca Beispiel', 'Nina Platzhalter', 'Studio Sued'],
    empty: ['Galerie Nord', 'Mara Esempio'],
  },
  // No empty value; 1500 after 800 shows the sort is by number, not text.
  Total: {
    filled: ['Nina Platzhalter', 'Ada Muster', 'Mara Esempio', 'Atelier Ost', 'Galerie Nord', 'Studio Sued', 'Luca Beispiel'],
    empty: [],
  },
}

const order = (page) =>
  page.locator('#box .data-table__row').evaluateAll((rows) => rows.map((r) => r.getAttribute('data-name')))

const SIZES = [
  { width: 1100, how: 'its header' },
  { width: 390, how: 'the card "Sort by"' },
]

for (const { width, how } of SIZES) {
  const cards = width < 640
  test.describe(`at ${width}px, sorted by ${how}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: width + 32, height: 900 })
      await page.goto(`/tests/e2e/fixtures/data-table-sort.html?width=${width}`, { waitUntil: 'networkidle' })
      await expect(page.locator('#box .data-table__card-sort')).toHaveCount(cards ? 1 : 0)
    })

    const header = (page, label) => page.getByRole('button', { name: new RegExp(`^Sort by ${label}`) })
    // The first press or choice sorts ascending; the second press, or the
    // card toggle, descending.
    const ascending = async (page, label) => {
      if (cards) {
        await page.locator('#box .data-table__card-sort').getByRole('combobox', { name: 'Sort by' }).click()
        await page.getByRole('option', { name: label, exact: true }).click()
      } else {
        await header(page, label).click()
      }
    }
    const descending = async (page, label) => {
      await ascending(page, label)
      if (cards) await page.locator('#box .data-table__card-sort').getByRole('button', { name: /reverse/ }).click()
      else await header(page, label).click()
    }

    for (const [label, { filled, empty }] of Object.entries(COLUMNS)) {
      const what = empty.length ? `the ${empty.length === 1 ? 'row' : 'rows'} with no ${label} last` : 'by number'
      test(`${label} ascending: ${what}`, async ({ page }) => {
        await ascending(page, label)
        await expect.poll(() => order(page)).toEqual([...filled, ...empty])
      })
      test(`${label} descending: ${what}`, async ({ page }) => {
        await descending(page, label)
        await expect.poll(() => order(page)).toEqual([...[...filled].reverse(), ...empty])
      })
    }
  })
}
