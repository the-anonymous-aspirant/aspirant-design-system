<script setup>
// AspContent — the artifact/report body renderer.
//
// Renders an artifact body that arrives as opaque text: a markdown report, a
// source file, a log dump. It exists because the three things that go wrong
// with such a body all go wrong in the RENDER, not in the styling — so unlike
// AspProse (which styles descendants it is handed pre-rendered), this component
// owns the parse.
//
// The three defects it was filed against (#2382, verified 2026-07-18):
//   1. fenced code rendered with no syntax highlighting;
//   2. raw, un-fenced source was fed to a markdown parser and came out as
//      mangled paragraphs — indentation eaten, `*` read as emphasis;
//   3. the body had no max-height, so a large artifact expanded to the full
//      page height and pushed every surrounding control off-screen.
//
// Contrast role: MIXED (spec amendment #2382 comment 9767, and the setter-vs-
// inheritor rule in system_3_design_conventions.md §3.18).
//   - PROSE INHERITS. It sets no colour and no background, so it is legible on
//     the light page and on a dark card without knowing which it is on.
//   - CODE BLOCKS PAINT. A fenced block declares its background and its ink
//     together, which is what makes the highlight ramp's contrast provable
//     once instead of once per theme. See the <style> block for the measured
//     ratios and for why a stock highlight.js theme is NOT vendored.

import { computed, ref, watch, onMounted, onBeforeUnmount } from 'vue'

// marked and highlight.js are OPTIONAL peers (package.json). A module-scope
// `import { marked } from 'marked'` / `import hljs from 'highlight.js/lib/core'`
// would make them mandatory for anyone importing the barrel — the static edge
// that breaks a consumer who installed neither ("marked is not exported by
// __vite-optional-peer-dep:marked"; system_3 #2636). Both engines, and the
// eleven highlight grammars, are therefore loaded at RUNTIME with `import()`: a
// bundler resolves a dynamic import of an absent optional peer to a stub that
// rejects at load time, so the consumer BUILDS without them and only pays for
// them when an AspContent that needs them is mounted.
//
// Curated grammar set rather than `highlight.js/lib/common` (~40 grammars);
// these are the ones an aspirant artifact carries, each ~2-8KB of the lazy
// chunk. A thunk per grammar so the loader can fetch them in one Promise.all.
const GRAMMARS = [
  ['javascript', () => import('highlight.js/lib/languages/javascript')],
  ['typescript', () => import('highlight.js/lib/languages/typescript')],
  ['python', () => import('highlight.js/lib/languages/python')],
  ['bash', () => import('highlight.js/lib/languages/bash')],
  ['json', () => import('highlight.js/lib/languages/json')],
  ['yaml', () => import('highlight.js/lib/languages/yaml')],
  ['xml', () => import('highlight.js/lib/languages/xml')],
  ['css', () => import('highlight.js/lib/languages/css')],
  ['sql', () => import('highlight.js/lib/languages/sql')],
  ['diff', () => import('highlight.js/lib/languages/diff')],
  ['markdown', () => import('highlight.js/lib/languages/markdown')],
]

const props = defineProps({
  /** The artifact body, as text. */
  content: { type: String, default: '' },
  /**
   * How to read `content`.
   *   'markdown'  — parse as markdown (fenced code is highlighted)
   *   'code'      — verbatim source; highlighted, never reflowed
   *   'text'      — verbatim plain text; preserved, never highlighted
   *   'auto'      — sniff (see `sniffType`)
   *
   * The consumer's content-type model (#2304 / #2306) is expected to pass this
   * explicitly. 'auto' is the default because the defect this component fixes
   * is precisely a body of UNKNOWN type being assumed to be markdown.
   */
  type: {
    type: String,
    default: 'auto',
    validator: (v) => ['auto', 'markdown', 'code', 'text'].includes(v),
  },
  /** Language hint for `type="code"`. Ignored in markdown mode, where each
   *  fence carries its own info string. */
  language: { type: String, default: '' },
  /**
   * Cap on the body's height — number (px) or any CSS length. Overflow scrolls
   * INSIDE the component. `null` removes the cap for the rare caller that has
   * its own scroll container and would otherwise nest two.
   */
  maxHeight: { type: [String, Number, null], default: 480 },
  /** Cap the prose measure. Off by default: an artifact body is usually read
   *  in a panel that is already narrow. */
  measure: { type: Boolean, default: false },
})

