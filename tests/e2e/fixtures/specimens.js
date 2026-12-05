// The component specimens the contrast probe measures, and the surfaces it
// measures them on. Shared by the real matrix and the known-bad fixture so the
// two cannot drift apart — a known-bad fixture that tests different markup
// than the real one proves nothing about the real one.
import { h, nextTick, ref } from 'vue'
import * as DS from '../../../src/index.js'

const COLUMNS = [
  { key: 'name', label: 'Name' },
  { key: 'n', label: 'Count', align: 'right' },
]
const ROWS = [
  { name: 'alpha', n: 1 },
  { name: 'beta', n: 22 },
]

const SELECT_OPTIONS = [
  { value: 'a', label: 'option a' },
  { value: 'b', label: 'option b' },
  { value: 'c', label: 'option c', disabled: true },
]

/** One block of every text-rendering component in the library. */
export const specimens = () => [
  h(DS.AspDataTable, { columns: COLUMNS, rows: ROWS, caption: 'table caption' }),
  h(DS.AspBadge, { status: 'positive' }, () => 'status'),
  h(DS.AspBadge, { variant: 'chip' }, () => 'chip'),
  h(DS.AspBadge, { variant: 'filter' }, () => 'filter'),
  h(DS.AspBadge, { variant: 'chip', removable: true }, () => 'removable chip'),
  h(DS.AspBadge, { variant: 'dot', status: 'caution' }, () => 'dot label'),
  h(DS.AspButton, { variant: 'primary' }, () => 'primary'),
  h(DS.AspButton, { variant: 'secondary' }, () => 'secondary'),
  h(DS.AspButton, { variant: 'ghost' }, () => 'ghost'),
  // #7969: destructive was missing here, so the AA sweep never measured its
  // label -- it shipped at 3.59:1 (white on the --feedback-error mark fill).
  h(DS.AspButton, { variant: 'destructive' }, () => 'destructive'),
  h(DS.AspInput, { label: 'field label', modelValue: 'typed value' }),
  h(DS.AspTextarea, { label: 'textarea label', modelValue: 'typed value' }),
  h(DS.AspSelect, { label: 'select label', modelValue: 'a', options: SELECT_OPTIONS }),
  h(DS.AspCheckbox, { label: 'checkbox unchecked', modelValue: false }),
  h(DS.AspCheckbox, { label: 'checkbox checked', modelValue: true }),
  h(DS.AspCheckbox, { label: 'checkbox mixed', modelValue: false, indeterminate: true }),
  h(DS.AspEmptyState, { heading: 'empty heading', message: 'empty message' }),
  h(DS.AspBackButton),
  h(DS.AspTimeSince, { datetime: '2026-07-19T11:58:00.000Z', now: Date.parse('2026-07-19T12:00:00.000Z') }),
  h(DS.AspHeading, { level: 2 }, () => 'heading inherit'),
  h(DS.AspHeading, { level: 3, color: 'body' }, () => 'heading body'),
  h(DS.AspHeading, { level: 3, color: 'muted' }, () => 'heading muted'),
  // Prose carries the risky bits: an inline-code chip (tinted background) and a
  // link whose ink is derived rather than raw --text-hint. Both are measured on
  // every surface, which is the only way the derivation is actually checked.
  h(DS.AspList, { variant: 'interactive', ariaLabel: 'specimen list' }, () => [
    h(DS.AspListItem, { label: 'list row', meta: '2m ago' }),
    h(DS.AspListItem, { label: 'active row', meta: '5m ago', active: true }),
    h(DS.AspListItem, { label: 'disabled row', meta: 'never', disabled: true }),
  ]),
  h(DS.AspProse, null, () => [
    h('p', null, [
      'prose body copy with ',
      h('code', null, 'inline code'),
      ' and ',
      h('a', { href: '#' }, 'a link'),
      '.',
    ]),
    h('blockquote', null, 'quoted prose'),
  ]),
]

/**
 * Every surface a consumer can drop those into. `card-default` is the one that
 * matters most: AspCard's surface is DARK even in the light theme, which is the
 * polarity inversion behind the whole #2415 defect family.
 */
