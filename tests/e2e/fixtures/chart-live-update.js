// system_3 #14486: "what is the value now?" A chart that re-reads on a timer
// (Logs per minute, every 10 s) must show the new values in the same frame as
// the caption that states them. A change to `data` alone updates the existing
// Chart.js instance with no animation; anything else rebuilds it.
//
//   #live     a bar chart with the default (animated) first paint, whose data
//             and options the spec changes through window.__setData/__setOptions
//   #noanim   the same chart with the consumer's `animation: false`
//
// The spec reads the Chart.js instance (`Chart.getChart`), how many frames were
// drawn while an animation ran, and each bar's drawn y against the pixel its
// value maps to.
import { createApp, h, nextTick, ref } from 'vue'
import Chart from 'chart.js/auto'
import { animator } from 'chart.js'

import '../../../build/tokens.css'
import AspChart from '../../../src/components/AspChart.vue'

// A probe registered before any chart is built: it records, per slot, every
// frame Chart.js draws while an animation is running. Reading the animator only
// at one instant races the one-second entrance on a loaded host; a recorded
// frame cannot be missed.
const animatedFrames = {}
Chart.register({
  id: 'liveUpdateProbe',
  afterDraw(chart) {
    if (!animator.running(chart)) return
    const id = chart.canvas.closest('.slot')?.id
    if (id) animatedFrames[id] = (animatedFrames[id] || 0) + 1
  },
})
window.__animatedFrames = (id) => animatedFrames[id] || 0
window.__resetFrames = (id) => {
  animatedFrames[id] = 0
  return true
}

const labels = ['00:00', '00:01', '00:02', '00:03', '00:04']
const series = (values) => ({ labels, datasets: [{ label: 'Lines', data: values }] })

const data = ref(series([4, 6, 5, 8, 7]))
const options = ref({ plugins: { legend: { display: false } } })

const slot = (id, chart) =>
  h('div', { id, class: 'slot' }, [h(AspChart, { type: 'bar', height: 220, ...chart })])

createApp({
  render: () =>
    h('div', [
      slot('live', { data: data.value, options: options.value }),
      slot('noanim', {
        data: series([4, 6, 5, 8, 7]),
        options: { animation: false, plugins: { legend: { display: false } } },
      }),
    ]),
}).mount('#app')

const chartOf = (id) => Chart.getChart(document.querySelector(`#${id} canvas`))
const frame = () => new Promise((r) => requestAnimationFrame(() => r()))

const kept = {}
window.__keep = (id) => {
  kept[id] = chartOf(id)
  return !!kept[id]
}
window.__same = (id) => !!kept[id] && chartOf(id) === kept[id]
window.__running = (id) => animator.running(chartOf(id))
// Each bar's drawn y, and the pixel its current value maps to. Equal pairs mean
// the bars stand at their values: nothing is growing toward them.
window.__bars = (id) => {
  const c = chartOf(id)
  const values = c.data.datasets[0].data
  return c.getDatasetMeta(0).data.map((el, i) => ({
    drawn: el.y,
    target: c.scales.y.getPixelForValue(values[i]),
  }))
}
window.__fill = (id) => chartOf(id).data.datasets[0].backgroundColor
window.__setData = async (values) => {
  data.value = series(values)
  await nextTick()
  await frame()
}
window.__setOptions = async (o) => {
  options.value = o
  await nextTick()
  await frame()
}
