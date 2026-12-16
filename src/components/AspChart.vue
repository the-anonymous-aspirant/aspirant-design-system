<script setup>
import { ref, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import { AA, deriveInk, luminance, parseColor, toRgbString } from '../utils/color_contrast.js'

// chart.js is an OPTIONAL peer (package.json). Importing it at module scope
// would make it mandatory for every consumer of the barrel — a static
// `import Chart from 'chart.js/auto'` inside a package that declares the peer
// optional is exactly the edge that breaks a consumer who did not install it
// ("chart.js is not exported by __vite-optional-peer-dep:chart.js"; system_3
// #2636). So it is loaded at RUNTIME instead: a bundler resolves a dynamic
// `import()` of an absent optional peer to a stub that rejects at load time, so
// the consumer BUILDS without chart.js and only pays for it when a chart is
// actually rendered.
//
// The loader promise is cached at module scope so a page with many charts
// imports the library once.
let chartCtorPromise = null
const loadChartCtor = () => {
  if (!chartCtorPromise) {
    chartCtorPromise = import('chart.js/auto').then((m) => m.default)
  }
  return chartCtorPromise
}

const props = defineProps({
  /** Chart.js chart type. */
  type: {
    type: String,
    default: 'line',
    validator: (v) => ['line', 'bar', 'pie', 'doughnut', 'scatter'].includes(v),
  },
  /** Chart.js data object: `{ labels, datasets }`. */
  data: {
    type: Object,
    required: true,
  },
  /** Chart.js options, deep-merged OVER the design-system defaults. */
  options: {
    type: Object,
    default: () => ({}),
  },
  /**
   * Per-instance Chart.js plugins. Passed to the chart config rather than
   * registered globally, so one consumer's inline plugin cannot leak into every
   * other chart in the host app. Added for AspBarChart's threshold rule, which
   * needs ~15 lines of canvas drawing and should not cost consumers a second
   * charting dependency.
   */
  plugins: {
    type: Array,
    default: () => [],
  },
  /** Canvas wrapper height — number (px) or any CSS length. */
  height: {
    type: [String, Number],
    default: 320,
  },
  /**
   * Accessible name for the chart. Rendered as the canvas `aria-label`
   * (the canvas is `role="img"`). A chart with no text alternative is
   * invisible to assistive tech, so this is strongly recommended.
   */
  ariaLabel: {
    type: String,
    default: '',
  },
})

const canvas = ref(null)
let chart = null
let themeObserver = null
// Renders are async now (the chart engine loads on first draw). `renderSeq`
// lets a later render supersede an earlier one whose `await` is still pending,
// so a burst of prop changes cannot leave two chart instances on one canvas.
let renderSeq = 0
// Set when chart.js could not be loaded at runtime (an optional peer the
// consumer did not install). Swaps the canvas for a readable text fallback
// instead of throwing.
const loadFailed = ref(false)
// True once a chart has been drawn at least once. Exposed on the wrapper as
// `data-rendered` so a consumer (or the e2e suite) can wait for the async
// engine load + first paint before measuring the canvas, the way `data-ready`
// works on AspContent.
const drawn = ref(false)

const heightStyle = () =>
  typeof props.height === 'number' ? `${props.height}px` : props.height

// --- token access -----------------------------------------------------------
// Read design tokens off the live element so the values already reflect the
// nearest `[data-theme]` ancestor — no prop toggling needed for dark mode.
const cssVar = (name, fallback = '') => {
  if (!canvas.value) return fallback
  const v = getComputedStyle(canvas.value).getPropertyValue(name).trim()
  return v || fallback
}

// Which series set to draw. Unlike the axis/grid ink (which is currentColor-
// derived, §3.78), series colors carry identity and can't be derived from the
// ink — so per the #4187 ruling the palette is surface-resolved: a light-surface
// set (darkened, clears 3:1 on --surface-page light) and a dark-surface set
// (--chart-series-*-on-dark, lightened, clears 3:1 on the tightest dark surface
// #424242). Selection is by the RESOLVED background's luminance, not the page
// theme — a dark card in light theme (§1.2) takes the dark set. Walk to the
// first opaque background the canvas composites against (§3.18 ink-follows-
// setter); if none resolves, fail safe to the dark set — the signature
// --surface-card that the operator-facing KPI sparklines sit on.
//
// surfaceBackground() is that walk, returning the colour itself (`[r, g, b, a]`)
// or null when nothing resolves; the legend ink (§3.131) needs the colour, not
// only which side of the threshold it falls on.
const surfaceBackground = () => {
  let node = canvas.value
  while (node) {
    const c = parseColor(getComputedStyle(node).backgroundColor)
    if (c && c[3] > 0) return c
    node = node.parentElement
  }
  return null
}

const surfaceIsDark = () => {
  const bg = surfaceBackground()
  return bg ? luminance(bg) < 0.4 : true
}

// The fail-safe surface when no opaque background resolves: the same dark card
// surfaceIsDark() falls back to.
const FALLBACK_SURFACE = [66, 66, 66, 1] // #424242

const palette = () => {
  const suffix = surfaceIsDark() ? '-on-dark' : '-on-light'
  const out = []
  for (let i = 1; i <= 10; i += 1) {
    const c = cssVar(`--chart-series-${i}${suffix}`)
    if (c) out.push(c)
  }
  // Guard against a missing token build so the chart still renders.
  return out.length ? out : ['#ffb300', '#0072b2', '#009e73', '#d55e00']
}

// Expand a hex color to an rgba() string at the given alpha (for area fills).
const withAlpha = (hex, alpha) => {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex.trim())
  if (!m) return hex
  const [r, g, b] = [m[1], m[2], m[3]].map((h) => parseInt(h, 16))
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

// Axis/legend ink AND grid ink, resolved for canvas consumption (§3.78). A
// currentColor-relative token (`--text-muted` = `color-mix(in srgb,
// currentColor 88%, transparent)`, §3.65; `--border-subtle` for the grid) is a
// cascade-only expression: read raw off a custom property and handed to
// Chart.js as a canvas fillStyle, its `currentColor` resolves to opaque black
// regardless of theme ("black on black", #4173), and a flat `--border-subtle`
// cannot clear the 3:1 floor on both a light page and a dark card at once (the
// two sanctioned worst cases are disjoint — design_agent ruling on #4175). So
// we resolve the element's actual inherited `color` — always cascade-resolved
// to rgb()/rgba(), unlike a custom property's raw serialization — and apply an
// alpha toward transparent. Surface-aware by construction: the ink is dark on a
// light page and white on a dark card, so it stays legible on every surface.
//
//   MUTED_ALPHA 0.88 — the §3.65 muted figure; axis/legend text clears WCAG-AA
//     text (4.5:1) on all four sanctioned surfaces (5.86–11.39:1 measured).
//   GRID_ALPHA 0.65  — faintest that clears the WCAG-AA non-text floor (3:1)
//     for grid lines on all four surfaces; binds on the light page at 3.34:1.
const MUTED_ALPHA = 0.88
const GRID_ALPHA = 0.65
const resolvedInk = (alpha) => {
  const fallback = `rgba(108, 117, 125, ${alpha})` // resolved-ink of #6c757d
  if (!canvas.value) return fallback
  const ink = getComputedStyle(canvas.value).color.trim()
  // getComputedStyle().color is normalized to rgb(r, g, b) or rgba(r, g, b, a)
  // (comma or space separated depending on the engine).
  const m = /^rgba?\(([^)]+)\)$/i.exec(ink)
  if (!m) return ink || fallback
  const parts = m[1].split(/[\s,/]+/).filter(Boolean)
  if (parts.length < 3) return ink
  const [r, g, b] = parts
  const a = parts[3] != null ? parseFloat(parts[3]) : 1
  return `rgba(${r}, ${g}, ${b}, ${alpha * a})`
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

// --- option / data theming --------------------------------------------------
const isCircular = () => props.type === 'pie' || props.type === 'doughnut'

// Assign palette colors to any dataset that hasn't set its own, so consumers
// get on-brand, color-blind-safe series without wiring colors themselves.
const themedData = () => {
  const colors = palette()
  const cloned = {
    ...props.data,
    datasets: (props.data.datasets || []).map((ds, i) => {
      const next = { ...ds }
      if (isCircular()) {
        // Circular charts color by slice (data index), not by dataset.
        if (next.backgroundColor == null) {
          next.backgroundColor = (props.data.labels || next.data || []).map(
            (_, j) => colors[j % colors.length]
          )
        }
        if (next.borderColor == null) next.borderColor = cssVar('--surface-card')
        if (next.borderWidth == null) next.borderWidth = 2
      } else {
        const c = colors[i % colors.length]
        if (next.borderColor == null) next.borderColor = c
        if (next.backgroundColor == null) {
          next.backgroundColor = props.type === 'bar' ? c : withAlpha(c, 0.15)
        }
        if (props.type === 'line' || props.type === 'scatter') {
          if (next.pointBackgroundColor == null) next.pointBackgroundColor = c
          if (next.tension == null && props.type === 'line') next.tension = 0.3
        }
      }
      return next
    }),
  }
  return cloned
}

// §3.131 (system_3 #9939/#9941): "which line is which?" On a legend whose items
// carry two or more distinct colours, each label wears its own series' hue, so
// the word that names a line reads as that line. The hue is DERIVED to the
// 4.5:1 text floor against the surface the canvas actually paints on (§3.18
// derive-and-adjust), never painted raw: a mark colour only owes 3:1. On the
// light page that turns warning orange brownish; the swatch beside the word
// keeps the bright hue, and §3.131 accepts the cost rather than drop the floor.
//
// It wraps Chart.js's own generator (the pie/doughnut override where the chart
// type has one), so the items and swatches are exactly what Chart.js would draw
// and only `fontColor` is added. The neutral `labels.color` ink stays in force
// when there is no colour to match: one item, every item one colour, or an
// item whose colour does not parse (a raw `var(--x)` string, a per-bar array).
const seriesLegendLabels = (ChartCtor) => {
  const base =
    ChartCtor?.overrides?.[props.type]?.plugins?.legend?.labels?.generateLabels ||
    ChartCtor?.defaults?.plugins?.legend?.labels?.generateLabels
  if (typeof base !== 'function') return undefined
  return (chart) => {
    const items = base(chart)
    const colours = items.map((it) => (typeof it.strokeStyle === 'string' ? parseColor(it.strokeStyle) : null))
    const distinct = new Set(colours.filter(Boolean).map((c) => toRgbString(c)))
    if (distinct.size < 2) return items
    const bg = surfaceBackground() || FALLBACK_SURFACE
    return items.map((it, i) =>
      colours[i] ? { ...it, fontColor: toRgbString(deriveInk(colours[i], bg, AA)) } : it
    )
  }
}

const themedDefaults = (ChartCtor) => {
  const axis = resolvedInk(MUTED_ALPHA)
  const grid = resolvedInk(GRID_ALPHA)
  const font = cssVar('--font-family-base', 'system-ui, sans-serif')
  const cardBg = cssVar('--surface-card', '#424242')
  const cardText = cssVar('--text-on-dark', '#ffffff')
  const accent = cssVar('--border-card', '#ffb300')

  // A consumer that sets its own legend label colour keeps it: a per-item
  // fontColor would otherwise outrank it.
  const consumerColour = props.options?.plugins?.legend?.labels?.color !== undefined
  const generateLabels = consumerColour ? undefined : seriesLegendLabels(ChartCtor)

  const base = {
    responsive: true,
    maintainAspectRatio: false,
    animation: prefersReducedMotion() ? false : undefined,
    font: { family: font },
    plugins: {
      legend: {
        labels: {
          color: axis,
          font: { family: font },
          ...(generateLabels ? { generateLabels } : {}),
        },
      },
      tooltip: {
        backgroundColor: cardBg,
        titleColor: cardText,
        bodyColor: cardText,
        borderColor: accent,
        borderWidth: 1,
        padding: 10,
        cornerRadius: 8,
        titleFont: { family: font },
        bodyFont: { family: font },
      },
    },
  }

  // Cartesian charts get themed axes; circular charts have no scales.
  //
  // An axis title takes its tick labels' ink and face (system_3 #12384): left
  // alone, Chart.js draws it in its own #666 and default sans, 3.03:1 on the
  // dark page. Only the colour and the family are set, as defaults the
  // consumer's options merge over: a consumer title colour or font is kept,
  // and whether a title shows, its text and its size stay the consumer's.
  if (!isCircular()) {
    base.scales = {
      x: {
        ticks: { color: axis, font: { family: font } },
        title: { color: axis, font: { family: font } },
        grid: { color: grid },
        border: { color: grid },
      },
      y: {
        ticks: { color: axis, font: { family: font } },
        title: { color: axis, font: { family: font } },
        grid: { color: grid },
        border: { color: grid },
      },
    }
  }
  return base
}

// Recursive merge — user options win; arrays are replaced, not concatenated.
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v)
const mergeDeep = (target, source) => {
  const out = { ...target }
  for (const key of Object.keys(source || {})) {
    if (isObj(source[key]) && isObj(target[key])) {
      out[key] = mergeDeep(target[key], source[key])
    } else if (source[key] !== undefined) {
      out[key] = source[key]
    }
  }
  return out
}