export const surfaces = () => [
  h('div', { class: 'probe-surface', 'data-surface': 'page' }, specimens()),
  h(DS.AspCard, { 'data-surface': 'card-default' }, () => specimens()),
  h(DS.AspCard, { variant: 'elevated', 'data-surface': 'card-elevated' }, () => specimens()),
  h(DS.AspCard, { variant: 'ghost', 'data-surface': 'card-ghost' }, () => specimens()),
  h('div', { class: 'probe-surface probe-surface--elevated', 'data-surface': 'surface-elevated' }, specimens()),
  // The sanctioned worst-case LIGHT-THEME surface: the real browse-list tint
  // (#3387), darker than the canonical --surface-page. --text-muted passed the
  // matrix for years measuring only the canonical page (4.77:1 at 80%) while
  // failing here (4.38:1) -- the suite's SURFACES were narrower than the app's,
  // not its specimens. Carries only the muted-text specimens (§3.65, #3402):
  // this row exists to pin the muted-token AA floor, not to re-run the whole
  // matrix on a fourth backdrop.
  //
  // Light-theme only, deliberately: #d7d7d7 is the browse view's actual
  // composited chrome-plus-page background in the light theme and has no dark
  // analogue (the dark theme never paints a light-grey surface). Running this
  // probe unconditionally hardcoded a light hex into the dark pass and produced
  // a nonsense ~1:1 reading (light ink over a "surface" the dark theme cannot
  // produce) instead of a real regression. The token is theme-agnostic by
  // construction (no dark override, see tokens/base.json), so the dark pass's
  // existing `page` / `surface-elevated` rows already cover it.
  ...(document.documentElement.getAttribute('data-theme') === 'dark'
    ? []
    : [
        h('div', { class: 'probe-surface probe-surface--tinted', 'data-surface': 'page-tinted' }, [
          h(DS.AspList, { variant: 'interactive', ariaLabel: 'tinted specimen list' }, () => [
            h(DS.AspListItem, { label: 'list row', meta: '2m ago' }),
          ]),
          h(DS.AspTimeSince, { datetime: '2026-07-19T11:58:00.000Z', now: Date.parse('2026-07-19T12:00:00.000Z') }),
        ]),
      ]),
]

/**
 * A pre-opened AspSelect. The panel is a distinct surface (--surface-card,
 * dark even in the light theme) that no closed specimen reaches, so without
 * this the component could ship with invisible option text and the matrix
 * would still be green. Rendered on the page surface and inside a default
 * card, since the panel must be legible regardless of what it opens over.
 */
/**
 * The signature amber card heading. Scoped to card surfaces on purpose: amber
 * is 5.60:1 on --surface-card and 1.41:1 on the light page (#2419), and the
 * design only ever puts it on a card. Measuring it on the page surface would
 * assert a defect the library does not ship.
 */
export const cardHeadings = () => [
  h(DS.AspCard, { 'data-surface': 'card-amber-heading' }, () => [
    h(DS.AspHeading, { level: 2, color: 'heading' }, () => 'signature amber heading'),
  ]),
]

/**
 * The setter-resolved feedback TEXT token on its worst sanctioned surface
 * (#5343, design ruling c30226): --feedback-error-text-on-dark is error text
 * for dark setters, and the light theme's --surface-card (#424242) is the
 * tightest of them. Scoped to the card on purpose — like the amber heading,
 * the token is never sanctioned for the light page, so measuring it there
 * would assert a defect the library does not ship. This row is the §3.65
 * teeth: it reads 3.98:1 (fails the sweep) if the probe is ever pointed at
 * the MARK token --feedback-error-on-dark, and a text probe must never be
 * satisfied by re-flooring that mark token.
 */
