// system_3 #14524: the sparkline draws its tooltip as a DOM node through
// Chart.js's `external` hook, not on its 48px canvas (probe c93189 on #14504).
//
// Each card is the link it is on the console (the whole card opens its detail
// page), so a spec can check a click still navigates through the tooltip.
//   #paired   two series as lines (TASK FLOW's shape), 7 day slots
//   #single   one series as bars (AGENT TURNS' shape)
//   #stock    one series as a position line (buildLineOptions' path)
//   #edge     two series, flush with the viewport's right edge
//   #regular, #compact  the other variants: they keep the canvas tooltip
// `#unmount` removes #paired's chart.
// `window.__rebuild()` hands #paired a fresh `options` object with the same
// content, as a consumer that builds options inline does on every render
// (#14540). AspChart destroys the chart and builds a new one.
// `window.__poll()` hands #paired a fresh `data` object with the same values,
// as a console card's re-poll does (#14557). The variant's options are built
// from its data, so they change too, and AspChart rebuilds the chart.
import Chart from 'chart.js/auto'
import { createApp, h, ref } from 'vue'

import '../../../build/tokens.css'
import AspBarChart from '../../../src/components/AspBarChart.vue'
import AspCard from '../../../src/components/AspCard.vue'

const DAYS = ['11 Dec', '12 Dec', '13 Dec', '14 Dec', '15 Dec', '16 Dec', '17 Dec']
const PAIRED = {
  labels: DAYS,
  datasets: [
    { label: 'created', data: [4, 6, 3, 1, 5, 7, 2] },
    { label: 'done', data: [3, 5, 4, 3, 4, 6, 3] },
  ],
}
const SINGLE = {
  labels: DAYS,
  datasets: [{ label: 'agent turns', data: [12, 18, 9, 14, 21, 16, 11] }],
}
const STOCK = { labels: DAYS, datasets: [{ label: 'backlog', data: [40, 41, 43, 44, 42, 45, 44] }] }

const card = (id, chartProps, show = ref(true)) =>
  h('a', { class: 'card-link', id, href: `#open-${id}` }, [
    h(AspCard, null, () => [
      h('div', { class: 'card-title' }, id),
      show.value ? h(AspBarChart, { ariaLabel: `${id} chart`, ...chartProps }) : null,
    ]),
  ])

createApp({
  setup() {
    const pairedShown = ref(true)
    const pairedOptions = ref({})
    const pairedData = ref(PAIRED)
    window.__rebuild = () => {
      pairedOptions.value = {}
    }
    window.__poll = () => {
      pairedData.value = {
        labels: [...PAIRED.labels],
        datasets: PAIRED.datasets.map((ds) => ({ ...ds, data: [...ds.data] })),
      }
    }
    return () =>
      h('div', [
        h(
          'button',
          { id: 'unmount', type: 'button', onClick: () => (pairedShown.value = false) },
          'unmount'
        ),
        h('div', { class: 'grid' }, [
          card(
            'paired',
            {
              variant: 'sparkline',
              data: pairedData.value,
              pairedFlow: true,
              options: pairedOptions.value,
            },
            pairedShown
          ),
          card('single', { variant: 'sparkline', data: SINGLE }),
          card('stock', { variant: 'sparkline', data: STOCK, encoding: 'position' }),
          card('regular', { variant: 'regular', data: SINGLE }),
          card('compact', { variant: 'compact', data: SINGLE }),
        ]),
        h('div', { class: 'edge' }, [
          card('edge', { variant: 'sparkline', data: PAIRED, pairedFlow: true }),
        ]),
        h('div', { class: 'spacer' }),
      ])
  },
}).mount('#app')

// The live Chart.js instance's id: it changes when the chart is rebuilt.
window.__chartId = (id) => {
  const canvas = document.querySelector(`#${id} canvas`)
  const chart = canvas && Chart.getChart(canvas)
  return chart ? chart.id : null
}

// What Chart.js RESOLVED for a card's tooltip, read off the live instance: the
// guard that `regular` and `compact` keep the canvas tooltip reads the render,
// not the preset.
window.__chartTooltip = (id) => {
  const canvas = document.querySelector(`#${id} canvas`)
  const chart = canvas && Chart.getChart(canvas)
  if (!chart) return null
  const t = chart.options.plugins.tooltip
  return { enabled: t.enabled !== false, external: typeof t.external === 'function' }
}

// Where Chart.js's own tooltip model sits against the canvas, for the
// evidence's before side: a canvas tooltip taller than its canvas is clipped.
window.__canvasTooltipBox = (id) => {
  const canvas = document.querySelector(`#${id} canvas`)
  const chart = canvas && Chart.getChart(canvas)
  if (!chart || !chart.tooltip) return null
  const t = chart.tooltip
  return {
    opacity: t.opacity,
    top: Math.round(t.y),
    bottom: Math.round(t.y + t.height),
    canvasHeight: Math.round(canvas.getBoundingClientRect().height),
    lines: [...(t.title || []), ...(t.body || []).flatMap((b) => b.lines)],
  }
}