// --- lifecycle --------------------------------------------------------------
// Rebuilds that have started and not yet finished. A rebuild reads `props.data`
// only when it constructs the chart, after the engine load resolves, so while
// one is pending a data change needs no work of its own.
let rebuildsPending = 0

// Rebuild: destroy the chart and construct a new one. Used for first paint and
// for any change other than to `data` alone (type, options, height, plugins, a
// theme flip). A new chart plays Chart.js's entrance, unless reduced motion or
// the consumer's `animation: false` turns it off.
const render = async () => {
  const seq = (renderSeq += 1)
  if (!canvas.value) return

  rebuildsPending += 1
  try {
    let ChartCtor
    try {
      ChartCtor = await loadChartCtor()
    } catch {
      // chart.js is an optional peer and is not installed. Degrade to the text
      // fallback rather than throw — the component is usable, it just cannot draw.
      loadFailed.value = true
      return
    }

    // The await above yields; bail if a newer render started or we unmounted.
    if (seq !== renderSeq || !canvas.value) return

    if (chart) {
      chart.destroy()
      chart = null
    }
    chart = new ChartCtor(canvas.value, {
      type: props.type,
      data: themedData(),
      options: mergeDeep(themedDefaults(ChartCtor), props.options),
      plugins: props.plugins,
    })
    drawn.value = true
  } finally {
    rebuildsPending -= 1
  }
}

