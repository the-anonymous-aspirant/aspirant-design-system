<script setup>
import AspBarChart from '../src/components/AspBarChart.vue'
import AspCard from '../src/components/AspCard.vue'
import AspChart from '../src/components/AspChart.vue'
import { BASELINE_HEIGHT, HEIGHTS } from '../src/utils/bar_chart_options.js'

// Hourly latency, the shape the Performance page actually plots.
const hours = Array.from({ length: 30 }, (_, i) => `${(i - 29) * -1}h`).reverse()
const latency = [
  210, 190, 240, 260, 230, 205, 195, 220, 310, 280, 250, 235, 260, 300, 340,
  290, 270, 255, 245, 265, 285, 320, 360, 330, 300, 275, 260, 250, 240, 230,
]

const perfData = { labels: hours, datasets: [{ label: 'p95 latency', data: latency }] }

const cellData = {
  labels: hours.slice(-12),
  datasets: [{ label: 'errors', data: [0, 1, 0, 0, 2, 1, 0, 3, 1, 0, 0, 1] }],
}

const stateData = (data) => ({ labels: cellData.labels, datasets: [{ label: 'rate', data }] })

// A 24h window opening at UTC midnight, so the day boundary the §3.19
// repetition rule keys on is actually present in the demo rather than implied.
// UTC, not local: the axis's clock is UTC (#15034), so a window anchored at
// local midnight would open off a boundary in any other zone.
const midnight = () => {
  const d = new Date()
  d.setUTCHours(0, 0, 0, 0)
  return d.getTime()
}
const dayStamps = Array.from({ length: 25 }, (_, i) => midnight() + i * 3600_000)
const dayData = {
  // The category labels are what the TOOLTIP reads out; the axis reads the
  // timestamps. Keeping them distinct is the point of the separate prop.
  // ISO, so the tooltip reads the same UTC clock as the axis (§3.120 Q5).
  labels: dayStamps.map((t) => new Date(t).toISOString()),
  datasets: [{ label: 'p95 latency', data: dayStamps.map((_, i) => 200 + ((i * 37) % 180)) }],
}

