import { expect, test } from '@playwright/test'

import {
  DAY,
  HOUR,
  MINUTE,
  formatMagnitude,
  formatTimeSince,
  tickInterval,
  toMillis,
} from '../../src/utils/time_since.js'

// The acceptance criterion is "format rule matches to the second boundary", so
// the boundaries are asserted directly rather than sampled through a rendered
// string. Every one of these is a value where an off-by-one would be invisible
// in a screenshot and wrong in a log table.

test.describe('the format rule', () => {
  const CASES = [
    [0, '0s'],
    [1, '1s'],
    // The three unit boundaries, each checked on both sides.
    [MINUTE - 1, '59s'],
    [MINUTE, '1m'],
    [MINUTE + 1, '1m'],
    [HOUR - 1, '59m'],
    [HOUR, '1h'],
    [HOUR + 1, '1h'],
    [DAY - 1, '23h'],
    [DAY, '1d'],
    [DAY + 1, '1d'],
    [9 * DAY, '9d'],
    [365 * DAY, '365d'],
  ]

  for (const [seconds, expected] of CASES) {
    test(`${seconds}s renders "${expected}"`, () => {
      expect(formatMagnitude(seconds)).toBe(expected)
    })
  }

  test('floors before comparing, so 59.7s is never "60s"', () => {
    // Comparing the float and flooring afterwards prints a value the rule says
    // is unreachable.
    expect(formatMagnitude(59.7)).toBe('59s')
    expect(formatMagnitude(3599.9)).toBe('59m')
    expect(formatMagnitude(86399.9)).toBe('23h')
  })

  test('never emits a compound reading', () => {
    // "1h 22m" is the thing the rule exists to prevent (§2.7 terminal
    // aesthetic) — it breaks the column scan in a dense table.
    for (let s = 0; s < 3 * DAY; s += 137) {
      expect(formatMagnitude(s)).toMatch(/^\d+[smhd]$/)
    }
  })

  test('negative input floors to zero rather than printing "-3s"', () => {
    expect(formatMagnitude(-5)).toBe('0s')
  })
})

test.describe('variants', () => {
  const NOW = Date.parse('2026-07-19T12:00:00.000Z')
  const at = (offsetSeconds) => NOW + offsetSeconds * 1000

  test('elapsed reads "X ago"', () => {
    expect(formatTimeSince({ variant: 'elapsed', millis: at(-120), now: NOW }).text).toBe('2m ago')
  })

  test('duration reads bare, with no "ago"', () => {
    expect(formatTimeSince({ variant: 'duration', millis: at(-22 * MINUTE), now: NOW }).text).toBe(
      '22m'
    )
  })

  test('duration accepts a pre-computed magnitude', () => {
    expect(formatTimeSince({ variant: 'duration', seconds: 22 * MINUTE, now: NOW }).text).toBe('22m')
  })

  test('countdown reads "next X"', () => {
    expect(formatTimeSince({ variant: 'countdown', millis: at(180), now: NOW }).text).toBe('next 3m')
  })

  test('a countdown past its instant reads "due", not negative time', () => {
    // "next -3m" in a cron table is worse than useless.
    expect(formatTimeSince({ variant: 'countdown', millis: at(-180), now: NOW }).text).toBe('due')
    expect(formatTimeSince({ variant: 'countdown', millis: NOW, now: NOW }).text).toBe('due')
  })

  test('a future instant under elapsed reads "just now", never "in 5m" (#15073)', () => {
    expect(formatTimeSince({ variant: 'elapsed', millis: at(300), now: NOW }).text).toBe('just now')
  })

  // An age is never in the future and never "0s" (system_3 #15073, design
  // ruling c98491 on #15072): under a second old, or later than now by any
  // amount, it reads "just now", with no "ago".
  for (const ageSeconds of [0, 0.4, 0.999, -0.4, -5, -300]) {
    test(`elapsed at an age of ${ageSeconds}s reads "just now"`, () => {
      const r = formatTimeSince({ variant: 'elapsed', millis: at(-ageSeconds), now: NOW })
      expect(r.text).toBe('just now')
      // The true instant stays in the tooltip, and the live tick stays at 1s.
      expect(r.iso).toBe(new Date(at(-ageSeconds)).toISOString())
      expect(r.seconds).toBe(0)
      expect(tickInterval(r.seconds)).toBe(1000)
    })
  }

  test('from one second on, elapsed reads "Xs ago" as before', () => {
    expect(formatTimeSince({ variant: 'elapsed', millis: at(-1), now: NOW }).text).toBe('1s ago')
    expect(formatTimeSince({ variant: 'elapsed', millis: at(-59), now: NOW }).text).toBe('59s ago')
    expect(formatTimeSince({ variant: 'elapsed', millis: at(-60), now: NOW }).text).toBe('1m ago')
  })

  test('every reading carries the full ISO instant', () => {
    const r = formatTimeSince({ variant: 'elapsed', millis: at(-60), now: NOW })
    expect(r.iso).toBe('2026-07-19T11:59:00.000Z')
  })

  test('unparseable or absent input yields null, not a bogus reading', () => {
    expect(toMillis('not a date')).toBeNull()
    expect(toMillis(null)).toBeNull()
    expect(toMillis(new Date('nope'))).toBeNull()
    expect(formatTimeSince({ variant: 'elapsed', millis: null, now: NOW })).toBeNull()
  })
})