// A change to `data` alone (system_3 #14486). A chart that re-reads on a timer
// is a live reading: its caption already states the new values, so the bars must
// show them in the same frame. Rebuilding would replay the entrance (every bar
// grows from zero for about a second), and a tween would draw values that are
// neither the old reading nor the new one. So the existing chart takes the new
// data, themed exactly as a rebuild would theme it, and redraws with
// `update('none')`, which skips animation for this update only.
const updateData = () => {
  if (rebuildsPending > 0) return
  if (!chart) {
    render()
    return
  }
  chart.data = themedData()
  chart.update('none')
}

onMounted(async () => {
  await nextTick()
  render()

  // Re-theme when the app flips `data-theme` on the root element. getComputedStyle
  // already reflects the new tokens, so a rebuild is all it takes.
  if (typeof MutationObserver !== 'undefined') {
    themeObserver = new MutationObserver(() => render())
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'class'],
    })
  }
})

// Two watches, so a data-only change can be told apart from the rest. When data
// and another prop change in the same tick, both fire: the rebuild draws the new
// data, and an in-place update that runs first is simply superseded by it.
watch(
  () => [props.type, props.options, props.height, props.plugins],
  () => render(),
  { deep: true }
)
watch(
  () => props.data,
  () => updateData(),
  { deep: true }
)