// #3129 at-a-glance sparkline data — 24 hourly bars, zero hours INCLUDED so the
// empty-slot rendering (a gap at the baseline, never an omitted bar) is visible.
const sparkHours = Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}:00`)
const agentActions = [3, 5, 2, 0, 0, 1, 4, 6, 8, 7, 5, 9, 12, 10, 6, 4, 0, 2, 5, 7, 8, 6, 3, 4]
const sparkData = { labels: sparkHours, datasets: [{ label: 'agent actions', data: agentActions }] }

// The diverging flow card: created ABOVE the baseline, done rendered NEGATIVE
// below it, on a shared axis. The component paints the two series amber/blue and
// draws the single faint y=0 rule the hidden-axis sparkline needs.
const created = [2, 3, 1, 0, 0, 1, 2, 4, 5, 3, 2, 6, 7, 5, 3, 2, 0, 1, 3, 4, 5, 3, 1, 2]
const done = [1, 2, 0, 0, 1, 0, 1, 3, 4, 2, 1, 5, 6, 4, 2, 1, 0, 1, 2, 3, 4, 2, 1, 1]
const flowData = {
  labels: sparkHours,
  datasets: [
    { label: 'created', data: created },
    { label: 'done', data: done.map((v) => -v) },
  ],
}

// system_3 #14524: the paired flow as TASK FLOW draws it (both series positive,
// overlaid as lines), over a week of day slots. Hovering a slot shows the DOM
// tooltip: `x:`, then one line per series, whole, past the 48px canvas.
const weekDays = ['11 Dec', '12 Dec', '13 Dec', '14 Dec', '15 Dec', '16 Dec', '17 Dec']
const pairedWeek = {
  labels: weekDays,
  datasets: [
    { label: 'created', data: [4, 6, 3, 1, 5, 7, 2] },
    { label: 'done', data: [3, 5, 4, 3, 4, 6, 3] },
  ],
}
</script>

<template>
  <Story title="Components/AspBarChart" :layout="{ type: 'single', iframe: true }">
    <template #docs>
      <p><strong>Purpose:</strong> an opinionated <em>preset</em> over <code>AspChart(type: bar)</code> — not a second chart engine. Every bar graph on Performance and Health renders through this one component, so axes, tick density, bar geometry and hover behaviour cannot drift per page.</p>
      <p><strong>Axes are drawn, not implied.</strong> A 1px axis line runs along the baseline and the left edge; the plot grid is off. The y <em>unit</em> label sits at the axis and the x <em>range</em> label is centered under the baseline — both as real DOM text, replacing the muted <code>y: … / x: …</code> caption prose.</p>
      <p><strong>Operator feedback (P8)</strong> drove three of the defaults: charts are <em>shorter</em> ({{ HEIGHTS.regular }}px regular against AspChart's {{ BASELINE_HEIGHT }}px), the hover tooltip names <em>both</em> the x and the y value, and the x axis fits about 50% more labels than the default treatment — rotating them rather than dropping them, while Chart.js's collision avoidance still guarantees none overlap.</p>
      <p><strong>Contrast:</strong> tick text and axis lines are painted on a canvas, so they cannot inherit per surface. The component resolves the container's real background and <em>derives</em> an ink that clears AA against it — which is why it is legible on a dark <code>AspCard</code> in the light theme, the surface that breaks naive charts.</p>
      <p><strong>Time axes (§3.19)</strong> are opt-in via <code>xAxis="time"</code> plus a <code>timestamps</code> array. Ticks land on wall-clock <em>landmarks</em> — <code>04:00</code>, never <code>03:47</code> — at the finest interval the measured width affords, and they are never rotated: a time label abbreviates naturally, so it earns density from a coarser interval rather than from a tilt. The format follows the span (<code>14:00</code> under 6h, <code>Tue 14:00</code> to 72h, <code>14 Jul</code> beyond), and the day name appears only where the day changes. Categorical axes are unaffected and still rotate.</p>
      <p><strong>chart.js</strong> is an optional peer dependency — install it in the consuming app.</p>
    </template>

    <Variant title="Regular (Performance row)">
      <div style="padding: 16px; background: var(--surface-page);">
        <AspBarChart
          :data="perfData"
          unit="ms"
          range="last 30 hours"
          aria-label="p95 latency over the last 30 hours"
        />
      </div>
    </Variant>

    <Variant title="Time axis (conventions §3.19)">
      <div style="padding: 16px; background: var(--surface-page);">
        <!--
          Opt in with xAxis="time" and hand the axis the instants behind the
          bars. The interval is not a prop: it is chosen from the ladder
          (1m·5m·15m·30m·1h·3h·6h·12h·24h·7d) by measuring how many labels the
          rendered width can carry, so the same chart labels more densely on a
          wide card than in a narrow column without the caller retuning it.
        -->
        <AspBarChart
          :data="dayData"
          :timestamps="dayStamps"
          x-axis="time"
          unit="ms"
          range="last 24 hours"
          aria-label="p95 latency over the last 24 hours"
        />
      </div>
    </Variant>

    <Variant title="Time axis, narrow (the budget floor)">
      <div style="padding: 16px; background: var(--surface-page); max-width: 240px;">
        <!--
          Same data, same component, less room. The budget rule drops to the
          endpoints on its own; at narrower still it labels nothing and the
          range label carries the whole reading. Neither is a special case —
          both fall out of the width arithmetic.
        -->
        <AspBarChart
          :data="dayData"
          :timestamps="dayStamps"
          x-axis="time"
          unit="ms"
          range="last 24 hours"
          aria-label="p95 latency over the last 24 hours, narrow"
        />
      </div>
    </Variant>

    <Variant title="Compact (Health cell)">
      <div style="padding: 16px; background: var(--surface-page); max-width: 220px;">
        <AspBarChart
          variant="compact"
          :data="cellData"
          unit="err"
          range="last 12h"
          aria-label="Errors over the last 12 hours"
        />
      </div>
    </Variant>

    <Variant title="State variants (great / normal / unhealthy)">
      <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; padding: 16px; background: var(--surface-page);">
        <AspBarChart
          variant="compact"
          state="great"
          :data="stateData([1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0])"
          unit="%"
          range="great"
          aria-label="Great: error rate over the last 12 hours"
        />
        <AspBarChart
          variant="compact"
          state="normal"
          :data="stateData([2, 3, 2, 4, 3, 2, 3, 4, 2, 3, 3, 2])"
          unit="%"
          range="normal"
          aria-label="Normal: error rate over the last 12 hours"
        />
        <AspBarChart
          variant="compact"
          state="unhealthy"
          :data="stateData([7, 9, 8, 11, 9, 12, 10, 9, 13, 11, 10, 12])"
          unit="%"
          range="unhealthy"
          aria-label="Unhealthy: error rate over the last 12 hours"
        />
      </div>
    </Variant>

    <!--
      #3129 — the at-a-glance card trend glyph. All axis furniture is gone; the
      card's label + big number carry the meaning and the chart is a pure trend
      shape. Zero-count hours render as an empty slot, never an omitted bar, so
      the 24-wide x stays honest. The per-bar hover tooltip is retained.
    -->
    <Variant title="Sparkline (at-a-glance card, single series)">
      <div style="padding: 16px; background: var(--surface-page); max-width: 240px;">
        <AspCard>
          <p style="color: var(--text-muted); text-transform: uppercase; font-size: var(--text-xs); margin: 0;">agent actions (1h)</p>
          <p style="font-size: 28px; margin: 4px 0 8px;">147</p>
          <AspBarChart variant="sparkline" :data="sparkData" aria-label="Agent actions per hour, last 24 hours" />
        </AspCard>
      </div>
    </Variant>

    <Variant title="Sparkline min/max extreme marks (#4021)">
      <!-- Colour-differentiated points, value text dropped (operator ruling
           c20597): ▲ vermillion at the max slot, ▼ blue at the min slot — hue
           AND shape, so the channel survives monochrome and colourblind reads.
           Flat/short series draw nothing; a diverging pair marks each half,
           with the negated half's semantics swapped (most-done = max). -->
      <div style="padding: 16px; background: var(--surface-page); max-width: 240px; display: grid; gap: 12px;">
        <AspCard>
          <p style="color: var(--text-muted); text-transform: uppercase; font-size: var(--text-xs); margin: 0;">single series, marked</p>
          <AspBarChart variant="sparkline" :data="sparkData" mark-extremes aria-label="Agent actions per hour with min and max marked" />
        </AspCard>
        <AspCard>
          <p style="color: var(--text-muted); text-transform: uppercase; font-size: var(--text-xs); margin: 0;">diverging pair, marked</p>
          <AspBarChart variant="sparkline" :data="flowData" mark-extremes aria-label="Task flow with per-series min and max marked" />
        </AspCard>
      </div>
    </Variant>

    <Variant title="Sparkline diverging (task flow: created up / done down)">
      <div style="padding: 16px; background: var(--surface-page); max-width: 240px;">
        <AspCard>
          <p style="color: var(--text-muted); text-transform: uppercase; font-size: var(--text-xs); margin: 0;">task flow (1h)</p>
          <p style="margin: 4px 0 8px;">
            <span style="color: var(--chart-series-1);">5 created</span> ·
            <span style="color: var(--chart-series-2);">4 done</span>
          </p>
          <AspBarChart variant="sparkline" :data="flowData" aria-label="Tasks created versus done per hour, last 24 hours" />
        </AspCard>
      </div>
    </Variant>

    <Variant title="Sparkline with two series (hover a slot: the tooltip is whole)">
      <div
        style="
          padding: 16px;
          background: var(--surface-page);
          display: grid;
          grid-template-columns: repeat(3, 240px);
          gap: 16px;
        "
      >
        <AspCard v-for="n in 3" :key="n">
          <p
            style="
              color: var(--text-muted);
              text-transform: uppercase;
              font-size: var(--text-xs);
              margin: 0;
            "
          >
            task flow (7d)
          </p>
          <p style="margin: 4px 0 8px">
            <span style="color: var(--chart-series-1)">28 created</span> ·
            <span style="color: var(--chart-series-2)">28 done</span>
          </p>
          <AspBarChart
            variant="sparkline"
            :data="pairedWeek"
            paired-flow
            aria-label="Tasks created and done per day, last 7 days"
          />
        </AspCard>
      </div>
    </Variant>

    <Variant title="Sparkline light vs. dark (on a dark AspCard)">
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
        <div data-theme="light" style="padding: 16px; background: var(--surface-page);">
          <p style="color: var(--text-muted); margin: 0 0 8px;">light</p>
          <AspCard><AspBarChart variant="sparkline" :data="sparkData" aria-label="Sparkline, light theme" /></AspCard>
        </div>
        <div data-theme="dark" style="padding: 16px; background: var(--surface-page);">
          <p style="color: var(--text-muted); margin: 0 0 8px;">dark</p>
          <AspCard><AspBarChart variant="sparkline" :data="sparkData" aria-label="Sparkline, dark theme" /></AspCard>
        </div>
      </div>
    </Variant>

    <Variant title="Threshold rule (hover the dashed line)">
      <div style="padding: 16px; background: var(--surface-page);">
        <AspBarChart
          :data="perfData"
          unit="ms"
          range="last 30 hours"
          :threshold="300"
          threshold-label="SLO: 300 ms"
          aria-label="p95 latency against a 300ms threshold"
        />
      </div>
    </Variant>

    <!--
      The surface that breaks naive charts. AspCard is --surface-card, which is
      DARK even in the light theme, so a chart that hardcoded light-surface axis
      ink renders invisible chrome here while its own story page looks fine.
    -->
    <Variant title="On a dark AspCard (the polarity-inversion surface)">
      <div style="padding: 16px; background: var(--surface-page);">
        <AspCard>
          <AspBarChart
            :data="perfData"
            unit="ms"
            range="last 30 hours"
            aria-label="p95 latency on a card surface"
          />
        </AspCard>
      </div>
    </Variant>

    <Variant title="Light vs. dark">
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
        <div data-theme="light" style="padding: 16px; background: var(--surface-page);">
          <p style="color: var(--text-muted); margin: 0 0 8px;">light</p>
          <AspBarChart :data="perfData" unit="ms" range="last 30 hours" aria-label="Latency, light theme" />
        </div>
        <div data-theme="dark" style="padding: 16px; background: var(--surface-page);">
          <p style="color: var(--text-muted); margin: 0 0 8px;">dark</p>
          <AspBarChart :data="perfData" unit="ms" range="last 30 hours" aria-label="Latency, dark theme" />
        </div>
      </div>
    </Variant>

    <!--
      The P8 comparison, side by side. This is the "demonstrably met against the
      live charts" acceptance criterion rendered rather than argued: same data,
      plain AspChart on the left at its 320px default, the preset on the right.
    -->
    <Variant title="P8: before (plain AspChart) vs. after (AspBarChart)">
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; padding: 16px; background: var(--surface-page);">
        <div>
          <p style="color: var(--text-muted); margin: 0 0 8px;">
            before — AspChart(type: bar), {{ BASELINE_HEIGHT }}px, sparser x labels, value-only hover
          </p>
          <AspChart type="bar" :data="perfData" :height="BASELINE_HEIGHT" aria-label="Latency, plain chart" />
          <p style="color: var(--text-muted); margin: 8px 0 0; font-size: var(--text-xs);">y: ms — x: last 30 hours</p>
        </div>
        <div>
          <p style="color: var(--text-muted); margin: 0 0 8px;">
            after — AspBarChart, {{ HEIGHTS.regular }}px, ~50% more x labels, x+y hover, drawn axes
          </p>
          <AspBarChart :data="perfData" unit="ms" range="last 30 hours" aria-label="Latency, bar preset" />
        </div>
      </div>
    </Variant>
  </Story>
</template>
