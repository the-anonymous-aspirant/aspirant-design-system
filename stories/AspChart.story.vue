<script setup>
import { onBeforeUnmount, ref } from 'vue'
import AspChart from '../src/components/AspChart.vue'
import { normalizeValueDomain } from '../src/utils/normalize_value_domain.js'

const months = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

const lineData = {
  labels: months,
  datasets: [
    { label: 'Tasks done', data: [12, 19, 14, 22, 27, 9, 6] },
    { label: 'Messages', data: [30, 42, 38, 51, 60, 25, 18] },
  ],
}

// §3.120 Q3 and its 2026-11-14 amendment (system_3 #11100): a position line's
// frame is never narrower than ±10% of its level. A series that drifts 1.4% in
// a day (a database's size) is drawn as drift; one that moves by half its level
// (CPU over a day) keeps its range-padded frame.
const hours = Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}:00`)
const driftingData = {
  labels: hours,
  datasets: [{ label: 'DB size (GB)', data: hours.map((_, i) => Math.round((3.064 + (0.042 * i) / 23) * 1000) / 1000) }],
}
const movingData = {
  labels: hours,
  datasets: [{ label: 'CPU (%)', data: [22, 25, 31, 28, 35, 41, 47, 52, 58, 61, 57, 49, 44, 39, 46, 53, 60, 55, 48, 40, 33, 29, 26, 24] }],
}
// system_3 #12384: an axis title takes its tick labels' ink and face. A
// consumer's own title colour or font is kept.
const titledOptions = {
  scales: {
    x: { title: { display: true, text: 'day of the week' } },
    y: { title: { display: true, text: 'count' } },
  },
}
const consumerTitleOptions = {
  scales: {
    x: { title: { display: true, text: 'day of the week', color: '#c2185b' } },
    y: { title: { display: true, text: 'count', color: '#c2185b' } },
  },
}
const frameFor = (data) => ({ scales: { y: normalizeValueDomain(data, { encoding: 'position' }) } })

const barData = {
  labels: ['health', 'agents', 'comms', 'tasks', 'corpus'],
  datasets: [
    { label: 'p95 latency (ms)', data: [220, 480, 130, 310, 90] },
  ],
}

const multiBarData = {
  labels: months,
  datasets: [
    { label: 'engineer', data: [4, 6, 5, 8, 7, 2, 1] },
    { label: 'aspirant', data: [2, 3, 4, 3, 5, 1, 0] },
    { label: 'manager', data: [1, 1, 2, 2, 1, 0, 0] },
  ],
}

const pieData = {
  labels: ['done', 'in_progress', 'open', 'blocked', 'cancelled'],
  datasets: [{ data: [42, 12, 25, 6, 4] }],
}

// system_3 #14486: a chart that re-reads on a timer is a live reading. Each
// refresh changes only `data`, so AspChart updates the chart in place: the bars
// move to the new values in one frame, and after first paint no bar grows from
// zero. The caption states the same values as the bars at every moment.
const minutes = ['06:00', '06:01', '06:02', '06:03', '06:04', '06:05']
const liveValues = () => minutes.map(() => Math.round(20 + Math.random() * 80))
const liveData = ref({ labels: minutes, datasets: [{ label: 'Log lines per minute', data: liveValues() }] })
const liveTimer = setInterval(() => {
  liveData.value = { labels: minutes, datasets: [{ label: 'Log lines per minute', data: liveValues() }] }
}, 2000)
onBeforeUnmount(() => clearInterval(liveTimer))

const scatterData = {
  datasets: [
    {
      label: 'complexity vs. hours',
      data: [
        { x: 1, y: 0.5 },
        { x: 2, y: 1.2 },
        { x: 3, y: 2.1 },
        { x: 5, y: 4.4 },
        { x: 8, y: 9.0 },
      ],
    },
  ],
}
</script>

<template>
  <Story title="Components/AspChart" :layout="{ type: 'single', iframe: true }">
    <template #docs>
      <p><strong>Purpose:</strong> a design-system-themed wrapper around Chart.js v4. Series colors come from the color-blind-safe <code>--chart-series-1..10</code> tokens, axes from <code>--text-muted</code>, grid from <code>--border-subtle</code>, and the tooltip wears the dark card look.</p>
      <p><strong>When to use:</strong> dashboards, trend/latency panels, distribution breakdowns — anywhere a live chart beats a table.</p>
      <p><strong>When not to use:</strong> a tiny inline trend inside a table row (that wants a lightweight SVG sparkline, not a full Chart.js canvas).</p>
      <p><strong>Dark mode:</strong> the chart reads tokens off the live element, so wrapping it in <code>[data-theme="dark"]</code> (or flipping it on the root) re-themes without any prop.</p>
      <p><strong>Live data:</strong> a change to <code>data</code> alone updates the chart in place, with no animation, so a chart that refreshes on a timer never replays its entrance. A change to <code>type</code>, <code>options</code>, <code>height</code> or <code>plugins</code>, or a theme flip, rebuilds it.</p>
      <p><strong>chart.js</strong> is an optional peer dependency — install it in the consuming app.</p>
    </template>

    <Variant title="Line (2 series)">
      <div style="padding: 16px; background: var(--surface-page);">
        <AspChart type="line" :data="lineData" :height="320" aria-label="Weekly tasks done and messages" />
      </div>
    </Variant>

    <Variant title="Line, focused frame: a series that drifts (§3.120 Q3)">
      <div style="padding: 16px; background: var(--surface-page);">
        <AspChart type="line" :data="driftingData" :options="frameFor(driftingData)" :height="160" aria-label="Database size over 24 hours, drifting 1.4%" />
      </div>
    </Variant>

    <Variant title="Line, focused frame: a series that moves (§3.120 Q3)">
      <div style="padding: 16px; background: var(--surface-page);">
        <AspChart type="line" :data="movingData" :options="frameFor(movingData)" :height="160" aria-label="CPU over 24 hours, moving between 22 and 61 percent" />
      </div>
    </Variant>

    <Variant title="Bar (single series)">
      <div style="padding: 16px; background: var(--surface-page);">
        <AspChart type="bar" :data="barData" :height="320" aria-label="p95 latency by section" />
      </div>
    </Variant>

    <Variant title="Bar (grouped, 3 series)">
      <div style="padding: 16px; background: var(--surface-page);">
        <AspChart type="bar" :data="multiBarData" :height="320" aria-label="Daily activity by agent" />
      </div>
    </Variant>

    <Variant title="Bar, live: refreshes every 2 s, updated in place">
      <div style="padding: 16px; background: var(--surface-page); color: var(--text-body);">
        <p style="margin: 0 0 8px;">Latest: {{ liveData.datasets[0].data.join(', ') }}</p>
        <AspChart type="bar" :data="liveData" :height="260" aria-label="Log lines per minute, refreshed every 2 seconds" />
      </div>
    </Variant>

    <Variant title="Pie">
      <div style="padding: 16px; background: var(--surface-page);">
        <AspChart type="pie" :data="pieData" :height="320" aria-label="Task status breakdown" />
      </div>
    </Variant>

    <Variant title="Doughnut">
      <div style="padding: 16px; background: var(--surface-page);">
        <AspChart type="doughnut" :data="pieData" :height="320" aria-label="Task status breakdown" />
      </div>
    </Variant>

    <Variant title="Scatter">
      <div style="padding: 16px; background: var(--surface-page);">
        <AspChart type="scatter" :data="scatterData" :height="320" aria-label="Complexity versus hours" />
      </div>
    </Variant>

    <Variant title="Custom options (deep-merged)">
      <div style="padding: 16px; background: var(--surface-page);">
        <AspChart
          type="line"
          :data="lineData"
          :height="320"
          :options="{ plugins: { legend: { position: 'bottom' } }, scales: { y: { beginAtZero: true } } }"
          aria-label="Line chart with legend moved to the bottom"
        />
      </div>
    </Variant>

    <Variant title="Line with axis titles, light and dark">
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
        <div data-theme="light" style="padding: 16px; background: var(--surface-page); color: var(--text-body);">
          <AspChart type="line" :data="lineData" :options="titledOptions" :height="260" aria-label="Weekly tasks done and messages, with axis titles, light theme" />
        </div>
        <div data-theme="dark" style="padding: 16px; background: var(--surface-page); color: var(--text-body);">
          <AspChart type="line" :data="lineData" :options="titledOptions" :height="260" aria-label="Weekly tasks done and messages, with axis titles, dark theme" />
        </div>
      </div>
    </Variant>

    <Variant title="Axis titles: a consumer title colour is kept">
      <div style="padding: 16px; background: var(--surface-page);">
        <AspChart type="line" :data="lineData" :options="consumerTitleOptions" :height="260" aria-label="Weekly tasks done and messages, with axis titles in a consumer colour" />
      </div>
    </Variant>

    <Variant title="Light vs. dark comparison">
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
        <div data-theme="light" style="padding: 16px; background: var(--surface-page);">
          <p style="color: var(--text-muted); margin: 0 0 8px;">light</p>
          <AspChart type="line" :data="lineData" :height="260" aria-label="Weekly trend, light theme" />
        </div>
        <div data-theme="dark" style="padding: 16px; background: var(--surface-page);">
          <p style="color: var(--text-muted); margin: 0 0 8px;">dark</p>
          <AspChart type="line" :data="lineData" :height="260" aria-label="Weekly trend, dark theme" />
        </div>
      </div>
    </Variant>
  </Story>
</template>