onBeforeUnmount(() => {
  if (themeObserver) themeObserver.disconnect()
  if (chart) chart.destroy()
})
</script>

<template>
  <div
    class="asp-chart"
    :style="{ height: heightStyle() }"
    :data-rendered="drawn || loadFailed ? 'true' : 'false'"
  >
    <!-- chart.js is an optional peer; when it is absent the canvas is replaced
         by a readable message that keeps the chart's accessible name. -->
    <p v-if="loadFailed" class="asp-chart__fallback" role="img" :aria-label="ariaLabel || undefined">
      {{ ariaLabel || 'Chart unavailable — the chart.js peer dependency is not installed.' }}
    </p>
    <canvas v-else ref="canvas" role="img" :aria-label="ariaLabel || undefined" />
  </div>
</template>

<style scoped>
.asp-chart {
  position: relative;
  width: 100%;
  font-family: var(--font-family-base);
}

/* Chart.js sizes the canvas to the parent; the wrapper owns the height. */
.asp-chart canvas {
  display: block;
  width: 100% !important;
  height: 100% !important;
}

/* Shown only when the optional chart.js peer is absent. Inherits ink from the
   surface (no colour of its own), so it reads on the light page and a dark card
   alike. */
.asp-chart__fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  margin: 0;
  padding: var(--space-md);
  font-size: var(--text-sm);
  text-align: center;
  opacity: 0.7;
}
</style>