export const feedbackTextOnCard = () => [
  h(DS.AspCard, { 'data-surface': 'card-feedback-error-text' }, () => [
    h('p', { style: { color: 'var(--feedback-error-text-on-dark)', margin: 0 } }, 'error text on card'),
  ]),
  // Its warning sibling (system_3 #13540, design ack c85037), on the same
  // setter. The mark token --feedback-warning-on-dark has the same value today;
  // this row holds the TEXT token to 4.5 whatever the mark later does.
  h(DS.AspCard, { 'data-surface': 'card-feedback-warning-text' }, () => [
    h('p', { style: { color: 'var(--feedback-warning-text-on-dark)', margin: 0 } }, 'warning text on card'),
  ]),
]

/**
 * The §3.131 series TEXT tokens (system_3 #9939/#9941) on their worst
 * sanctioned setter, the card (#424242), as TEXT-role rows. Kept apart from the
 * series MARK tokens on purpose (§3.108): a 4.5 probe pointed at
 * --chart-series-2-on-dark (#4a9bc8, 3.26:1 here) would fail, and the fix for
 * that is this text sibling, never re-flooring the mark.
 */
export const chartSeriesTextOnCard = () => [
  h(DS.AspCard, { 'data-surface': 'card-chart-series-text' }, () => [
    h('p', { style: { color: 'var(--chart-series-1-text-on-dark)', margin: 0 } }, 'series 1 text on card'),
    h('p', { style: { color: 'var(--chart-series-2-text-on-dark)', margin: 0 } }, 'series 2 text on card'),
  ]),
]

/**
 * The chat surface, on both the light page and inside a card.
 *
 * Rendering it on TWO backdrops is the whole point rather than duplication: the
 * area declares its own opaque surface, so both instances must measure
 * IDENTICALLY. If a future change lets ambient paint leak through, the two
 * surfaces diverge and one of them drops below AA -- which is the #2417 alpha
 * mechanism, and the reason the own bubble is not --brand-primary-alpha.
 *
 * Every state amendment #9766 lists is reachable here: both bubble variants,
 * over the area's real backdrop, in whichever theme the fixture was loaded in,
 * with a muted timestamp inside each. States the suite cannot reach are green
 * by construction, so the sender tags and timestamps are populated on purpose.
 */
const CHAT_TRANSCRIPT = [
  { id: 't1', created_at: '2026-07-19T10:00:00Z', kind: 'agent', sender: 'engineer', body: 'agent bubble body', timestamp: '10:00' },
  { id: 't2', created_at: '2026-07-19T10:02:00Z', kind: 'tool', sender: 'bash', body: 'tool bubble body', timestamp: '10:02' },
  { id: 't3', created_at: '2026-07-19T10:04:00Z', kind: 'system', sender: 'system', body: 'system bubble body', timestamp: '10:04' },
]
const CHAT_COMMENTS = [
  { id: 'c1', created_at: '2026-07-19T10:01:00Z', kind: 'operator', sender: 'operator', body: 'own bubble body', timestamp: '10:01' },
  { id: 'c2', created_at: '2026-07-19T10:03:00Z', kind: 'user', sender: 'operator', body: 'second own bubble', timestamp: '10:03' },
]
const CHAT_FILTERS = [
  { value: 'agent', label: 'conversation prose' },
  { value: 'tool', label: 'tool-calls' },
]

const chatArea = (extra = {}) =>
  h(DS.AspChatArea, {
    messages: CHAT_TRANSCRIPT,
    comments: CHAT_COMMENTS,
    filterOptions: CHAT_FILTERS,
    modelValue: 'composer text',
    ...extra,
  })

export const chatSurfaces = () => [
  h('div', { class: 'probe-surface', 'data-surface': 'chat-on-page' }, [chatArea()]),
  h(DS.AspCard, { 'data-surface': 'chat-on-card' }, () => [chatArea()]),
  // The empty state is a distinct surface: AspEmptyState's ink lands on the
  // area's dark stream rather than on the ambient page, and nothing else here
  // reaches it.
  h('div', { class: 'probe-surface', 'data-surface': 'chat-empty' }, [
    chatArea({ messages: [], comments: [] }),
  ]),
]

export const openPanels = () => [
  h('div', { class: 'probe-surface', 'data-surface': 'page-select-open' }, [
    h(DS.AspSelect, { label: 'open on page', modelValue: 'a', options: SELECT_OPTIONS, ref: 'openA' }),
  ]),
  h(DS.AspCard, { 'data-surface': 'card-select-open' }, () => [
    h(DS.AspSelect, { label: 'open on card', modelValue: 'b', options: SELECT_OPTIONS }),
  ]),
]