test.describe('live re-tick cadence', () => {
  test('scales with magnitude instead of running at 1Hz forever', () => {
    // A table of 200 nine-day-old timestamps must not wake the main thread 200
    // times a second to redraw text that changes daily.
    expect(tickInterval(5)).toBe(1000)
    expect(tickInterval(MINUTE)).toBe(60 * 1000)
    expect(tickInterval(9 * DAY)).toBe(60 * 60 * 1000)
  })
})

test.describe('the component renders it', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/tests/e2e/fixtures/time-since.html', { waitUntil: 'networkidle' })
  })

  test('renders a <time> with a machine-readable datetime, not just a tooltip', async ({ page }) => {
    const el = page.locator('#elapsed time')
    expect(await el.evaluate((e) => e.tagName)).toBe('TIME')
    await expect(el).toHaveAttribute('datetime', '2026-07-19T11:58:00.000Z')
    await expect(el).toHaveText('2m ago')
  })

  test('the absolute instant shows in AspTooltip on hover, not a native title (#9138)', async ({
    page,
  }) => {
    const el = page.locator('#elapsed time')
    expect(await el.getAttribute('title')).toBeNull()
    await el.hover()
    await expect(page.getByRole('tooltip')).toHaveText('2026-07-19T11:58:00.000Z')
  })

  test('each variant renders its own grammar', async ({ page }) => {
    await expect(page.locator('#duration time')).toHaveText('22m')
    await expect(page.locator('#countdown time')).toHaveText('next 3m')
  })

  test('a missing instant renders an em dash, keeping the column shape', async ({ page }) => {
    const empty = page.locator('#empty .time-since--empty')
    await expect(empty).toHaveText('—')
    await expect(empty).toHaveAttribute('aria-label', 'no timestamp')
  })
})

// A live reading whose stamp is set after mount (system_3 #15073): a console
// page sets AspFreshness's `lastSuccessfulAt` when its first load lands, after
// mount, and the header read "Updated in 4s". The fixture mounts on demand
// under a paused fake clock, so the live ticks fall at fixed points: every
// 1000ms from mount, even while the stamp is null. The stamp is set 5.5s after
// mount, half a tick after the last tick, as a real fetch lands between ticks.
// The unfixed component read it against the last tick's clock, 0.5s behind,
// and printed "in 0s".
test.describe('a stamp set after mount (#15073)', () => {
  const T0 = Date.parse('2026-07-19T12:00:00.000Z')

  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: T0 })
    await page.goto('/tests/e2e/fixtures/time-since-live.html', { waitUntil: 'networkidle' })
    await page.clock.pauseAt(T0 + 60_000)
    await page.evaluate(() => window.__mount())
  })

  test('reads "just now" at once, never "in …", then "2s ago" two seconds on', async ({ page }) => {
    const live = page.locator('#live')
    await expect(live.locator('.time-since--empty')).toHaveText('—')
    await page.clock.runFor(5_500)
    await page.evaluate(() => window.__setStamp())
    // The clock is paused, so no tick can correct the reading while this waits.
    await expect(live.locator('time')).toHaveText('just now')
    await page.clock.runFor(2_000)
    await expect(live.locator('time')).toHaveText('2s ago')
    const seen = await page.evaluate(() => window.__texts.live)
    expect(seen, `every text the reading showed: ${JSON.stringify(seen)}`).toEqual([
      '—',
      'just now',
      '1s ago',
      '2s ago',
    ])
    // The tooltip still carries the true instant.
    await expect(live.locator('time')).toHaveAttribute('datetime', new Date(T0 + 65_500).toISOString())
  })

  // The clock's own catch-up, which the formatter cannot mask: a 2h-old stamp
  // ticks hourly, so 30 minutes after mount `clock` still holds the mount
  // instant. A new stamp, 10s old, must read against now. Read against the
  // stale clock it is 30 minutes in the future.
  test('a changed stamp reads against now, not the last slow tick', async ({ page }) => {
    // beforeEach mounted with no stamp; this case needs an old one from the start.
    await page.evaluate(() => window.__setStamp(2 * 3600 * 1000))
    const live = page.locator('#live')
    await expect(live.locator('time')).toHaveText('2h ago')
    await page.clock.runFor(30 * 60 * 1000)
    await page.evaluate(() => window.__setStamp(10 * 1000))
    await expect(live.locator('time')).toHaveText('10s ago')
  })
})