// --- content-type sniffing --------------------------------------------------
// Deliberately conservative and biased AWAY from markdown. Mis-sniffing source
// as markdown is the logged defect (mangled paragraphs, eaten indentation);
// mis-sniffing markdown as code is merely plain-looking. The costs are not
// symmetric, so neither is the test: markdown must be affirmatively evidenced.
const CODE_SIGNALS = [
  /^\s*(?:import|from|export|package|using|#include)\s/m,
  /^\s*(?:def|class|func|fn|function|public|private|const|let|var)\s+\w/m,
  /^\s*(?:#!\/|<\?php|<!DOCTYPE)/i,
  /[;{}]\s*$/m,
  /^\s{2,}\S/m, // leading indentation: markdown would read 4+ as a code block
]
const MARKDOWN_SIGNALS = [
  /^#{1,6}\s+\S/m, // ATX heading
  /^\s*[-*+]\s+\S/m, // bullet list
  /^\s*\d+\.\s+\S/m, // ordered list
  /^>\s+\S/m, // blockquote
  /^```/m, // fence
  /\[[^\]]+\]\([^)]+\)/, // link
  /\*\*\S/, // bold
  /^\s*\|.+\|\s*$/m, // table row
]

const sniffType = (text) => {
  if (!text.trim()) return 'text'
  // A fence is decisive: nothing but markdown has one, and a code file that
  // contains one is a markdown file about code.
  if (/^```/m.test(text)) return 'markdown'
  const md = MARKDOWN_SIGNALS.filter((r) => r.test(text)).length
  const code = CODE_SIGNALS.filter((r) => r.test(text)).length
  if (code > md) return 'code'
  return md > 0 ? 'markdown' : 'text'
}

const resolvedType = computed(() => (props.type === 'auto' ? sniffType(props.content) : props.type))

// --- highlighting -----------------------------------------------------------
const escapeHtml = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// --- link href safety (§3.84) -----------------------------------------------
// AspContent already declares itself an untrusted-input renderer (see the
// `html()` override below — raw HTML is escaped, not passed through). But marked
// has shipped no URL sanitiser since v5, so a link destination is emitted
// verbatim: `[x](javascript:alert(1))` becomes a LIVE `<a href="javascript:…">`.
// The `link()` override closes that hole for every consumer, unconditionally.
//
// Allowlist of schemes that may survive as a live href. Everything else —
// javascript:, data:, vbscript:, file:, and any scheme not listed — is
// neutralised (default-deny). A scheme-less href (relative path, `#anchor`,
// protocol-relative `//host`, `./`, `../`) carries no scheme and is allowed.
// @security ratifies this set on task #4223 (AC-7); keep it in sync with their
// confirmation before the DS PR merges.
const SAFE_URL_SCHEMES = new Set(['http', 'https', 'mailto', 'tel'])

// Decode HTML character references the way a browser will when it parses the
// href attribute. marked 18 leaves entities INTACT in `token.href` (verified:
// `&#106;avascript:` and `java&#09;script:` arrive un-decoded), so without this
// the scheme test is trivially bypassed — the string starts with `&`, reads as
// scheme-less, and the browser then decodes it back to `javascript:` and runs
// it. A detached `<textarea>` decodes references exactly as the browser does
// and, being RCDATA, executes nothing and loads nothing from its assigned HTML.
// The markdown path is client-only (marked loads in `onMounted`), so `document`
// is always present when this runs; the guard is defensive for any SSR caller.
const decodeHtmlEntities = (s) => {
  if (typeof document === 'undefined') return s
  const el = document.createElement('textarea')
  el.innerHTML = s
  return el.value
}

const isSafeHref = (href) => {
  if (typeof href !== 'string') return false
  // Browsers ignore ASCII whitespace around a URL and strip embedded C0 control
  // chars + DEL when resolving the scheme, so `  javascript:` and (post-decode)
  // `java\tscript:` both execute. Decode entities first, then strip those chars,
  // then read the scheme — matching what the browser actually parses.
  // Stripping C0 control chars + DEL is the point of the check, not an accident.
  // eslint-disable-next-line no-control-regex
  const normalized = decodeHtmlEntities(href).replace(/[\u0000-\u0020\u007f]/g, '')
  const scheme = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(normalized)
  if (!scheme) return true // scheme-less: relative, #anchor, //host, ./, ../
  return SAFE_URL_SCHEMES.has(scheme[1].toLowerCase())
}

// A highlight function bound to a loaded hljs instance.
const makeHighlight = (hljs) => (code, language) => {
  const lang = (language || '').toLowerCase()
  if (lang && hljs.getLanguage(lang)) {
    // `ignoreIllegals` — a grammar that hits an illegal construct throws by
    // default, which would blank the whole artifact over one odd line. An
    // artifact body is untrusted input; a best-effort highlight beats an
    // exception.
    return hljs.highlight(code, { language: lang, ignoreIllegals: true }).value
  }
  // No hint, or a grammar we did not register: escape and render unhighlighted
  // rather than guessing. hljs.highlightAuto on a short snippet guesses badly,
  // and a wrong grammar mis-colours code that reads fine uncoloured.
  return escapeHtml(code)
}

// --- markdown ---------------------------------------------------------------
// Raw HTML in the source is ESCAPED, not passed through. marked has shipped no
// sanitiser since v5 (it defers to the caller), and an artifact body is written
// by an agent or a tool — i.e. it is untrusted. Escaping at the renderer is the
// narrow fix: markdown still renders, `<script>` renders as visible text.
//
// The one exception is an HTML COMMENT. It is markup the writer hid from the
// reader on purpose (a gate marker such as `<!-- no-ask -->`), and a markdown
// renderer that shows raw HTML shows no comment either. Printing it as text
// puts machine noise on the reader's first line (system_3 #15174). So a
// complete `<!-- … -->` is removed from the raw token, and whatever is left is
// escaped exactly as before. Removing text before escaping cannot let markup
// through (`<scr<!-- -->ipt>` leaves `<script>`, which is then escaped). An
// unterminated `<!--` is not a comment, so it stays visible text.
const stripHtmlComments = (raw) => raw.replace(/<!--[\s\S]*?-->/g, '')
//
// This is also what makes the template's two `v-html` sites safe, and they are
// the reason this component exists at all — it renders a body it must first
// parse. Neither interpolates unescaped input: the markdown branch goes through
// the `html()` hook below, and the code branch emits only highlight.js span
// markup over text `highlight()` has already escaped. The `vue/no-v-html` rule
// is disabled for this file in `.eslintrc.cjs` rather than by an in-template
// comment, because a template comment is emitted into the rendered DOM as a
// comment node in every consumer's app.

// Load marked + highlight.js + the grammars once, on demand. Cached at module
// scope so N mounts share a single engine load. The marked singleton is
// configured with the DS renderer here (once), the renderer closing over the
// highlight fn bound to the loaded hljs.
let contentLibsPromise = null
const loadContentLibs = () => {
  if (!contentLibsPromise) {
    contentLibsPromise = Promise.all([
      import('marked'),
      import('highlight.js/lib/core'),
      ...GRAMMARS.map(([, load]) => load()),
    ]).then(([markedMod, coreMod, ...grammarMods]) => {
      const marked = markedMod.marked
      const hljs = coreMod.default
      grammarMods.forEach((mod, i) => {
        const [name] = GRAMMARS[i]
        if (!hljs.getLanguage(name)) hljs.registerLanguage(name, mod.default)
      })
      const highlight = makeHighlight(hljs)
      marked.use({
        renderer: {
          html(token) {
            const raw = typeof token === 'string' ? token : token.raw
            const kept = stripHtmlComments(raw)
            // A token that was only comments renders nothing, not a blank line.
            return kept.trim() ? escapeHtml(kept) : ''
          },
          code(token) {
            const lang = (token.lang || '').split(/\s+/)[0]
            const cls = lang ? ` class="language-${escapeHtml(lang)}"` : ''
            return `<pre class="asp-content__code"><code${cls}>${highlight(token.text, lang)}</code></pre>`
          },
          link(token) {
            // `this.parser` is bound by marked when a renderer runs; parse the
            // link's inner tokens so a `[**bold**](…)` label keeps its markup.
            const text = this.parser.parseInline(token.tokens)
            if (!isSafeHref(token.href)) {
              // Neutralise: keep the visible text, drop the href. Mirrors the
              // §3.23 honesty root already applied to html() — an unsafe token
              // renders as its honest visible text, never a live-but-dangerous
              // `<a>` and never a silently-dropped one.
              return text
            }
            let href
            try {
              // marked's own cleanUrl: percent-encode so `"`/`<`/`>`/space in a
              // safe href cannot break out of the attribute. Malformed → drop.
              href = encodeURI(token.href).replace(/%25/g, '%')
            } catch {
              return text
            }
            const title = token.title ? ` title="${escapeHtml(token.title)}"` : ''
            return `<a href="${escapeHtml(href)}"${title}>${text}</a>`
          },
        },
        gfm: true,
        breaks: false,
      })
      return { marked, highlight }
    })
  }
  return contentLibsPromise
}

// Reactive engine state. `libs` is null until loaded; `libsFailed` is set when
// the optional peers are genuinely absent at runtime (dynamic import rejects) —
// in which case the body still renders, as readable escaped plain text.
const libs = ref(null)
const libsFailed = ref(false)

// Only the markdown and code branches need an engine. `text` (and the sniff
// itself) do not, so a plain-text body pays nothing and is ready immediately.
const needsLibs = computed(
  () => resolvedType.value === 'markdown' || resolvedType.value === 'code'
)

const ensureLibs = () => {
  if (libs.value || libsFailed.value) return
  loadContentLibs().then(
    (l) => {
      libs.value = l
    },
    () => {
      libsFailed.value = true
    }
  )
}

onMounted(() => {
  if (needsLibs.value) ensureLibs()
})

// A body whose type flips to markdown/code after mount (e.g. `content` changes
// under `type="auto"`) triggers the load then.
watch(needsLibs, (need) => {
  if (need) ensureLibs()
})

// True once the rendered output is settled: a text body is always settled; a
// markdown/code body once the engines load or are known absent. The e2e suite
// and any consumer can wait on `[data-ready="true"]` before measuring layout.
const ready = computed(() => !needsLibs.value || libs.value !== null || libsFailed.value)

const renderedHtml = computed(() => {
  if (resolvedType.value !== 'markdown' || !libs.value) return ''
  return libs.value.marked.parse(props.content)
})

const highlightedSource = computed(() => {
  if (resolvedType.value !== 'code') return ''
  // Before the engine loads (or if it is absent), fall back to escaped plain
  // text — readable, unhighlighted, and safe to v-html.
  if (!libs.value) return escapeHtml(props.content)
  return libs.value.highlight(props.content, props.language)
})

const bodyStyle = computed(() => {
  if (props.maxHeight === null) return {}
  const h = typeof props.maxHeight === 'number' ? `${props.maxHeight}px` : props.maxHeight
  return { maxHeight: h }
})

// A scrollable region must be reachable by keyboard, or its content is
// unreachable for anyone not using a mouse (WCAG 2.1.1). tabindex="0" makes the
// scroller focusable; the role/label give it a name when it is focused.
const scrollable = computed(() => props.maxHeight !== null)

// --- wide blocks (§3.162 Decision 7) ----------------------------------------
// A table or a fenced code block wider than its column scrolls sideways in its
// own box, and the prose around it stays still. A box with more to one side
// shows it: an edge fade on that side, gone when that side is fully scrolled,
// as AspDataTable's matrix scroller does (§3.119, #4529). Moved here from the
// system_3 console (useWideBlocks.js, #10951; the corpus page's own build,
// #10952) when the conversation became the third page to need it (system_3
// #14508; design ack c93013 on #14319).
//
//   div.asp-content__wide            does not scroll; carries the two fades
//     div.asp-content__wide-scroll   scrolls sideways (tables only)
//       table                        untouched: full width when it fits
//
// A `pre` already scrolls itself (`overflow-x: auto`), so it is its own
// scroller and gets only the holder. The fades sit above the content and stay
// put while it scrolls, which is why the holder is a separate box.
//
// The blocks live in the v-html subtree, which Vue never patches node by node:
// it replaces the whole subtree when `renderedHtml` changes. So they are
// wrapped after each render, and only there, never in Vue's own template
// nodes (the `type="code"` block is one of those, and is left alone).
const WIDE = 'asp-content__wide'
const WIDE_SCROLL = `${WIDE}-scroll`
// 1px absorbs sub-pixel rounding at an edge, as AspDataTable's EDGE_EPSILON.
const EDGE_EPSILON = 1

const prose = ref(null)

/** A computed background as [r, g, b, a] (0-255, alpha 0-1), or null. */
const parseColor = (color) => {
  let m = /^rgba?\(([^)]+)\)$/i.exec(color)
  if (m) {
    const p = m[1]
      .split(/[\s,/]+/)
      .filter(Boolean)
      .map(Number)
    return p.length >= 3 ? [p[0], p[1], p[2], p[3] ?? 1] : null
  }
  // A color-mix() token computes to this form in Chromium.
  m = /^color\(srgb\s+([^)]+)\)$/i.exec(color)
  if (m) {
    const p = m[1]
      .split(/[\s/]+/)
      .filter(Boolean)
      .map(Number)
    return p.length >= 3 ? [p[0] * 255, p[1] * 255, p[2] * 255, p[3] ?? 1] : null
  }
  return null
}

