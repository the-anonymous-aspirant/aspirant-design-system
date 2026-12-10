// system_3 #12384: an axis title takes the ink and the face of its tick labels.
// AspChart themes each cartesian scale's ticks (§3.78); a title a consumer turns
// on used to fall back to Chart.js's #666666 and default sans face, 3.03 to 1 on
// the dark page.
//
// Each slot mounts one AspChart with both axis titles on. The spec reads the
// scales' resolved options (`window.__scales(id)`) and the slot's painted
// background (`window.__bg(id)`).
//
//   #line-page       a line chart on the page surface
//   #bar-card        a bar chart on --surface-card (dark in both themes)
//   #consumer-colour the consumer set title.color: theirs is kept
//   #consumer-size   the consumer set title.font.size: kept, the family is ours
import { createApp, h } from 'vue'
import Chart from 'chart.js/auto'
import { toFont } from 'chart.js/helpers'

import '../../../build/tokens.css'
import AspChart from '../../../src/components/AspChart.vue'

const data = {
  labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
  datasets: [{ label: 'Created', data: [4, 6, 5, 8, 7] }],
}
const titled = (x = {}, y = {}) => ({
  plugins: { legend: { display: false } },
  scales: {
    x: { title: { display: true, text: 'day', ...x } },
    y: { title: { display: true, text: 'tasks created', ...y } },
  },
})

const slot = (id, style, chart) =>
  h('div', { id, class: 'slot', style }, [h(AspChart, { height: 220, data, ...chart })])
// A card paints its own ink (AspCard: --text-on-dark), which the axis ink resolves from.
const card = 'background: var(--surface-card); color: var(--text-on-dark)'
const page = 'background: var(--surface-page)'

createApp({
  render: () =>
    h('div', [
      slot('line-page', page, { type: 'line', options: titled() }),
      slot('bar-card', card, { type: 'bar', options: titled() }),
      slot('consumer-colour', page, {
        type: 'line',
        options: titled({ color: 'rgb(1, 2, 3)' }, { color: 'rgb(1, 2, 3)' }),
      }),
      slot('consumer-size', page, {
        type: 'line',
        options: titled({ font: { size: 17 } }, { font: { size: 17 } }),
      }),
    ]),
}).mount('#app')

// The face and size as Chart.js draws them: `toFont` is what its scale calls on
// `title.font` and `ticks.font`, falling back to Chart.defaults.font.
const pick = (o) => {
  const f = toFont(o.font)
  return { color: o.color, family: f.family, size: f.size, display: o.display, text: o.text }
}
window.__scales = (id) => {
  const chart = Chart.getChart(document.querySelector(`#${id} canvas`))
  if (!chart) return null
  const out = {}
  for (const axis of ['x', 'y']) {
    const o = chart.scales[axis].options
    out[axis] = { title: pick(o.title), ticks: pick(o.ticks) }
  }
  return out
}
window.__bg = (id) => getComputedStyle(document.getElementById(id)).backgroundColor