/**
 * A closed AspModal plus its trigger. Like the select panel, the modal's panel
 * is a surface no other specimen reaches (--surface-card, dark in both themes),
 * and it teleports to <body> so it is measured wherever it is authored.
 *
 * It stays CLOSED until the spec clicks the trigger, and the spec does that
 * last: an open modal's scrim is fixed inset-0 at z-index 1000, so it would
 * intercept the clicks and hovers the earlier passes depend on. A component
 * that silently disables another pass of the same suite is worse than one that
 * is not measured at all.
 */
const modalSpecimen = () => ({
  setup() {
    const open = ref(false)

    // Tagged imperatively rather than by passing `data-surface` as a prop: the
    // component's root is a Teleport, and relying on attribute fallthrough
    // through one is a guess about Vue internals that the probe's attribution
    // would silently depend on. The scrim is the panel's parent in <body>, so
    // tagging it is what `surfaceOf` walks up to find.
    const tag = () =>
      nextTick(() => document.querySelector('.modal__scrim')?.setAttribute('data-surface', 'modal'))

    return () => [
      h(
        'button',
        {
          id: 'probe-open-modal',
          type: 'button',
          onClick: () => {
            open.value = true
            tag()
          },
        },
        'open modal'
      ),
      h(
        DS.AspModal,
        { open: open.value, 'onUpdate:open': (v) => (open.value = v), title: 'modal title' },
        {
          default: () => [
            h('p', null, 'modal body text'),
            h(DS.AspInput, { label: 'modal field label', modelValue: 'typed value' }),
          ],
          footer: () => [
            h(DS.AspButton, { variant: 'ghost' }, () => 'cancel'),
            h(DS.AspButton, { variant: 'primary' }, () => 'confirm'),
          ],
        }
      ),
    ]
  },
})

export const shell = (extra = []) =>
  h(DS.AspAppShell, {}, {
    sidebar: () => [h(DS.AspSidebarLink, { to: '#', label: 'Sidebar link', icon: '◱', badge: '3' })],
    default: () =>
      h('div', { class: 'probe-root' }, [
        ...surfaces(),
        ...cardHeadings(),
        ...feedbackTextOnCard(),
        ...chartSeriesTextOnCard(),
        ...chatSurfaces(),
        ...openPanels(),
        h(modalSpecimen()),
        ...extra,
      ]),
  })

export const injectProbeCss = () => {
  const st = document.createElement('style')
  // Every surface that OPENS A PANEL reserves room below itself for it.
  //
  // These panels are absolutely positioned, up to 15rem tall, and drop downward
  // out of flow — so without the reservation each one lands on the surface that
  // follows it and swallows that surface's pointer events. The spec opens the
  // panels first and hovers afterwards, and `subAaSites` wraps its hovers in
  // `.catch()`, so an intercepted hover does not fail loudly: it burns the
  // full actionability timeout and the whole test dies as a timeout that looks
  // nothing like a contrast defect. That is exactly how the select panel took
  // out the surface below it — twice, once on the click and once on the hover,
  // having been diagnosed as a slow probe the first time.
  //
  // Reserving the space is what makes the sweep order-independent. The
  // alternative — sequencing the opens so each panel lands on something
  // harmless — encodes the surface order into the spec and breaks silently the
  // next time a component is inserted between two of them.
  //
  // Selector is `.probe-root [data-surface]` rather than a class so it outranks
  // AspCard's own `.card--padding-md` padding, which the card surfaces set.
  st.textContent = `.probe-root{display:flex;flex-direction:column;gap:24px;padding:16px}
.probe-surface{padding:16px;background:var(--surface-page)}
.probe-surface--elevated{background:var(--surface-elevated)}
.probe-surface--tinted{background:#d7d7d7}
.probe-root [data-surface$="-select-open"]{padding-bottom:16rem}`
  document.head.appendChild(st)
}