/**
 * The colour a fade over `el` must end in: the backgrounds at and above it,
 * composited down to the first opaque one. A translucent wash (the inbound
 * bubble's `--surface-card-inner`) alone would leave the fade see-through.
 * Empty when nothing opaque is found, so the CSS falls back to the page.
 */
const surfaceBehind = (el) => {
  const layers = []
  for (let node = el; node; node = node.parentElement) {
    const c = parseColor(getComputedStyle(node).backgroundColor)
    if (!c || c[3] <= 0) continue
    layers.push(c)
    if (c[3] >= 1) break
  }
  if (!layers.length || layers[layers.length - 1][3] < 1) return ''
  let [r, g, b] = layers.pop()
  while (layers.length) {
    const [lr, lg, lb, la] = layers.pop()
    r = lr * la + r * (1 - la)
    g = lg * la + g * (1 - la)
    b = lb * la + b * (1 - la)
  }
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`
}

/** Set the edge classes, and keyboard reach, from where `scroller` stands. */
const updateWide = (scroller) => {
  const holder = scroller.closest(`.${WIDE}`)
  if (!holder) return
  const more = scroller.scrollWidth - scroller.clientWidth
  const overflows = more > EDGE_EPSILON
  holder.classList.toggle(`${WIDE}--start`, overflows && scroller.scrollLeft > EDGE_EPSILON)
  holder.classList.toggle(`${WIDE}--end`, overflows && scroller.scrollLeft < more - EDGE_EPSILON)
  // Only a box that scrolls is a stop for the keyboard: one that fits must not
  // add one (WCAG 2.1.1 for the first, 2.4.3 for the second).
  if (overflows) {
    scroller.setAttribute('tabindex', '0')
    scroller.setAttribute('role', 'region')
    scroller.setAttribute(
      'aria-label',
      scroller.tagName === 'PRE' ? 'Code, scrolls sideways' : 'Table, scrolls sideways'
    )
  } else {
    scroller.removeAttribute('tabindex')
    scroller.removeAttribute('role')
    scroller.removeAttribute('aria-label')
  }
}

/**
 * A table whose default layout overflows its box takes its cells' width
 * (§3.162 Decision 7, amended for system_3 #14513; built by #14514). Once it
 * overflows, the browser settles a table at its minimum width, and a long cell
 * stacks a word or two per line. The scroll is already paid, so each cell is as
 * wide as its content on one line, up to `min(30ch, the box)`, and wraps there.
 *
 * The test is made on the default layout, with the class off, so a table that
 * fits again after its box widens goes back to full width. Set on every table,
 * the same sizing shrank a two-cell table to its text and made a table that
 * fits scroll. The widened table never fits by itself (each column keeps at
 * least its min-content width), so the test cannot flip back and forth.
 *
 * Run on render, resize and font load, never on scroll: taking the class off
 * shrinks the table, which clamps `scrollLeft`, so the reader's place is saved
 * and put back. The box's width is passed as a length rather than through
 * `container-type`, whose containment would drop the table from the width of
 * a bubble that shrinks to its content.
 */
const SPREAD = `${WIDE_SCROLL}--spread`
// A cell holding a word longer than the cap: it keeps the word whole and
// widens its column to that word. Chromium lets a cell's max-width cut below
// its min-content, so without the mark the word spills into the next column.
// The mark's bound is the word, not `none`: in a `max-content` table `none`
// sets the cell on one line, so prose beside a long code token stopped
// wrapping (system_3 #14575).
const WORD_CELL = 'asp-content__cell--word'
const WORD_WIDTH = '--asp-content-cell-word'
const fitTable = (scroller) => {
  if (!scroller.classList.contains(WIDE_SCROLL)) return
  const left = scroller.scrollLeft
  const cells = scroller.querySelectorAll('th, td')
  scroller.classList.remove(SPREAD)
  for (const cell of cells) {
    cell.classList.remove(WORD_CELL)
    cell.style.removeProperty(WORD_WIDTH)
  }
  if (scroller.scrollWidth - scroller.clientWidth > EDGE_EPSILON) {
    scroller.style.setProperty('--asp-content-cell-cap', `${scroller.clientWidth}px`)
    scroller.classList.add(SPREAD)
    // Read every cell before writing any, so the layout is computed once. At
    // the cap, a spilled cell's lines wrap between words, so its overflow is
    // its longest unbreakable run: its scrollWidth is that run plus both
    // paddings. The bound converts that to the box `max-width` sizes (padding
    // and borders under `border-box`, the run alone under `content-box`), plus
    // 1px for scrollWidth's rounding.
    const spilled = [...cells]
      .filter((cell) => cell.scrollWidth - cell.clientWidth > EDGE_EPSILON)
      .map((cell) => {
        const st = getComputedStyle(cell)
        const px = (a, b) => parseFloat(st[a]) + parseFloat(st[b])
        const box =
          st.boxSizing === 'border-box'
            ? px('borderLeftWidth', 'borderRightWidth')
            : -px('paddingLeft', 'paddingRight')
        return { cell, word: cell.scrollWidth + box + 1 }
      })
    for (const { cell, word } of spilled) {
      cell.style.setProperty(WORD_WIDTH, `${word}px`)
      cell.classList.add(WORD_CELL)
    }
  } else {
    scroller.style.removeProperty('--asp-content-cell-cap')
  }
  scroller.scrollLeft = left
}

const scrollersIn = (root) => root.querySelectorAll(`.${WIDE_SCROLL}, .${WIDE} > pre`)

/** Wrap every unwrapped block under `root`, then refresh them all. Idempotent. */
const wrapWide = (root) => {
  if (!root) return
  for (const block of root.querySelectorAll('table, pre')) {
    if (block.closest(`.${WIDE}`)) continue
    const holder = document.createElement('div')
    holder.className = block.tagName === 'PRE' ? `${WIDE} ${WIDE}--code` : WIDE
    block.parentElement.insertBefore(holder, block)
    let scroller = block
    if (block.tagName === 'TABLE') {
      scroller = document.createElement('div')
      scroller.className = WIDE_SCROLL
      holder.appendChild(scroller)
    }
    if (scroller === block) holder.appendChild(block)
    else scroller.appendChild(block)
    scroller.addEventListener('scroll', () => updateWide(scroller), { passive: true })
  }
  refreshWide(root)
}

/** Re-read each block's surface (per block: a chat bubble is its own) and edges. */
const refreshWide = (root) => {
  if (!root) return
  for (const scroller of scrollersIn(root)) {
    const holder = scroller.closest(`.${WIDE}`)
    const surface = surfaceBehind(holder)
    if (surface) holder.style.setProperty('--asp-content-wide-surface', surface)
    else holder.style.removeProperty('--asp-content-wide-surface')
    fitTable(scroller)
    updateWide(scroller)
  }
}

let resized = null
let themed = null
const disconnectWide = () => {
  resized?.disconnect()
  themed?.disconnect()
  resized = themed = null
}

// The prose node appears once the engine loads and is replaced with its
// content on each render, so both are watched after Vue has patched the DOM.
watch(
  [prose, renderedHtml],
  ([el]) => {
    if (!el) {
      disconnectWide()
      return
    }
    wrapWide(el)
    if (resized) return
    if (typeof ResizeObserver !== 'undefined') {
      resized = new ResizeObserver(() => {
        if (!prose.value) return
        for (const s of scrollersIn(prose.value)) {
          fitTable(s)
          updateWide(s)
        }
      })
      resized.observe(el)
    }
    // A theme flip changes the surface a fade dissolves into.
    themed = new MutationObserver(() => refreshWide(prose.value))
    themed.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'class'],
    })
  },
  { flush: 'post' }
)

onMounted(() => {
  // Widths measured before the web font loads are the fallback face's.
  document.fonts?.ready.then(() => refreshWide(prose.value))
})
onBeforeUnmount(disconnectWide)
</script>

<template>
  <div
    class="asp-content"
    :class="[`asp-content--${resolvedType}`, { 'asp-content--measured': measure }]"
    :style="bodyStyle"
    :tabindex="scrollable ? 0 : undefined"
    :role="scrollable ? 'region' : undefined"
    :aria-label="scrollable ? 'Artifact body' : undefined"
    :data-ready="ready ? 'true' : 'false'"
    :aria-busy="ready ? undefined : 'true'"
  >
    <template v-if="resolvedType === 'markdown'">
      <!-- Rendered once the markdown engine loads. -->
      <div v-if="libs" ref="prose" class="asp-content__prose" v-html="renderedHtml" />
      <!-- marked is an optional peer and is absent: degrade to readable plain
           text rather than showing nothing. -->
      <pre v-else-if="libsFailed" class="asp-content__plain">{{ content }}</pre>
      <!-- Engine loading (near-instant once its chunk is cached). -->
      <p v-else class="asp-content__loading" aria-hidden="true">Loading…</p>
    </template>

    <pre v-else-if="resolvedType === 'code'" class="asp-content__code"><code
      :class="language ? `language-${language}` : undefined"
      v-html="highlightedSource"
    /></pre>

    <pre v-else class="asp-content__plain">{{ content }}</pre>
  </div>
</template>

<style scoped>
/*
 * The container INHERITS. No colour, no background — see the MIXED role note in
 * the script block. Only the code block below paints.
 */
.asp-content {
  overflow-y: auto;
  font-family: var(--font-family-base);
  font-size: var(--text-base);
  line-height: var(--font-line-height-relaxed);
}

.asp-content:focus-visible {
  outline: var(--focus-ring-width) solid var(--focus-ring-color);
  outline-offset: var(--focus-ring-offset);
}

.asp-content--measured .asp-content__prose {
  max-width: 70ch;
}

/* Shown only while the markdown engine loads (an optional peer, fetched on
   first use). Inherits ink; sets no colour of its own. */
.asp-content__loading {
  margin: 0;
  opacity: 0.6;
  font-size: var(--text-sm);
}

/*
 * Subtle scrollbar. Tinted from currentColor so the thumb follows the surface's
 * polarity like the rest of the inherited layer.
 *
 * The two blocks are a fallback pair, not a belt-and-braces duplicate, and the
 * precedence runs one way: where the standard `scrollbar-width` /
 * `scrollbar-color` properties are supported, the engine IGNORES the
 * `::-webkit-scrollbar` pseudo-element entirely. Modern Chromium and Firefox
 * therefore take the standard block; only older WebKit falls through to the
 * pseudo-element one.
 *
 * A consequence worth knowing before someone "fixes" it: under the standard
 * properties the scrollbar is an OVERLAY and occupies no layout width
 * (measured gutter = 0), so a capped body shows no persistent scroll
 * affordance at rest — the cut edge is the only cue until the pointer enters
 * or the region is scrolled. That is the platform's behaviour, not a missing
 * rule, and the `width` in the pseudo-element block does not override it.
 */
.asp-content {
  scrollbar-width: thin;
  scrollbar-color: color-mix(in srgb, currentColor 25%, transparent) transparent;
}
.asp-content::-webkit-scrollbar {
  width: 10px;
  height: 10px;
}
.asp-content::-webkit-scrollbar-track {
  background: transparent;
}
.asp-content::-webkit-scrollbar-thumb {
  background: color-mix(in srgb, currentColor 25%, transparent);
  border-radius: var(--radius-full);
}
.asp-content::-webkit-scrollbar-thumb:hover {
  background: color-mix(in srgb, currentColor 40%, transparent);
}

/* --- prose (inherits) ----------------------------------------------------- */
/*
 * Same one-direction vertical rhythm as AspProse, and for the same reason: the
 * reset must stay element-agnostic or its specificity beats the rhythm rule and
 * every block renders flush against the next.
 */
/*
 * A token wider than its column breaks inside it (system_3 #15330, design ack
 * c100518; D11, §3.122 P3). Without it, a bare path, URL or `Signal-Key:` line
 * with no break point ran out of the column, and at 390 the page scrolled
 * sideways. `break-word`, not `anywhere`: only a token that cannot fit breaks,
 * and min-content sizing is unchanged, so a table column is not shrunk by the
 * prose in its cells. Inline `code` keeps its own `anywhere` (below), and
 * `pre`, `pre code` and the table cells reset to `normal`, so a code block and
 * a table still scroll in their own box (§3.162 Decision 7).
 *
 * AspChatBubble re-asserts `anywhere` on the prose it holds (c100535). A page
 * that still widens needs `min-width: 0` on the nearest flex or grid item above
 * this content that is not a scroll container (`.asp-content` is one, so its
 * own minimum is already 0): `break-word` does not lower the min-content width
 * that sizes it. That is the page's layout, not this rule.
 */
.asp-content__prose {
  overflow-wrap: break-word;
}

.asp-content__prose :deep(> *) {
  margin: 0;
}
.asp-content__prose :deep(> * + *) {
  margin-top: var(--space-md);
}

.asp-content__prose :deep(h1),
.asp-content__prose :deep(h2),
.asp-content__prose :deep(h3),
.asp-content__prose :deep(h4),
.asp-content__prose :deep(h5),
.asp-content__prose :deep(h6) {
  margin-bottom: 0;
  font-size: var(--text-base);
  font-weight: var(--font-weight-bold);
  line-height: var(--font-line-height-tight);
}
/*
 * One level below a page title (§3.120 Q1): left at browser defaults a
 * markdown h1 rendered 32px and outranked the route heading above it.
 */
.asp-content__prose :deep(h1) {
  font-size: var(--text-lg);
}
.asp-content__prose :deep(h2) {
  font-size: var(--text-md);
}
.asp-content__prose :deep(* + h1),
.asp-content__prose :deep(* + h2),
.asp-content__prose :deep(* + h3),
.asp-content__prose :deep(* + h4),
.asp-content__prose :deep(* + h5),
.asp-content__prose :deep(* + h6) {
  margin-top: var(--space-lg);
}

.asp-content__prose :deep(ul),
.asp-content__prose :deep(ol) {
  padding-left: var(--space-lg);
}
.asp-content__prose :deep(li + li) {
  margin-top: var(--space-2xs);
}

/* Inline code is a CHIP on the inherited surface, so it tints from the ink
   rather than painting: `--surface-card-inner` is a white wash in dark theme
   and would lighten the light page toward the ink (measured 3.8:1 — the defect
   AspProse already carries a note about). */
.asp-content__prose :deep(code) {
  padding: 0.1em 0.3em;
  background: color-mix(in srgb, currentColor 10%, transparent);
  border-radius: var(--radius-sm);
  font-family: var(--font-family-mono);
  /* Mono runs large next to the base face at the same nominal size. */
  font-size: 0.9em;
  /* An inline span wraps rather than forcing the column to scroll sideways
     (§3.120's identifier-wrap rule, extended to inline code; task #9770). A
     fenced block's own horizontal scroll is untouched below — `pre`'s
     `white-space: pre` already blocks wrapping there regardless. */
  overflow-wrap: anywhere;
}

.asp-content__prose :deep(a) {
  /* The underline carries the link on its own, so meaning survives whatever
     ink the setter gives it (WCAG 1.4.1). */
  text-decoration: underline;
}

/* The link COLOUR is a zero-specificity fallback (§3.119 decision 4, system_3
   #9137): a link takes its setter's ink whatever renders it, so a consumer's
   setter rule (the console's link-ink.css `.card a`, (0,1,1)) must win over
   the DS. At (0,2,1) this rule used to outrank it, and inside one card the
   markdown links rendered the page formula beside plain links in the card
   ink (#9104 A2-1). Vue compiles this form to
   `:where(.asp-content__prose[data-v-…] a)`, which weighs (0,0,0); the form
   `:where(.asp-content__prose) :deep(a)` would still weigh (0,0,1) and tie a
   consumer's bare `a {}`. With no consumer rule it still applies, so the DS
   alone renders as before.
   Blue = links, per corpus §1.3 — but mixed into currentColor, not raw
   --text-hint (#82b1ff measures 1.71:1 on the light page). */
:where(.asp-content__prose :deep(a)) {
  color: color-mix(in srgb, var(--brand-accent-800) 30%, currentColor);
}

.asp-content__prose :deep(blockquote) {
  padding-left: var(--space-md);
  border-left: 3px solid var(--brand-primary);
  font-style: italic;
}

.asp-content__prose :deep(hr) {
  height: 1px;
  background: color-mix(in srgb, currentColor 20%, transparent);
  border: 0;
}

/*
 * An image never exceeds its column (system_3 #9578, UX walk 2026-11-02 R2).
 * marked emits a bare `<img>` at its natural size, so a 1440px screenshot in a
 * 390px column overflowed and was clipped: on a phone the reader saw its left
 * quarter. Scale it down to the column and keep its aspect ratio. A reader who
 * needs full size follows the link the markdown wraps it in, if any.
 */
.asp-content__prose :deep(img) {
  max-width: 100%;
  height: auto;
}

.asp-content__prose :deep(table) {
  border-collapse: collapse;
  width: 100%;
}
.asp-content__prose :deep(th),
.asp-content__prose :deep(td) {
  padding: var(--space-2xs) var(--space-xs);
  border: 1px solid color-mix(in srgb, currentColor 20%, transparent);
  text-align: left;
}

/*
 * A cell, and code in it, breaks between words only (system_3 #14508). Inline
 * code elsewhere breaks anywhere (below), and so does a chat bubble's text; a
 * cell that took either could shrink below its longest word, so a table made
 * wide by its identifiers squeezed to fit instead of scrolling in its own box
 * (§3.162 Decision 7). Declared here so it holds whatever the cell inherits.
 */
.asp-content__prose :deep(th),
.asp-content__prose :deep(td),
.asp-content__prose :deep(th code),
.asp-content__prose :deep(td code) {
  overflow-wrap: normal;
}

/* --- wide blocks (§3.162 Decision 7) --------------------------------------- */
/*
 * A table or a fenced block wider than its column scrolls in its own box, and
 * the box shows it with an edge fade on the side that has more (§3.119's matrix
 * fade). The script wraps the blocks after each render; see the note there.
 * The wrappers sit in the v-html subtree, so these rules reach them with
 * `:deep`. The holder does not scroll and carries the fades; the scroller in
 * it does. The fade dissolves into `--asp-content-wide-surface`, the block's
 * own surface read in the script (a chat bubble, a card, the page), with the
 * page as the fallback.
 */
.asp-content__prose :deep(.asp-content__wide) {
  position: relative;
  max-width: 100%;
}
.asp-content__prose :deep(.asp-content__wide-scroll) {
  max-width: 100%;
  overflow-x: auto;
  /* A sideways drag that reaches the end stops there, and does not become the
     browser's back gesture or move the page. */
  overscroll-behavior-x: contain;
}
/* An overflowing table takes its cells' width, each up to `min(30ch, the box)`
   (§3.162 Decision 7; system_3 #14514). The script sets the class and the
   box's width; see `fitTable`. A cell holding one word longer than the cap
   keeps that word whole (`overflow-wrap: normal`, above) and widens its
   column. */
.asp-content__prose :deep(.asp-content__wide-scroll--spread > table) {
  width: max-content;
}
.asp-content__prose :deep(.asp-content__wide-scroll--spread > table th),
.asp-content__prose :deep(.asp-content__wide-scroll--spread > table td) {
  max-width: min(30ch, var(--asp-content-cell-cap, 30ch));
}
/* A cell holding a word longer than the cap keeps it whole and widens its
   column to that word, and the rest of its text still wraps (system_3
   #14575): Chromium lets a cell's max-width cut below the word, which then
   spills into the next column. The script marks such a cell and writes the
   word's width; see `fitTable`. */
.asp-content__prose :deep(.asp-content__wide-scroll--spread > table .asp-content__cell--word) {
  max-width: var(--asp-content-cell-word, none);
}
.asp-content__prose :deep(.asp-content__wide > pre) {
  overscroll-behavior-x: contain;
}
.asp-content__prose :deep(.asp-content__wide-scroll:focus-visible),
.asp-content__prose :deep(.asp-content__wide > pre:focus-visible) {
  outline: var(--focus-ring-width) solid var(--focus-ring-color);
  outline-offset: var(--focus-ring-offset);
}
.asp-content__prose :deep(.asp-content__wide)::before,
.asp-content__prose :deep(.asp-content__wide)::after {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  z-index: 1;
  width: 2.5rem;
  pointer-events: none;
  opacity: 0;
  transition: opacity var(--transition-fast);
}
.asp-content__prose :deep(.asp-content__wide)::before {
  left: 0;
  background: linear-gradient(
    to right,
    var(--asp-content-wide-surface, var(--surface-page)),
    transparent
  );
}
.asp-content__prose :deep(.asp-content__wide)::after {
  right: 0;
  background: linear-gradient(
    to left,
    var(--asp-content-wide-surface, var(--surface-page)),
    transparent
  );
}
/* A code block paints its own surface (below), so its text dissolves into that
   paint, not into the page around the block: a page-coloured fade over the
   dark block would read as a light band. Two layers, the same two tokens the
   block composites, keep the edge exact in both themes. The fade's corners
   follow the block's. */
.asp-content__prose :deep(.asp-content__wide--code)::before {
  background:
    linear-gradient(to right, var(--surface-card-inner), transparent),
    linear-gradient(to right, var(--surface-card), transparent);
  border-radius: var(--radius-md) 0 0 var(--radius-md);
}
.asp-content__prose :deep(.asp-content__wide--code)::after {
  background:
    linear-gradient(to left, var(--surface-card-inner), transparent),
    linear-gradient(to left, var(--surface-card), transparent);
  border-radius: 0 var(--radius-md) var(--radius-md) 0;
}
.asp-content__prose :deep(.asp-content__wide--start)::before,
.asp-content__prose :deep(.asp-content__wide--end)::after {
  opacity: 1;
}
@media (prefers-reduced-motion: reduce) {
  .asp-content__prose :deep(.asp-content__wide)::before,
  .asp-content__prose :deep(.asp-content__wide)::after {
    transition: none;
  }
}

/* --- code (paints) -------------------------------------------------------- */
/*
 * This is the SETTER half of the MIXED role. It declares background and ink
 * together, so the highlight ramp below has one known surface to be legible
 * against rather than two theme-dependent ones.
 *
 * The background is `--surface-card-inner` (per the spec's token list)
 * composited over the OPAQUE `--surface-card`. That matters: the inner token is
 * translucent in both themes — rgba(0,0,0,0.3) light, rgba(255,255,255,0.06)
 * dark — so used alone it would inherit whatever sits beneath and defeat the
 * point of painting. Over the card it resolves to #2e2e2e in the light theme
 * and #373737 in the dark one. Both dark, which is why one ramp serves both.
 *
 * Targeted through `:deep(pre)` rather than by class. The markdown branch emits
 * its <pre> through v-html, and v-html content does NOT carry the scoped-style
 * data attribute — so a plain `.asp-content__code` selector styles the
 * `type="code"` block (real template, scoped) and silently misses every fenced
 * block inside rendered markdown. Matching the element from the scoped root
 * covers both branches.
 */
.asp-content :deep(pre) {
  overflow-x: auto;
  margin: 0;
  padding: var(--space-sm) var(--space-md);
  background-color: var(--surface-card);
  background-image: linear-gradient(var(--surface-card-inner), var(--surface-card-inner));
  border-radius: var(--radius-md);
  color: var(--text-on-dark);
  font-family: var(--font-family-mono);
  font-size: var(--text-sm);
  line-height: var(--font-line-height-normal);
  /* Verbatim: raw source keeps its indentation and its line breaks. Reflowing
     it is defect #2 of this component's filing. */
  white-space: pre;
  tab-size: 4;
}

/* A block's `code` child must not also take the inline chip treatment — that
   double-tints it. Same for the inline wrap rule above: a fenced block keeps
   its horizontal-scroll affordance, not a reflow. */
.asp-content__prose :deep(pre code) {
  padding: 0;
  background: none;
  border-radius: 0;
  font-size: inherit;
  overflow-wrap: normal;
}
/* #15330: the block itself declines the prose's `break-word` too, so the rule
   holds whatever `white-space` a consumer gives a `pre`. */
.asp-content__prose :deep(pre) {
  overflow-wrap: normal;
}

/*
 * Highlight ramp — DS tokens, NOT a vendored highlight.js stylesheet.
 *
 * Per spec amendment #2382 comment 9767: a stock theme ships a palette tuned
 * for ITS OWN background, so dropping one in overrides token ink with colours
 * chosen against a different surface entirely. These are re-mapped onto DS
 * tokens instead.
 *
 * Every colour below was measured against BOTH resolved code surfaces
 * (#2e2e2e light-theme, #373737 dark-theme) and clears WCAG-AA 4.5:1:
 *
 *   #ffffff  --text-on-dark      13.58 / 11.90   base ink
 *   #ffd54f  --brand-primary-300  9.62 /  8.44   keyword
 *   #f0e442  --chart-series-7    10.27 /  9.00   string
 *   #ffb300  --brand-primary      7.57 /  6.63   type, attr
 *   #82b1ff  --brand-accent-300   6.26 /  5.49   title, function
 *   #56b4e9  --chart-series-6     5.89 /  5.16   number, literal
 *   currentColor @ 60%            5.91 /  5.43   comment
 *
 * Four tokens were REJECTED by that measurement and must not be added here:
 * --chart-series-3 #009e73 (3.97/3.48), --chart-series-5 #cc79a7 (4.44/3.89),
 * --chart-series-4 #d55e00 (3.51/3.08), --chart-series-9 #6c757d (2.90/2.54).
 * The green one is the trap — "strings are green" is the reflex, and it is the
 * single largest token class in a highlighted body.
 *
 * Syntax colour is not the sole carrier of meaning (the code reads correctly
 * uncoloured), so WCAG 1.4.1 is satisfied structurally — but the ramp is held
 * to AA anyway, because a token class one cannot read is worse than no ramp.
 */
.asp-content :deep(.hljs-keyword),
.asp-content :deep(.hljs-selector-tag),
.asp-content :deep(.hljs-built_in),
.asp-content :deep(.hljs-section) {
  color: var(--brand-primary-300);
}

.asp-content :deep(.hljs-string),
.asp-content :deep(.hljs-regexp),
.asp-content :deep(.hljs-char),
.asp-content :deep(.hljs-addition) {
  color: var(--chart-series-7);
}

.asp-content :deep(.hljs-title),
.asp-content :deep(.hljs-title.function_),
.asp-content :deep(.hljs-name),
.asp-content :deep(.hljs-link) {
  color: var(--brand-accent-300);
}

.asp-content :deep(.hljs-number),
.asp-content :deep(.hljs-literal),
.asp-content :deep(.hljs-symbol),
.asp-content :deep(.hljs-bullet) {
  color: var(--chart-series-6);
}

.asp-content :deep(.hljs-type),
.asp-content :deep(.hljs-class .hljs-title),
.asp-content :deep(.hljs-attr),
.asp-content :deep(.hljs-attribute),
.asp-content :deep(.hljs-variable),
.asp-content :deep(.hljs-meta),
.asp-content :deep(.hljs-property) {
  color: var(--brand-primary);
}

.asp-content :deep(.hljs-comment),
.asp-content :deep(.hljs-quote) {
  color: color-mix(in srgb, currentColor 60%, transparent);
  font-style: italic;
}

/* A deletion line must not read as a string. Red is unavailable at AA on this
   surface (--chart-series-4 measures 3.51), so the deletion is carried by
   weight and a dimmed ink instead of by hue. */
.asp-content :deep(.hljs-deletion) {
  color: color-mix(in srgb, currentColor 70%, transparent);
  text-decoration: line-through;
}

.asp-content :deep(.hljs-emphasis) {
  font-style: italic;
}
.asp-content :deep(.hljs-strong) {
  font-weight: var(--font-weight-bold);
}

/* --- mobile-first --------------------------------------------------------- */
/* Base is the narrow case. Roomier padding only once there is room for it.
   768px is SHELL_BREAKPOINT_PX (useMobile.js), the shell's one bound (§3.119). */
@media (min-width: 768px) {
  .asp-content :deep(pre) {
    padding: var(--space-md) var(--space-lg);
  }
}
</style>
