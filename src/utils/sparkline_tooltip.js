/**
 * The sparkline's DOM tooltip (system_3 #14524, design ack c93193 on #14504).
 *
 * Chart.js paints its built-in tooltip on the chart's own canvas, and the
 * sparkline canvas is 48px tall (`HEIGHTS.sparkline`). A tooltip with 10px
 * padding holds about two lines there, so on a paired card the second series
 * line (`done: y: 3`) was cut off (probe c93189), which fails §3.66g. The
 * sparkline instead hands its tooltip model to `plugins.tooltip.external`,
 * which draws it as one fixed DOM node per chart: it can run past the canvas
 * and the card, and is held inside the viewport here.
 *
 * Kept apart from the component so the geometry is a pure function a spec can
 * reason about without Chart.js.
 */

/** Space kept between the tooltip and the viewport's edge, and the point. */
export const TOOLTIP_MARGIN = 8
export const TOOLTIP_GAP = 8

/**
 * Where the tooltip goes, in viewport (fixed) coordinates.
 *
 * Centred on the hovered point and above it; below it when the top would
 * leave the viewport. Clamped on both axes, so the node never reaches past
 * the viewport and never adds a sideways scroll (D11).
 *
 * @param {object} o
 * @param {number} o.pointX     the point's x in the viewport
 * @param {number} o.pointY     the point's y in the viewport
 * @param {number} o.width      the tooltip's rendered width
 * @param {number} o.height     the tooltip's rendered height
 * @param {number} o.viewportWidth   `document.documentElement.clientWidth`
 *   (excludes a vertical scrollbar)
 * @param {number} o.viewportHeight
 * @returns {{left: number, top: number, placement: 'above'|'below'}}
 */
export const placeTooltip = ({ pointX, pointY, width, height, viewportWidth, viewportHeight }) => {
  const m = TOOLTIP_MARGIN
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi))

  // A tooltip wider than the viewport starts at the margin; its far end is
  // then the only part that cannot show, and there is no better place for it.
  const left = clamp(pointX - width / 2, m, Math.max(m, viewportWidth - width - m))

  let placement = 'above'
  let top = pointY - TOOLTIP_GAP - height
  if (top < m) {
    placement = 'below'
    top = pointY + TOOLTIP_GAP
  }
  top = clamp(top, m, Math.max(m, viewportHeight - height - m))
  return { left: Math.round(left), top: Math.round(top), placement }
}

export const TOOLTIP_CLASS = 'asp-sparkline-tooltip'

/**
 * The node, once per chart. Styled inline because it lives on `document.body`,
 * outside the component's scoped styles, and a consumer's stylesheet should
 * not need to know it exists.
 */
export const createTooltipNode = () => {
  const el = document.createElement('div')
  el.className = TOOLTIP_CLASS
  // It repeats what hover shows; the canvas's accessible name and the card's
  // caption carry the figures for a screen reader (c93193).
  el.setAttribute('aria-hidden', 'true')
  Object.assign(el.style, {
    position: 'fixed',
    left: '0px',
    top: '0px',
    zIndex: 'var(--z-index-tooltip, 1100)',
    // A click anywhere on the card still opens its detail page (c93193).
    pointerEvents: 'none',
    boxSizing: 'border-box',
    // Chart.js's tooltip geometry: `padding: 10`, `cornerRadius: 8`, a 1px
    // border, 12px text, the title bold with 6px under it, 2px between lines.
    padding: '10px',
    borderRadius: '8px',
    borderWidth: '1px',
    borderStyle: 'solid',
    fontSize: '12px',
    lineHeight: '1.2',
    whiteSpace: 'nowrap',
    visibility: 'hidden',
  })
  return el
}

/**
 * Paint and text. Each line is a text node, never HTML: labels come from
 * data.
 *
 * @param {HTMLElement} el
 * @param {object} o
 * @param {string[]} o.title  Chart.js's `tooltip.title`
 * @param {string[]} o.lines  every body line, in order
 * @param {{bg: string, ink: string, border: string, fontFamily: string}} o.paint
 */
export const fillTooltipNode = (el, { title, lines, paint }) => {
  Object.assign(el.style, {
    background: paint.bg,
    color: paint.ink,
    borderColor: paint.border,
    fontFamily: paint.fontFamily,
  })
  el.replaceChildren()
  const row = (text, extra) => {
    const div = document.createElement('div')
    div.textContent = text
    if (extra) Object.assign(div.style, extra)
    el.appendChild(div)
  }
  title.forEach((t, i) =>
    row(t, {
      fontWeight: '700',
      marginBottom: i === title.length - 1 && lines.length ? '6px' : '0',
    })
  )
  lines.forEach((l, i) => row(l, i ? { marginTop: '2px' } : null))
}
