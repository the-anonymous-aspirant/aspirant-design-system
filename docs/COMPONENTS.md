# Components — v0 (10 core)

Priority: cover ~80% of current `aspirant-client` surface + the shapes needed to redesign one full surface end-to-end. Each has a light + dark variant, mobile-first, and a Histoire story.

Naming: `Asp*` prefix (e.g. `AspCard`, `AspButton`).

## Consuming

The Vite lib build ships the component styles as a **separate** stylesheet (they
are not injected by the JS bundle). A consumer needs three imports, once, at its
entry point:

```js
import '@aspirant/design-system/tokens.css'  // design tokens (:root custom props)
import '@aspirant/design-system/styles.css'  // component styles (.card, .sidebar, …)
import { AspCard, AspButton } from '@aspirant/design-system'
```

Importing the components without `styles.css` renders them structurally correct
but unstyled — this mirrors `vuetify/styles` / element-plus. (Discovered in the
aspirant-client AspCard dogfood, system_3 #1979.)

## The 10

### 1. `AspIcon`

Hand-drawn SVG wrapper. Consumes icons from `aspirant-icon-pipeline` (separate repo). Sizing tokens (`sm`/`md`/`lg`), stroke-vs-fill mode, dark-mode inversion strategy pluggable per icon (light stroke invert vs. dark-ink-on-light-card).

Props: `name`, `size`, `variant` (functional | illustrative), `label` (a11y).

### 2. `AspCard`

Signature component — dark surface (`#424242`) on light page, amber heading color, subtle amber border. Slotted header/body/footer. Handles the "inner surface" nesting pattern from `--surface-card-inner`.

Props: `variant` (default | elevated | ghost), `padding`, `interactive` (bool for hover state).

Reference: `aspirant-client/src/components/ApplicationCard.vue`, `ApiCard.vue`.

### 3. `AspButton`

Replaces plain `<button>` in aspirant-client + `<v-btn>` in MessageBoardView. Consistent focus ring, amber-hover border, disabled state.

Props: `variant` (primary | secondary | ghost | destructive | **link**), `size` (sm | md | lg | **icon**), `loading`, `disabled`, `icon-left`, `icon-right`. Slot: default (label, or the glyph in icon mode).

`size="sm"` carries a 24 × 24px minimum (§3.99 Tier 1, §3.119; system_3 #9139): padding alone made it 23.59px tall (#9104 B3-3). Its padding and font size are unchanged. md and lg clear 24px on padding.

`size="icon"` (§3.89) is a fixed **square** ≥44×44px hit target for a glyph-only button — the box does not grow with content (§3.23 rule-4), the `.btn__label` wrapper is suppressed, and `iconLeft`/`iconRight` are inert. The glyph rides the default slot. An **accessible name is required**: pass `aria-label` (or `aria-labelledby`); omit it and the component emits a dev-mode `console.warn`. Composes with every variant (toolbar/close glyphs → `ghost`; delete/× → `destructive`). Colour swatches and the back-chevron stay bespoke / `AspBackButton`.

`variant="link"` (§3.97) is an **unboxed inline text-link** that is still a real `<button>` (an action, not navigation — never an `<a>`). It draws **no box in any state**: zero padding, no border, no background at rest _or_ hover, no border-radius, no min-height box, so it reads as a word inside a run of text rather than a pill. `font: inherit` sizes it from the ambient run (**`size` is inert** for this variant's box — a consumer need not pass it), and `color: inherit` means the ink **follows the setter** (§3.18): the consumer's ambient/call-site `color` decides it (e.g. `--text-muted` for NodeDetailPanel's edit/delete, `--brand-primary` for ValuationStatement's "+ add"), never a hardcoded brand. `text-decoration: underline` at rest is the non-colour affordance (§3.29–§3.31 / §3.72); hover thickens the underline instead of adding a fill. It keeps the shared `--shadow-focus` focus ring and `:disabled` (opacity + `not-allowed`) semantics. `iconLeft`/`iconRight` still render inline (the "+ " can be label text or an inline icon). Amends §3.89's "NO link/text variant" clause; a true navigation link is a different primitive (§3.24), out of scope.

Loading state: spinner or skeleton — decide during implementation.

### 3b. `AspSegmented` — ✅ shipped (§3.89)

Single-select strip primitive (tab / mode / filter toggle) for a small, fixed set of mutually-exclusive choices. Selection is a **declared single-select state**, not a variant-flip of `AspButton` — unselected members stay calm, the selected one carries a subtle token-backed emphasis (a `currentColor`-mix fill + a thin `--brand-primary` underline), so the accent budget stays honest (§1).

Props: `options` (`[{ value, label, disabled?, icon?, controls?, attrs? }]`), `modelValue` (v-model — the selected `value`), `size` (`sm` | `md`), `as` (`radiogroup` default | `tabs`), `ariaLabel`, `disabled` (whole group). Emits `update:modelValue`.

Two per-option seams (§3.94, #4562), both additive: **`attrs`** is an object of DOM attributes spread onto the member `<button>` — a `data-test` hook, an `id`, a `title`, `aria-describedby`. It carries no paint opinion and is bound first, so the DS-owned attributes (`type`, `role`, `aria-checked`/`aria-selected`/`aria-controls`, `tabindex`, `disabled`, the click/keydown handlers) are reserved and win over a colliding key; `class` merges additively (a layout/test hook, not a seam to restyle selection). **`icon`** is a closed typed descriptor `string | { src, fallback? }`: a glyph string renders as text (unchanged); the object form renders a *decorative* `<img alt="" aria-hidden="true">` in the same icon position, sized in `em` so it tracks the member's font size, showing `fallback` until the image loads and again if it errors (§1.4). In both forms `label` is the member's sole accessible name. There is deliberately **no** per-option content slot (§3.94 rejects it, as §3.88 rejected `rowClass`).

The `as` prop declares which a11y pattern the strip is: `radiogroup` (`role=radiogroup` + members `role=radio`/`aria-checked`) for a filter/mode that switches no named panel; `tabs` (`role=tablist` + `role=tab`/`aria-selected` + `aria-controls` from `option.controls`) only where a real `tabpanel` exists. Keyboard: roving tabindex (one tab-stop for the group), arrow keys move focus **and** selection (skipping disabled members), Home/End, Space/Enter. Ink is `inherit`/`currentColor`-relative (§3.18), so the strip composites on the light page and the dark card alike.

### 4. `AspSidebar` + `AspSidebarLink`

Fixed left sidebar with mobile collapse. Handles the hamburger toggle + overlay pattern already in `App.vue`. Mobile-first: full-height overlay on small screens, fixed rail on desktop.

Props (Sidebar): `collapsed`, `width`, `hideOnMobile`. Slots: header, links, footer.
Props (SidebarLink): `to`, `icon`, `label`, `badge`.

**Collapsed rail** (§3.119 R6, system_3 #9138). `AspSidebar` provides its rail state. In a
collapsed rail, where the label is hidden, each `AspSidebarLink` shows its label in an
`AspTooltip` to the right, on hover and keyboard focus, and carries it as `aria-label`, so the
accessible name is unchanged. A consumer no longer passes `title`. An expanded link renders as
before.

**Desktop column** (§3.12, system_3 #15316). From 768px up the sidebar is a viewport-tall
column (`height: 100dvh`, sticky at the top) that stays in view on a long page. The links
scroll inside it, and the collapse chevron sits in a band below them that the list cannot
reach. Exactly one rule separates the list from that band: the `footer` slot's top border
when the slot is shown, otherwise the band's own.

Reference: `aspirant-client/src/components/sidebar/Sidebar.vue`, `SidebarLink.vue`.

### 5. `AspInput` — built

Text input replacing `<v-text-field>`. Label + hint + error states. Control height is 34px (the §3.10 filter-row canon), overridable per call site via `--asp-input-height`.

Props: `modelValue` (v-model), `label`, `labelHint`, `hint`, `error`, `type` (text | search | number | password | email | tel | url), `placeholder`, `required`, `disabled`. Emits `update:modelValue`. Unrecognised attributes (`autocomplete`, `@blur`, …) fall through to the inner `<input>`, not the wrapper.

`labelHint` (#9927) is an opt-in hover/focus explanation shown next to the label via `AspTooltip` — a "what is this field" affordance, distinct from `hint`'s always-visible guidance line below the control. Omitted, no trigger renders and nothing else changes.

Exposes `focus()`, `select()`, and `el` (the inner `<input>`) to a caller holding a template ref. A `ref` on a component yields the *instance*, so without the exposure `x.focus()` is `undefined` and an open-and-type affordance — inline rename, inline create — degrades in the one way a test suite does not catch: the field still renders, still binds, still submits, and the caret never arrives. `tests/e2e/input.spec.js` asserts it through the same `ref` a consumer uses.

The accepted `type` set is a **closed allowlist** of the single-line text-entry family (§3.85) — never an open string. Each of the seven renders in the identical box and differs only in what the browser does with the keystrokes: masking, `inputmode`, the soft keyboard, autofill. A form mixing a text field with a password or an email field is the common case (a login, a profile) and needs all its fields on one contract, or the DS-styled field sits visibly apart from its native siblings. `type="email"` and `type="password"` are also an a11y *gain* — the right soft keyboard, real masking, password-manager integration.

**Out of contract, deliberately:** `date` / `time` / `datetime-local` / `month` / `week`, `color`, `range`, `file`, `checkbox`, `radio`, and `submit` / `reset` / `button`. Each summons native chrome this component's box does not govern, so admitting one would render a mismatched widget inside a control that claims to be a text field. Reach for a dedicated component instead: `AspCheckbox` for a checkbox, and `AspDateInput` (§24) for `date` and `datetime-local`; the rest do not exist yet. Autocomplete tokens (`autocomplete="current-password"`, `"email"`) are the caller's to set through the `$attrs` fall-through and are never hardcoded here.

`error` takes a string (rendered as the message) or a bare `true` (styles the field invalid with no message, for callers that surface the text elsewhere). An error supersedes a hint — only one message line shows at a time. The `search` type renders a leading `AspIcon`.

Focus indicator: `--shadow-focus` (#5a94ff) measures 2.80:1 against `--surface-elevated` and 2.32:1 against `--surface-page`, both under the 3:1 WCAG 1.4.11 non-text minimum. The control therefore pairs the ring with a `--text-on-light` border so the composite indicator has an AA-passing edge in both themes. **The shared token is still sub-AA for every other component that uses it alone** — worth a follow-up at the token layer.

Multi-line entry is `AspTextarea` (§22) — extracted from `AspComposer` (system_3 #3677), it mirrors this component's contract.

### 6. `AspList` + `AspListItem` — ✅ shipped

Replaces `<v-list>` on MessageBoardView. Vertical stack with divider option, hover states,
optional leading icon and trailing meta.

`variant` and `spacing` are **provided down** rather than repeated on each item: every item
in a list shares them by definition, so a per-item prop would just be a per-call-site
opportunity to make them inconsistent.

An interactive row is a real `<button>` inside the `<li>`, not an `<li>` carrying `tabindex`
and a keydown handler. `AspDataTable` does the latter because a `<tr>` cannot contain a
row-spanning button without breaking table semantics; a list has no such constraint, so it
gets the element that already has Enter *and* Space, the right implicit role, and real
`disabled` semantics. The `<li>` stays a listitem either way.

Selection is an amber inset bar plus weight, **not** a background tint, and pairs with
`aria-current` so it is not colour-only. Amber behind text is the #2419 trap. A neutral tint
was no safer: the first version used `currentColor 6%` and the contrast matrix measured the
row's muted meta at 4.49:1 — under AA by a hundredth, because `--text-muted` is already 80%
of the ink and has no margin to spend.

Hover tints from `currentColor` rather than `--surface-card-inner`, for the reason recorded
in §10 — that token is a white wash that lightens every surface, including light ones.

**Menu mode** (§3.98). `as="menu"` on the list declares the ARIA pattern — a semantic axis
orthogonal to `variant` (the visual one): a menu is `variant="interactive"` + `as="menu"`, the
same way `AspSegmented`'s `as` sits beside its `size`. It renders `<ul role="menu">`, and — via
the same `aspListContext` the list already provides — each item coordinates its own roles: the
`<li>` becomes `role="none"` (a listitem may not remain inside a `role="menu"`) and the
interactive inner `<button>` becomes `role="menuitem"`. The consumer cannot mis-wire it, which
is the point of a declared mode over a loose `role` prop. `as="list"` (default) is unchanged.
The menu **trigger** pairing (`aria-haspopup`/`aria-expanded`) is the consumer's `AspButton`, out
of scope here.

**Attr forwarding** (§3.94/#4450, second component). `AspListItem` sets `inheritAttrs: false`
and binds `$attrs` onto the interactive inner control, so a consumer's `data-*`, a finer `aria-*`
(e.g. `aria-haspopup` on a submenu item), or an `id` land on the `<button>`, not the `<li>`. The
DS-owned bindings are reserved and win over any colliding fall-through: `type`, `disabled`,
`aria-current`, the coordinated `role`, `class` (merges additively), and the click handler.

Props (List): `variant` (`default` | `divided` | `interactive`), `spacing` (`sm` | `md` |
`lg`), `as` (`list` default | `menu`), `ariaLabel`.
Props (Item): `icon` (registry name or raw glyph), `label`, `meta`, `active`, `disabled`.
Slots (Item): default (overrides `label`). Emits: `click`.

### 7. `AspChart` — ✅ shipped

Chart.js v4 wrapper — pre-configures series colors from the `--chart-series-1..10` palette tokens, axes from `--text-muted`, grid from `--border-subtle`, a dark-card tooltip, and a `data-theme` dark swap (re-themes via a `MutationObserver` on the root, no prop toggle). Not a full charting library, just a themed shell. `chart.js` is an **optional peer dependency** — the consuming app installs it.

**Updates (system_3 #14486).** A change to `data` alone updates the existing chart in place, with no animation (`chart.update('none')`): the bars or points move to their new values in one frame and keep the palette theming a rebuild would give them. A chart that re-reads on a timer is a live reading, and its caption already states the new values, so neither an entrance replay nor a tween may draw anything else. Any other change rebuilds the chart, as before: `type`, `options`, `height`, `plugins`, and a theme flip. First paint still plays Chart.js's entrance, unless `prefers-reduced-motion` is set or the consumer passes `animation: false`.

**The sparkline's tooltip is a DOM node (system_3 #14524).** `AspBarChart`'s `sparkline` variant is 48px tall, and a tooltip painted on that canvas was cut off: a paired card lost its second series line. The variant now turns the canvas tooltip off and draws the same lines (`x:`, then one line per series) through Chart.js's `plugins.tooltip.external` hook.
- **The node:** one per chart, fixed on `<body>` at `--z-index-tooltip`, so it runs past the canvas and the card and sits above neighbouring cards. It is removed when the chart unmounts.
- **Paint:** the canvas tooltip's tokens: `--surface-card` ground, derived ink, 1px axis-line border, 10px padding, 8px corners, the chart font.
- **Place:** above the hovered point, or below it when there is no room above. It is clamped 8px inside the viewport, so it never adds a sideways scroll.
- **Pointer and visibility:**
  - `pointer-events: none`, so a click on a linked card still navigates.
  - It is `aria-hidden`: the canvas's name and the card's caption carry the figures.
  - It shows only under `(hover: hover)`. It hides on pointer leave, on any scroll, and whenever its chart is destroyed: an `options`, `height` or `plugins` change, or a theme flip, rebuilds the chart (system_3 #14540).
- **Not changed:** `regular` and `compact` keep the canvas tooltip.

Props: `type` (line | bar | pie | doughnut | scatter), `data`, `options` (deep-merged over defaults), `height` (number px or CSS length), `ariaLabel` (canvas `role="img"` text alternative).

Datasets that omit their own colors are auto-assigned from the palette (by dataset for cartesian charts, by slice for pie/doughnut). Respects `prefers-reduced-motion`.

Legend words wear their series' colour (§3.131): when the legend's items carry two or more distinct stroke colours, each label's ink is `deriveInk(<series colour>, <the surface the chart paints on>, 4.5)`, so the word naming a line reads as that line and still clears the text floor (on the light page warning orange turns brownish; the swatch keeps the bright hue). One item, a single shared colour, or a colour that does not parse keeps the neutral legend ink, and a consumer that sets `plugins.legend.labels.color` keeps theirs. Pie and doughnut slices share one stroke (`--surface-card`), so their legends stay neutral. For DOM text that names a series on a dark setter, use `--chart-series-1-text-on-dark` / `--chart-series-2-text-on-dark`, never the 3:1 mark tokens.

Reference: `aspirant-client/src/components/RangeChart.vue` for the current shape.

### 8. `AspModal` — ✅ shipped

Overlay dialog for create-task, edit and confirm flows. Focus-trap, escape-to-close,
optional click-outside-to-close, ref-counted body scroll-lock. Mobile is a
full-screen sheet, and that is the **base** style — the sized, centred, rounded
dialog appears from the `md` breakpoint up via `min-width`, per the mobile-first
rule.

**Teleported to `<body>`.** A dialog authored inside a card or any ancestor with
`overflow: hidden`, `transform` or `filter` would be clipped or positioned
against that ancestor rather than the viewport, and its call sites are exactly
that shape.

**Surface.** The panel sets `--surface-card` — dark even in the light theme — so
it sets the paired ink (`--text-on-dark`) rather than inheriting the ambient one;
the title takes the same amber as `AspCard`. Children inherit from the panel.
This is the #2415 distinction: a component that sets a background must set the
ink with it.

The scrim uses the new `--surface-scrim` token, which is the literal
`AspSidebar`'s mobile overlay had hardcoded; the sidebar now reads the token
too, at the same value.

**Side sheet (`placement="end"`).** The default `placement="center"` is the
centred dialog. `placement="end"` is an edge-anchored, full-height side sheet at
the inline-end edge — the shape a detail panel or inspector wants (NodeDetailPanel,
run forensics). It is still a **modal** dialog: focus-trapped, scrimmed,
Esc-closable, body-scroll-locked — everything above is inherited, only the anchor
and the entry motion change. `size` keeps its meaning and sets the sheet's **width**
(`max-inline-size`: sm/md/lg = 24/34/48rem); the sheet is full-height (`100dvh`) and
square-cornered. The geometry applies from the `md` breakpoint up; below it every
placement is the full-screen sheet already described. Anchoring is direction-aware
(logical flex, no hardcoded `right`), so under `dir="rtl"` the sheet anchors to —
and slides in from — the left. The entry is a slide from the anchored edge with a
scrim fade; under `prefers-reduced-motion: reduce` the transform is dropped.

Props: `open` (v-model), `title`, `size` (`sm` | `md` | `lg` | `fullscreen`),
`placement` (`center` | `end`), `dismissible`, `showClose`, `closeLabel`, `ariaLabel`,
`initialFocus`.
Slots: default (body), `footer`.
Emits: `update:open`, `open`, `close`.

**Focus on open (system_3 #12335).** By default the panel itself takes focus
(`tabindex="-1"`, named by the title). A screen reader starts at the title, and
the first Tab reaches the first control in document order; Shift+Tab reaches the
last. Focus never opens on the ✕, where a first Enter closed the dialog. The
panel shows no focus ring: it is not a control, and the first Tab puts the ring
on the first control. A dialog opened to type into names its target with
`initialFocus`:
- a CSS selector, resolved inside the panel (`initial-focus="[data-test='name']"`);
- an element;
- a function returning an element, called once the content has rendered. A
  template ref is still empty when `open` turns true, so pass
  `() => nameRef.value` (for `AspInput`, `() => nameRef.value?.el`), not the
  ref's value.

A target that is missing, hidden, outside the panel or that refuses focus
(disabled) falls back to the panel, never to the ✕ and never outside the dialog.
The trap and the return of focus to the opener are unchanged.

Behaviour worth knowing: the scrim closes only when the press both *starts and
ends* on it, so a text selection dragged out of the panel does not discard a
draft. A dialog with nothing focusable in it still holds focus on its own panel,
so Tab cannot walk out to the page behind.

### 9. `AspBackButton` — ✅ shipped

Persistent back navigation on detail pages — a signature aspirant-client interaction.
It sets `align-self: flex-start`, so under a column flex parent it keeps its own box instead of
spanning the row, where a click on the empty right side navigated away (§3.119 decision 5,
system_3 #9139; #9104 B3-4).
Router-agnostic: `$router` is detected at runtime off `globalProperties` (same trick as
`AspSidebarLink`), and it degrades to the History API when no router is installed.

**"No history" is not `history.length > 1`.** The original tested that, but it counts
forward entries and is `> 1` on a fresh tab that merely navigated inside the app, so
popping on it can walk the user out to the referring site. This reads
`history.state.back` — which vue-router 4 maintains — and only falls back to the length
heuristic when it is paired with a same-origin `document.referrer`. Failing both, it
navigates to `to`.

**Hover ink deviates from the spec deliberately.** The brief said `--text-muted` →
`--brand-primary`. Raw brand amber cannot be the ink: the button sets no background, so
it lands on whatever surface the page gives it, and `--brand-primary` measures 1.41:1 on
the light page against 5.60:1 on a dark card — the #2419 defect the contrast suite's
known-bad control reinstates on purpose. It reuses the `color-mix` resolution
`AspButton`'s ghost variant already landed on. The arrow also nudges left on hover, so
the affordance is not carried by colour alone.

**Placement is provisional.** Fixed position follows the aspirant-client original
(top-right, `--space-lg` inset). The spec cites corpus §3.12 as the detail-frame rule,
but §3.12 introduces the three detail frames *without* specifying a back affordance, and
is itself unmerged (system_3 PR #1147). Ratify before treating this as settled.

Props: `to` (fallback route, default `/`), `label` (default `Back`), `position`
(`inline` | `fixed`), `iconOnly` (clips the label but keeps the accessible name).
Emits: `back`.

Adds a `back` entry (`←`) to the icon registry — glyph-only, so it upgrades silently once
the reMarkable SVG pipeline serves `${VITE_ICON_BASE}/back.svg`.

Reference: `aspirant-client/src/components/BackButton.vue`.

### 10. `AspHeading` + `AspProse` — ✅ shipped

Typography primitives that bind text to the token scale so per-view drift cannot start.
(Shipped as two components rather than one `AspTypography`: a heading and a prose block
share no props and no behaviour, and the barrel is the thing consumers import from.)

**`AspHeading`** — `level` (1-6) picks the semantic element; `size` picks the scale step,
**independently**. Document outline and visual hierarchy genuinely disagree — a card title
is an `<h2>` while reading smaller than the page `<h1>` — and coupling them pushes authors
into choosing a level for its font size, which is how heading outlines break
(WCAG 1.3.1 / 2.4.6). Ships no margin: `AspProse` spaces its own children.

Props: `level` (1-6, default 2), `size` (`xs`…`3xl`, defaults per level), `color`
(`inherit` | `muted` | `heading`), `align` (`start` | `center` | `end`), `weight`.

**`AspProse`** — long-form wrapper that styles its descendants (`p`, lists, `code`, `pre`,
`blockquote`, `a`, `hr`). It styles descendants rather than exposing a component per
element because its content is usually *rendered* — an artifact body, a task description —
so there is no authoring moment at which someone could reach for an `<AspParagraph>`.

Props: `size` (`sm` | `base` | `lg`), `measure` (caps the line length at `70ch`).

**Colour rules, all three learned by measurement rather than reasoning:**

- There is **no `body` colour option**. It was in the first draft and measured **1:1 on a
  dark card** in the light theme — `--text-body` is an absolute dark ink. `inherit` already
  yields the body ink on any correctly-set surface, so it was redundant as well as unsafe.
- Prose links are blue per corpus §1.3 but **not raw `--text-hint`** (#82b1ff measures
  **1.71:1** on the light page; this was its first consumer as ink). Same `color-mix`
  resolution as `AspButton`'s ghost label, with the accent ramp.
- Code chips and rules tint from **`currentColor`, not `--surface-card-inner`**. That token
  is `rgba(255,255,255,0.06)` — a white wash that *lightens* every surface, including light
  ones, where it measured **3.8:1**.

`color="heading"` is the signature amber and is **card surfaces only** — 5.60:1 on
`--surface-card`, 1.41:1 on the light page (#2419). It is opt-in and measured on card
surfaces in the contrast matrix, which is where the design puts it.

The former `Foundations/Typography` showcase (webfont + token verification) is folded into
this component's story, so the scale has one home rather than two that can disagree.

### 11. `AspAppShell` — ✅ shipped

Standard page scaffold: left `AspSidebar` + optional header + main + optional footer, so every app surface shares one shell. Mobile-first — below `--breakpoint-md` the sidebar auto-collapses to an off-canvas overlay (via `AspSidebar`'s own `useMobile`), a hamburger appears in the header, and content flows full width.

**One breakpoint** (§3.119 decision 2, system_3 #9135). Mobile is below 768px and desktop is 768px and up, from one source: `SHELL_BREAKPOINT_PX`, `SHELL_MOBILE_QUERY` (`(max-width: 767.98px)`, the `useMobile()` default) and `SHELL_DESKTOP_QUERY` (`(min-width: 768px)`, what every DS `@media` rule uses). All three are exported from the package root. `useMobile` used to default to `(max-width: 768px)`, so at exactly 768px the sidebar was off-canvas and the hamburger hidden, with no navigation at all (#9104 B1-2). A hidden off-canvas sidebar also sets `box-shadow: none`. Translated off-screen, it still cast `--shadow-lg` about 20px into the page on every phone route (#9104 B1-12). The open sidebar keeps the shadow.

Props: `sidebarCollapsed` (`v-model:sidebar-collapsed`), `hasSidebar` (bool, default true), `contentPadding` (sm | md | lg).
Slots: `sidebar` (nav contents → `AspSidebar` default slot), `header`, default (main), `footer`.

Consumers needing a sidebar header/footer compose `AspSidebar` directly rather than through the shell's single `sidebar` slot.

### 12. `AspEmptyState` — ✅ shipped

Centered placeholder for a view with no data. Ports the system_3
`_partials/empty_state.html` macro (`system_3_ux_conventions.md` §1 primary-action
placement, §4 neutral color for inert states). Two variants distinguish *why*
the view is empty: `empty` (first-run / no data yet) and `filtered` (data
exists but the active filters match nothing) — the variant picks a subtle
default icon (inbox vs funnel, `--text-muted`); the `filtered` icon is lighter
so it reads as transient rather than alarming.

Props: `heading`, `message`, `variant` (`empty` | `filtered`, default `empty`),
`actionLabel` (convenience CTA → renders an `AspButton` emitting `action`).
Slots: `icon` (override default), `heading`, default (message body), `action`
(full control, e.g. a composed `AspButton`). Emits: `action`.

### 13. `AspBadge` — ✅ shipped

The inline status/label family in one component, four variants. Ports the
system_3 `_partials/badge.html` status `<mark>`, `.label-badge`, and
`.status-dot` shapes (see `system_3_ux_conventions.md` §4). Color is
supplementary to a visible text label; `status`/`dot` (or any badge with `tip`) carry
a legend so the color→meaning mapping is decodable on hover. Since §3.119 R6 (system_3
#9138), the legend renders through `AspTooltip` on pointer hover, never a native `title`.
Assistive tech reads it through `aria-describedby`, from a persistent hidden description. The
badge is not a tab stop, so a table of 100 badges adds none. A badge with no legend renders
exactly as before. Consumer attrs (`id`, `data-*`, `aria-*`) land on the badge itself.

Props: `variant` (`status` | `chip` | `filter` | `dot`, default `status`),
`status` (`positive` | `caution` | `negative` | `neutral`, default `neutral` —
drives semantic color on `status` + `dot`), `size` (`sm` | `md`), `tip`
(legend override), `ariaLabel` (accessible label / remove-button label),
`removable` (`chip` only, default `false` — opt-in `×`, system_3 #3677).
Emits: `remove` (the `filter` variant's `×`, always; the `chip` variant's `×`
when `removable`).
Tokens: the tinted `--feedback-{success,warning,error,neutral}-bg` / `-text`
pairs (#1970), `--radius-pill`.

**`removable` (system_3 #3677).** A label chip that needs a remove affordance
reuses `filter`'s `×` treatment and `remove` emit via `variant="chip"
removable` — `variant="filter"` on a label is semantic misuse (`filter`'s `×`
means "remove this filter", not "remove this label"). Additive: a `chip`
without `removable` (the default, `false`) renders exactly what it rendered
before the prop existed. The `×` (on `filter` and on a removable `chip`) is a 24 × 24px hit
area around its 1.1em glyph (§3.99 Tier 1, §3.119; system_3 #9139). It was 14.66px. Negative
margins give the padding back to the layout, so the pill keeps its size, and
`background-clip: content-box` keeps the hover circle at the glyph.


**Data-driven fill (`color`), added #2378.** `chip` and `dot` accept a hex `color` — a
`vocab_labels.color` or a per-agent assigned colour — which overrides the semantic `status`
token. Omitting it leaves the semantic path untouched. This is the design-of-record render
path for label chips and agent status dots: **one primitive, data-driven**, not separate
`AspLabelChip` / `AspStatusDot` components (conventions §3.13, §3.11 promote-once).

Ink is derived from the fill at render time per corpus §3.18, in three steps: pick the
better of the two candidate inks; if it clears 4.5:1, render unchanged; otherwise nudge the
**fill's** lightness minimally — hue and saturation held — until it does. The third step is
load-bearing: `#c063c0` clears neither candidate (3.63:1 against white, 4.44:1 against
near-black), so no choice-of-ink rule alone can save it. It resolves to `#c165c1` at 4.52:1.

The stored value is **never** written back — the adjustment is a pure function of the fill,
so the operator's colour round-trips intact and the guarantee extends to colours added
later. 11px/700 is not WCAG "large text" (that needs ≥18.66px bold), so the 3:1 allowance
does not apply and the threshold stays 4.5:1.

The dark pole is `#212121`, **not** `--text-on-light`. That token is `#424242` here and
flips to `#e0e0e0` under `[data-theme='dark']`, which would hand step 1 two light candidates
in dark mode. The choice also decides how much the palette moves: against `#212121` one of
nine live fills needs adjusting; against `#424242`, eight of nine do. See
`src/utils/data_fill.js` — flagged for the designer to ratify and tokenize.

### 14. `AspDataTable` — ✅ shipped

DS-themed sortable table. Ports the system_3 `_partials/table.html` +
`_sort_header.html` macros (`system_3_frontend_spec.md` criterion 27 column
sorting; `system_3_ux_conventions.md` §8 per-row actionable cells). Unlike the
server-side HTMX macro it sorts **client-side by default** (numeric-aware, nulls
last), emitting `sort` and supporting a controlled `sortBy`/`sortDir` +
`manualSort` so a server-paginating consumer can take over. Sortable headers use
▲/▼ + `aria-sort`; cells truncate with an ellipsis + `title`. Below a 640px
container a table of more than two columns becomes a card list (below); a
matrix that opts out with `narrow="scroll"` horizontal-scrolls instead.

Props: `columns` (`[{ key, label, sortable?, align?, truncate?, width?, role?, title? }]`),
`rows`, `density` (`default` | `compact`), `interactive` (hover +
keyboard-operable rows), `sortBy` / `sortDir` (v-model-able), `manualSort`,
`rowKey` (string | fn), `caption`, `narrow` (`cards` | `scroll`), `fit` (`fill` | `content`),
`cardSortMinRows` (number, default 6).

**Alignment and fit** (§3.119, system_3 #9136). `align: 'right' | 'center'` applies to the
header cell and every data cell. The modifiers are qualified by the table, at (0,2,0), so they
outrank the base `text-align: left` (0,1,1). Unqualified, they lost on every console route that
declared one (#9104 B4-2). `fit="content"` sizes the table to its columns' content
(`width: auto; max-width: 100%`), for a breakdown of a few columns where the figure belongs
beside its subject (§3.55, §3.72). The default `fill` spans the container, as before.

**Truncation reveal** (§3.119 R6, system_3 #9138). A truncated or yielding cell's native
`title` is a plain reveal of its value. `title(row)` decides it when given. Otherwise a scalar
reveals `String(v)`, an object or array its compact JSON (never `[object Object]`, #9104
B3-5), and an empty value no title.

**Phone card list** (§3.114 D6 as extended by §3.119, #9133; band widened to
>2 columns and empty secondary cells omitted by task #9769). When the table's
own container is narrower than 640px and more than two columns are visible,
each row renders as a card. It is measured on the table's wrapper, not the
viewport, so a table in a narrow card switches too.
- **Roles.** A column may declare `role: 'identity' | 'figure' | 'secondary'`
  (default `secondary`), at most one identity and one figure. A second one warns
  in dev, and the first keeps the role. With no declared identity, the first
  column that is not the figure is the identity.
- **The card.** The identity goes top-left at medium weight; it wraps and is never
  truncated. The figure goes top-right, `nowrap`, mono when numeric. The secondary
  cells stack as label-value pairs: the column label at `--text-xs` in
  `--text-muted`, the value at `--text-sm`. A secondary cell whose resolved
  value is `null`/`undefined`/`''`/an empty array renders neither label nor
  value (`0`/`false` are real values and still show). The card has padding
  `--space-sm` `--space-md` and a `--space-xs` gap, with the rows' hairline
  between cards. The ink stays inherited (§3.18).
- **A full row** (`fullRow(row, index) → boolean`, system_3 #12301). A true row
  draws one `<td colspan>` across every column, filled by the `full-row` slot
  (`{ row, index }`), where its cells would be: a line that stands in a row's
  place. It sorts and windows like any row and carries `rowAttrs` and
  `rowState`, but it is never interactive: no `tabindex`, no `row-click`, no
  Enter/Space, so only its own controls act. In a card its cell spans the card.
- **Same row contract.** The card is the same `<tr>`, so `rowAttrs`, `rowState`,
  `row-click` and Enter/Space apply unchanged. Explicit `table`/`rowgroup`/
  `row`/`cell` roles keep the semantics that a changed `display` drops. The
  header row is hidden, so sorting moves into one "Sort by" `AspSelect` plus a
  direction toggle, on the same path as a header click.
- **The sort bar** (§3.155, system_3 #11287). It shows from `cardSortMinRows`
  rows (default 6). Below that the whole set is in view, so the bar is left out,
  except in two cases: under `manualSort` (`rows` is a page, not the set), and
  once the order differs from the one the list opened with. The toggle is an
  icon-only 44×44 button. "Sort by" and the select each stay on one line, and
  the select is as wide as its longest option. A narrow container wraps the bar
  between "Sort by" and the select-and-toggle pair, which never separate. An
  option wider than the bar less its toggle is the consumer's to shorten.
- **Virtualized cards.** Above `virtualizeThreshold`, card mode measures each
  rendered card's height (cards are not pinned to `rowHeight`) and windows over
  the measured offsets, so the DOM stays bounded.
- **`narrow="scroll"`** keeps the horizontal scroll and the #4529 edge fade at
  every width, for a homogeneous matrix.

**Identity floor** (≥640px). A declared identity keeps `min-width: 24ch`, which
also outranks the 16ch `truncate` cap and a consumer's `max-width: 0` slack
trick; the figure is `nowrap`. An undeclared first column has no floor, so a
table that has not declared roles keeps its current layout.

**Secondary columns yield.** If the floor would push a declared-identity table
sideways, the widest secondary columns give up exactly the overflow. One cap is
found so that trimming every secondary column wider than it removes the overflow.
Only those columns truncate, with an ellipsis and a `title`, and so do their
header labels. Narrower columns keep wrapping. The identity, the figure and any
column with its own `width` are never capped. A table that fits, and a
`narrow="scroll"` matrix, never yield. Measured on the served `/tasks` shape at
768px: the Task cell holds at 197px where it collapsed to 82px, the four widest
secondary columns trim to 95px, and the table fits at 768/768.
Slots: `cell-<key>` (scoped: `{ row, value, index }`), `header-<key>`, `empty`.
Emits: `sort` (`{ key, dir }`), `update:sortBy`, `update:sortDir`, `row-click`
(`row, index`).

### 15. `AspTimeSince` — ✅ shipped

One component for every "how long" read on the frontend (system_3 #2272): freshness
(`elapsed`), time-in-lane (`duration`), cron next-fire (`countdown`). The absolute instant
(today's ISO spelling, held for the operator as #9104 Q5) shows in an `AspTooltip` on hover,
not a native `title` (§3.119 R6, system_3 #9138). Consumer attrs land on the `<time>`.

**Format rule (exact):** single largest unit, floored — `<60s → Xs`, `<60m → Xm`,
`<24h → Xh`, else `Xd`. **Never compound.** `1h 22m` reads as prose; `1h` reads as a
terminal field, and these sit in dense columns that have to scan (§2.7). The rule lives in
`src/utils/time_since.js` as a pure function, asserted at both sides of all three unit
boundaries — it floors before comparing, so `59.7s` is `59s` and never the unreachable
`60s`.

Renders a `<time>` with a real `datetime` attribute, so the machine-readable instant is in
the DOM rather than only in the tooltip.

Three edge cases decided rather than left to chance: a countdown past its instant reads `due`,
not `next -3m`; an `elapsed` reading under one second old, or later than now by any amount,
reads `just now`, never `in 4s` or `0s ago` (system_3 #15073), with the true instant still in
the tooltip; a missing or unparseable instant renders an em dash with an accessible label so
the column keeps its shape. When `datetime` (or any input) changes, a live reading takes the
current instant before it re-renders, rather than waiting for its next tick.

Live re-tick scales with magnitude (1s → 1m → 1h) and re-arms a `setTimeout` each tick
rather than fixing an interval at mount, because the correct cadence changes as the reading
ages. A table of 200 nine-day-old timestamps must not wake the main thread 200 times a
second.

Props: `datetime` (ISO | Date | epoch ms), `seconds` (pre-computed magnitude, `duration`
only), `variant` (`elapsed` | `duration` | `countdown`), `live`, `now` (injectable, for
tests and SSR — a component that reads the wall clock internally cannot be asserted at a
boundary).

### 16. `AspChatArea` + `AspChatBubble` — ✅ shipped

The conversation surface (system_3 #2381): the Agents view and the Overview manager embed.

**The component's job is the merge.** The operator's own messages live in the `comments`
table; the agent's live in the session transcript. A view that renders only the transcript
shows the operator a conversation with their own half deleted — that is system_3 **#2348**,
the highest-value defect in the round-1 review. So `messages` and `comments` are *separate
props* and the interleave happens here: a caller cannot forget to merge, or merge wrongly,
because it is not their job. Rows are tagged with their origin (`data-source`) before
sorting, which is what lets a test prove the interleave rather than infer it — a stream in
the right order is not evidence, since a fixture whose comments all sorted last would look
identical under plain concatenation.

Sort is by `created_at`, with two decided edge cases: an entry with no parseable timestamp
sorts **last** (`Date.parse(null)` is `NaN`, and NaN comparisons silently scramble a sort
rather than failing loudly), and ties break on source then id so rows written in the same
millisecond keep a stable order instead of swapping between renders.

`order` ships as a capability, not a default. Newest-first is round-2 P1 and is not yet
operator-confirmed, so the prop exists and the default stays `chronological` rather than
pre-empting the decision.

**Bubble sides** (corpus §3.12, ratified): operator/user → brand tint, right-aligned;
agent/tool/system/cron → recessed inner surface, left-aligned, amber sender tag. Side is
derived from `kind` *inside* the component, so a caller cannot render an agent message as
the operator's by passing the wrong prop.

**Both variants are surface-setters, and neither uses the alpha the ruling names.** This is
the one departure from §3.12 and it is load-bearing. Both tokens the ruling names are
*alphas*: they composite over whatever is beneath, so their contrast becomes a function of a
backdrop the component cannot see. Measured across the six real backdrops, no single ink
survives on the own bubble — black is **4.15:1** on the dark page, white is **1.55:1** on the
light page; the ink would have to flip by backdrop. That is the #2417/#2419 mechanism.
`--brand-primary-200` is that alpha composited over white to within `rgb(255,224,130)` vs
`rgb(255,216,125)` — the ruling's own appearance, but opaque and with no dark override.
Ink is `--text-on-fixed-light`, exactly as `AspButton`'s primary does it (#2417).

The inbound fill *keeps* `--surface-card-inner` as the ruling names it, but the **area**
supplies the opaque surface beneath it — that token is a black 30% wash in light and a white
6% wash in dark, opposite polarities, so over an ambient light page it lands at **3.82:1**
with **2.85:1** timestamps. Over the area's own surface it is 13.54:1 / 9.05:1. This makes
`AspChatBubble` a non-standalone component by design: outside an `AspChatArea` it can land
sub-AA, and the known-bad fixture reinstates the literal ruling tokens so the probe fails if
anyone re-simplifies it back.

The contrast matrix renders the area on the light page **and** inside a dark card and asserts
the two measure **identically** — not merely that both clear AA. Both could pass while still
varying with the backdrop, and that variance *is* the defect.

Props (`AspChatArea`): `messages`, `comments`, `order`, `visibleKinds` (`null` disables
filtering), `filterOptions`, `loading`, `streamingId`, `modelValue`, `composerPlaceholder`,
`sendLabel`, `disabled`, `emptyHeading`, `ariaLabel`, `attachments`, `attachAccept`. Emits
`send`, `update:modelValue`, `update:visibleKinds`, `attach`, `remove`,
`update:attachments`. Slots: `message` overrides body rendering per entry;
`composer-leading` is forwarded to the composer's `leading-controls` (§3.62) and, like
`attachments`, is passed down only when the caller supplies it.

Props (`AspChatBubble`): `kind`, `sender`, `timestamp`, `streaming`.

A bubble breaks long words anywhere (`overflow-wrap: anywhere`), so an unbroken identifier
cannot push it past the column. Table cells, and code inside them, are the exception: they
break between words only (system_3 #14508). Inherited `anywhere` let a cell shrink below its
longest word, so a wide table squeezed every word to fit and `AspContent`'s wide-table scroller
never engaged. Now the table outgrows the bubble and scrolls in its own box.

**`AspComposer` — the one composer grammar** (extracted from this component; corpus
§3.42/§3.47/§3.49). Its multi-line field is `AspTextarea` (§22, system_3 #3677) —
Enter-to-send stays here, on the composer, since that semantic does not belong to the
primitive. Props: `modelValue`, `placeholder`, `sendLabel`, `disabled`, `error`,
`attachments`, `attachLabel`, `accept`, `multiple`, `surface`. Emits: `update:modelValue`, `send` (the
text, always the text alone), `attach`, `remove`, `update:attachments`. Slot:
`leading-controls`, rendered left of Send.

*The field resolves its fill and ink against its setter* (§3.119, §3.18; system_3 #9134).
`surface="auto"` (the default) reads it from the DOM. Inside an `AspCard` of any variant but
the transparent `ghost`, the field takes the card treatment: the `--surface-card-inner` fill,
`--text-on-dark` ink, and an edge mixed from that ink at 55%. Anywhere else it keeps
`AspTextarea`'s page field: the `--surface-elevated` fill, `--text-body` ink, a `--border-control`
edge and the same focus ring. `surface="page"` or `"card"` forces either, for a hand-rolled
surface the selector cannot see. The old unconditional card treatment painted the light
page's field #9f9f9f with white ink at 2.64:1 (#9104 B2-1). `composer-surface.spec.js`
asserts text and placeholder at 4.5:1 and the edge at 3:1, on every setter in both themes.

*The parent owns the draft and the attachments.* The composer renders both and emits; it
mutates neither, holds no `File`, uploads nothing, and formats no byte count. That is what
keeps **draft-outlives-failure** (§3.23) the caller's to honour — a failed send simply does
not clear the caller's refs.

*Attachments are optional, and `undefined` is the contract, not a placeholder.* Unbound →
no paperclip, no strip, not even a spacer, so mounts that never attach anything (the
task-comment composer) do not grow a control that would do nothing when clicked (§3.23's
dead-control defect). Binding buys the paperclip; entries buy the strip, so a bound-but-empty
array renders the button and no container. Picker, drag-drop and paste all arrive as one
`attach` event carrying raw `File`s; ✕ emits both `update:attachments` (the shortened array,
for a `v-model:attachments` caller) and `remove` (the entry, for a caller that must abort an
in-flight upload). An entry is `{ key?, name, meta?, status?, image? }` — `meta` is
*caller-formatted* because byte arithmetic and upload vocabulary belong to whoever owns the
upload.

*Thumbnail is opt-in per entry (system_3 #3641).* `image: { src, alt }`, when present,
reserves a fixed 40x40 box ahead of the name — sized the same whether loading or resolved, and
independent of the image's own dimensions, so nothing reflows as different entries' images
resolve at different times. This component does not decide what counts as "an image"; that
gate (server-sniffed mime type from the upload route, never the client-declared one) is the
caller's, per the #3641 security ruling (comment #17806 on that task) — an `<img>` pointed
directly at the hardened `/api/uploads/<id>` route is safe because the upload allow-list
already excludes every image type that can carry script. A `blob:`/`data:` re-host stays
categorically out; the caller must point `src` directly at the route. `image` absent renders
the chip exactly as before this field existed, and a load failure on the given `src` degrades
the chip back to that same no-image shape — the box is removed from the layout, not left as an
empty hole or a broken-image glyph. An e2e suite covers all three: rendered thumbnail, no
`image` field, and a 404 `src`.

An empty stream and a stream emptied *by the filters* get different copy — "No messages" in
front of an active filter reads as a bug in the view. The stream is `role="log"` with
`aria-live="polite"`: announced, never interrupting.

### 17. `AspContent` — ✅ shipped

The artifact/report body renderer: a body that arrives as *opaque text* — a markdown report,
a source file, a log dump — and has to render without mangling and without unbounded growth.

Unlike `AspProse`, which styles descendants it is handed pre-rendered, `AspContent` **owns the
parse**. That is the whole distinction, and it follows from the three defects it was filed
against (#2382): fenced code with no highlighting, raw source fed to a markdown parser and
returned as mangled paragraphs, and no `max-height` so a large body grew to the full page
height. All three happen during the render, so styling alone cannot reach them.

Props: `content`, `type` (`auto` | `markdown` | `code` | `text`), `language`, `maxHeight`
(number/CSS length, `null` opts out), `measure`.

**Link ink yields to the setter** (§3.119 decision 4, system_3 #9137). A rendered markdown
link's colour is a zero-specificity fallback: `:where(.asp-content__prose :deep(a))`, which Vue
compiles to `:where(.asp-content__prose[data-v-…] a)`, weighing (0,0,0). So a consumer's setter
rule decides, such as the console's `link-ink.css` (`a {}` on the page, `.card a` →
`--brand-accent-300` in a card). Inside one card, a markdown link and a plain link then render
the same ink. At (0,2,1) the old rule beat `.card a` (0,1,1) (#9104 A2-1). With no consumer
rule, the DS's own `color-mix(--brand-accent-800 30%, currentColor)` still applies. The
underline stays on the specific selector, so a link reads as a link whatever its ink.

`type="auto"` is **biased away from markdown**. Mis-reading source as markdown is the logged
defect — eaten indentation, `*` read as emphasis; mis-reading markdown as source is merely
plain-looking. The costs are not symmetric, so markdown has to be affirmatively evidenced.

Contrast role is **MIXED**: prose *inherits* the ambient ink, fenced code *paints* its own
background and ink. No stock highlight.js theme is vendored — a third-party theme ships a
palette tuned for its own background and would override token ink with colours chosen against
a different surface. The ramp is re-mapped onto DS tokens and every colour is measured against
both resolved code surfaces in `tests/e2e/content.spec.js`.

Raw HTML in the body is **escaped, not passed through**: `marked` has shipped no sanitiser
since v5 and an artifact body is written by an agent or a tool. The one exception is a
complete HTML comment (`<!-- … -->`), which is **not shown**: it is markup the writer hid
from the reader, such as a gate marker (system_3 #15174). It is removed before escaping, so
nothing it surrounded can become markup. An unterminated `<!--` stays visible text.

**A wide table or fenced block scrolls in its own box** (§3.162 Decision 7; system_3 #14508,
design ack c93013 on #14319). A block in the rendered markdown that is wider than its column
scrolls sideways inside a box of its own, and the prose around it stays still. Neither the
page, nor a chat bubble, nor `AspContent`'s own box scrolls sideways. After each render, each
`table` is wrapped in a holder, `.asp-content__wide`, which does not scroll and carries the
fades. Inside the holder is a scroller, `.asp-content__wide-scroll`. A `pre` already scrolls
itself, so it gets only the holder (`.asp-content__wide--code`).
- **Fades.** An edge fade shows on the side that has more and goes when that side is fully
  scrolled, as `AspDataTable`'s matrix does. A table's fade ends in the surface behind it,
  read per block: the bubble in a chat, a card, the page. Translucent washes are composited
  down to the first opaque background. A code block's fade ends in the block's own paint.
- **Keyboard.** While a box overflows, it is a keyboard stop with `tabindex="0"`,
  `role="region"` and an `aria-label` ("Table, scrolls sideways" / "Code, scrolls sideways").
  A block that fits adds no stop.
- **When it updates.** The wrap re-runs when the rendered HTML changes, the edges are measured
  again on a resize or a font load, and the surfaces are read again when `data-theme` or
  `class` flips on `<html>`.
- **Scope.** Only the `v-html` subtree is wrapped, never a node Vue patches itself, so the
  `type="code"` body keeps its own scroll and gets no fade.
- **A token wider than its column breaks inside it** (system_3 #15330). The prose takes
  `overflow-wrap: break-word`, so a bare path, URL or key with no break point wraps rather than
  scrolling the page sideways. Only a token that cannot fit breaks, and min-content sizing is
  unchanged. A fenced block and a table cell reset to `normal` and keep their own scroll, and a
  chat bubble keeps its `anywhere` on the prose it holds. A surface that still widens needs
  `min-width: 0` on the nearest flex or grid item above the content that is not a scroll
  container: `break-word` does not lower the min-content width that sizes it.
- **Cells break at words.** A cell, and code in it, takes `overflow-wrap: normal`. Inline code
  elsewhere breaks anywhere (#9770), and so does a chat bubble's text; a cell that took either
  could shrink below its longest word, and a wide table then squeezed instead of scrolling.
- **An overflowing table takes its cells' width** (§3.162 Decision 7, amended by system_3
  #14513; built by #14514). Once a table's default layout is wider than its box, the browser
  settles it at its minimum width, and a long cell stacks a word or two per line. So the
  scroller gets `.asp-content__wide-scroll--spread`: the table is `width: max-content`, and
  each cell is as wide as its content on one line, up to `min(30ch, the box)`, wrapping there.
  - **Only a table that overflows.** The test is made on the default layout, with the class
    off, so a table that fits keeps full width, no scroll and no stop, and one that fits again
    after its box widens goes back to that.
  - **A word longer than the cap.** Chromium lets a cell's `max-width` cut below its longest
    word, which then spills into the next column. A cell whose content overflows its box once
    the class is on is marked `.asp-content__cell--word`, and its cap becomes that word's width,
    measured by the script as `--asp-content-cell-word`: the word stays whole and widens its
    column, and prose in the same cell wraps at that width (system_3 #14575). Code with spaces
    wraps at the cap, like prose.
  - **When.** On render, resize and font load, never on scroll: taking the class off shrinks
    the table and clamps `scrollLeft`, so the reader's place is saved and put back. The box
    width reaches the CSS as `--asp-content-cell-cap`, not through `container-type`, whose
    containment would drop the table from a shrink-to-fit bubble's width.

This replaces the system_3 console's `useWideBlocks` and the corpus page's own build, which
retire with the consumer's next pin bump.

`marked` and `highlight.js` are **optional peer dependencies** — the consuming app installs
them. Bundling them tripled the library (85.64 kB → 262.98 kB), which is not a cost every
consumer should pay for one renderer.

### 18. `AspTooltip` — ✅ shipped

The standardized tooltip: a short dark chip explaining the control it hangs off. Promoted out
of Deferred (#2383) — the operator liked the system_3 health page's `[data-tip]` treatment and
asked for it app-wide, and it is the delivery vehicle for the chart-hover x/y reading.

The styling is that health-page chip in tokens; what changed is the *mechanism*. The original
was a `::after` pseudo-element, and the deferral note ("browsers can carry text tooltips for
now") held only while every trigger sat in open layout. A pseudo-element is trapped in its
trigger's overflow and stacking context, so a chip inside a scroller or a card was clipped,
and it has no way to flip, so a chip near a viewport edge ran off screen. The chip is
therefore teleported to `<body>` and positioned in JS against the trigger's rect — once it
lives there, no CSS rule can see where its trigger is, which is why the arithmetic is not a
stylesheet.

Props: `content`, `position` (`top` | `right` | `bottom` | `left`, flips to the opposite side
when there is no room, then slides along the cross axis to stay on screen), `openDelay`,
`disabled`, `tipId`, `pressShows`. Slot `content` overrides the `content` prop for rich bodies.

Leaving with the pointer closes a chip that hover opened. A chip that focus asked for stays
until focusout or Escape (system_3 #12310, design c84400; WCAG 1.4.13, persistent). That
covers keyboard focus (`:focus-visible`) on any trigger, and the focus of a press on a trigger
with `pressShows`. `AspLabelHint` sets it, because a press on its "?" means "show me". A press
on any other trigger asks for that trigger's action, so its chip goes when the pointer leaves.

The open delay is **hover-only**. A pointer crossing a row of icons on its way somewhere else
should not fire a chip under each one, but a deliberate Tab is not an accidental traverse, and
making a keyboard user wait reads as broken. Focus opens immediately; `tests/e2e/tooltip.spec.js`
asserts that on a 600 ms trigger so the two paths cannot be confused.

Not a popover. The chip is `pointer-events: none` — it can overlap its own trigger at clamped
edge positions, and eating that hover would flicker it — so it can hold no link or button.
Nor should it hold information that appears nowhere else: hover does not exist on touch.

Contrast role is **PAINTS**: the chip declares `--surface-card`, which is dark in *both*
themes, so it declares `--text-on-dark` rather than inheriting the ambient ink. Inheriting is
the #2415 failure — dark ink on a dark chip, 1:1. The hairline border is mixed from the chip's
own ink; `--surface-card-inner` was the obvious pick and is wrong, being a *darkening* overlay
in the light theme where the edge then vanishes.

### 19. `AspSplitPane` — ✅ shipped

The list-plus-detail container (#2582): a primary pane the user scans and a secondary pane
holding the detail for the selected item — side by side above `md`, stacked below it. It exists
as a primitive rather than explorer-local layout because the same shape is wanted in at least
three places (the browse surface #2580, Datasets table-plus-schema #2407, and task-list-plus-detail
§3.12) — three consumers is the bar.

Decided a **pane, not a modal or a route** (#2536, §3.22): a modal blocks the list being
scanned, a route loses the list's scroll position and makes Back the only way home. The pane
keeps both on screen, which is what "reveal" asks for.

API — two named slots and a controlled `open`:

```
<AspSplitPane :open="open" ratio="1:1" @close="open = false">
  <template #primary>   <!-- always rendered --> </template>
  <template #secondary> <!-- rendered when open --> </template>
</AspSplitPane>
```

Props: `open` (Boolean), `ratio` (`1:1` default | `2:1` primary-weighted — a closed set, because
arbitrary widths are how surfaces drift apart), `secondaryLabel` (accessible name for the detail
region), `closeLabel`, `pinPrimary` (Boolean, default `false`; see below). Emits `close` on
Escape and on the ✕ control.

Layout: mobile-first, `min-width` queries only. **< `md`** it is a stacked column — the secondary
is a full-width sheet below the primary, and opening it scrolls it into view. **≥ `md`** it is a
row: two panes split by the ratio with a `--space-lg` gutter, **each scrolling independently**.
The primary is always rendered and never re-created, so its scroll position survives an
open → close → open cycle (AC3) — the defect the pane exists to avoid. Closed, the primary is the
sole child and `flex:1` gives it the full width with no reserved gap (AC5).

**`pinPrimary`** (§3.204 Decision 2, system_3 #15491): **< `md`**, the stacked primary pane is
`position: sticky; top: 0` above the secondary, so it stays at the top of the page while the
reader scrolls through the detail. It pins only while it is at most 40% of the viewport's height
(a `ResizeObserver` on the pane against `window.innerHeight`, re-read on resize, sets
`split-pane--pinned`); a taller primary scrolls with the page. While pinned it paints
`--surface-page`, the one stated exception to the inheritor role below: a pinned layer has to hide
what passes beneath it. Opening the secondary lands its top just below the pinned pane
(`scroll-margin-top`). **≥ `md`** it changes nothing. `tests/e2e/split-pane-pin.spec.js` reads
it back at 390×844 and 1440×900, against a `pinPrimary`-off control.

The ✕ control keeps a 44px hit area inside the pane. It is pulled up by `--space-xs` to line
its glyph up with the card's corner, but never out past the end edge: at `md` and up the pane is
`overflow-y: auto`, so a button 8px past its edge made the pane scroll sideways (system_3 #14508,
#14319 P.1). `tests/e2e/split-pane-close-fit.spec.js` reads it back at 1280, 390 and 360.

Contrast role is **INHERITOR** (§3.18): the container paints no background. Each pane's content
sets its own surface (an `AspCard` for the secondary); separation comes from those surfaces and
the `--border-subtle` divider, not from a background painted here — painting one would add a
compositing case for every consumer. `tests/e2e/split-pane.spec.js` measures the **open** state
(AC2) on the page surface and inside a dark card in both themes with the #2420 probe, since a
closed specimen never reaches the secondary pane.

Not a modal: it does **not** trap focus — both panes stay usable at once. It does the two
courtesies a disclosure owes — it moves focus into the labelled secondary region on open so
assistive tech announces it (AC7), and returns focus to the opener on close (AC6).

### 20. `AspSkeleton` — ✅ shipped

Loading placeholder. Replaces system_3's `frontend/templates/_partials/skeleton.html`, which
`docs/design/2026-07-20-partials-to-ds-mapping.md` flagged as a partial with no DS component.
A precondition for #2367-A3 (#2575).

Stands for **content whose shape is known and whose value is not yet loaded** — content that
does not exist on the client at all. That is deliberately *not* §3.21's provisional state (an
item that exists and has not landed): §3.21 marks its meaning with a dashed border plus a text
suffix and *forbids* itself opacity, so the skeleton is free to modulate its own fill and
borrows neither of those channels. The two therefore cannot be confused as "a real item,
dimmed" — by construction, not by eyeballing them side by side.

Props: `variant` (`text` | `block` | `row`), `lines` (text), `height` (block, any CSS length),
`rows` + `columns` (row). No emits.

Contrast role is **PAINTS**: it draws its own bars, so it owns their shade and *derives* it
from the surface via `color-mix(in srgb, currentColor 65%, transparent)` — a mix of the ink
the surface already established, so it darkens on the light page and lightens on a dark card
without ever naming a colour (the #2415 trap). Bars are not text, so the 3:1 non-text floor
(WCAG 1.4.11) applies rather than 4.5:1; the binding case is the light page, where
`--text-body` is a mid-grey, and 65% measures ~3.3:1 there with headroom. `skeleton.spec.js`
measures all four surface×theme combinations rather than trusting the arithmetic.

**Motion is a background-colour pulse, never opacity.** An opacity trough would drop the bar
below 3:1 for part of every cycle and read as *disabled*; both fills here are ≥3:1 by
construction, so the guarantee holds at every instant. It is the only animation on the element
and moves no box. `prefers-reduced-motion: reduce` removes it entirely, leaving a static,
still-visible placeholder — an acceptance criterion, not a nicety.

**No layout shift.** Text lines are full line boxes of the inherited type scale (`1lh`), so N
skeleton lines occupy exactly N real lines and the swap to real content cannot reflow — the
defect this component most easily causes, asserted rather than eyeballed. `aria-busy` on the
container, decorative shapes `aria-hidden`; the `role="status"` live region belongs to the
consumer, not to every skeleton.
### 21. `AspPathTitle` — ✅ shipped

A browse surface's folder path, rendered **as the page title** (system_3 #2581, consumed by the
explorer browse surface #2580). Recorded as precedent in corpus §3.22.

**Why this is not `AspBreadcrumb`.** §3.8 removed breadcrumbs everywhere as page *chrome* — "the
page title is the only header." A folder path is not chrome: it is the surface's own mutable
state, the one element saying where you are, and no static title can carry it because it changes
on every click. So the path occupies the title slot §3.8 preserved — one header, still the only
header — at the page-title type scale (`--text-3xl` bold), not a small breadcrumb row. Do not
reintroduce a breadcrumb bar for a browse surface.

Props: `segments` (`[{ label, href? }]`, root first, current last), `separator` (default `/`),
`ariaLabel`. Emits `navigate` for any ancestor with an `href`. Router-agnostic (same runtime
`$router` detection as `AspSidebarLink`).

**The last segment is always current** — heading ink, never a link, regardless of any `href`.
Currentness is *positional*, not a caller-supplied flag: a caller that gets a flag wrong ships a
title that navigates to itself. The root is an `<h1>` so a screen reader announces the location as
the page heading.

Contrast role is **INHERITS** (§3.18): it paints no background and must be legible on the page
**and** on `AspCard` (dark in the light theme). Ancestors are blue links (§1.3) but derived —
`color-mix(in srgb, var(--brand-accent-800) 30%, currentColor)`, the same resolution `AspProse`
and `AspBreadcrumb` use, because raw `--text-hint` (`#82b1ff`) measures ~1.7:1 on the light page
(#2419). The link/current distinction is not colour alone: hover adds an underline (WCAG 1.4.1,
#2416). The one part that **PAINTS** is the ancestor hover wash (`currentColor` at 10%), measured
on both surfaces in both themes.

**Overflow** collapses the middle to a single `…`, keeping the first (root) and last (current)
anchors and revealing tail segments while they fit — width-measured, not count-thresholded. No
segment ever shrinks or takes an ellipsis of its own, so the current folder's name is never cut.
Only when the collapse is exhausted and root + `…` + current still does not fit does the line
wrap, putting the current folder whole on a line of its own; a name longer than a line wraps
inside itself rather than clipping (§3.122 P3, system_3 #10972). It never scrolls the header
sideways, and the elided segments are announced to assistive tech (an `sr-only` span), not
silently dropped.

### 22. `AspTextarea` — ✅ shipped

The multi-line field-editor primitive (system_3 #3677), extracted out of the raw
`<textarea rows="3">` that used to live trapped inside `AspComposer` — corpus §3.47-1: a
control trapped inside a bigger component is extracted into a primitive, never copied.
Mirrors `AspInput`'s contract (`modelValue`, `label`, `hint`, `error`, `required`, `disabled`,
the same id-minting/aria wiring), so a caller already fluent in `AspInput` needs no new mental
model for the multi-line case.

**Enter is never intercepted.** This component always inserts a newline on Enter — that
semantic belongs to whatever composes it, not to the primitive. `AspComposer` keeps
Enter-to-send itself, entirely outside this component, by binding its own `@keydown` through
the fallthrough-attrs seam (`inheritAttrs: false` + `v-bind="$attrs"` on the inner
`<textarea>`, same pattern `AspInput` already uses).

**Auto-grow** is in scope here (explicitly deferred inside `AspComposer` alone per §3.42,
system_3 #2842) — a long-form field editor's whole job is typing room. `rows` (default 3) sets
the floor via the native `rows` attribute, rendered before any JS runs so there is no layout
jump on the first keystroke; `maxRows` (default 10) sets the ceiling, past which the box stops
growing and scrolls internally. The max height is measured off the element's own computed
`line-height`/padding/border rather than a hardcoded pixel guess, so it tracks whatever the
type-scale tokens resolve to.

Props: `modelValue` (v-model), `label`, `labelHint` (#9927; same opt-in hover/focus affordance as `AspInput`'s), `hint`, `error`, `required`, `disabled`, `rows`
(default `3`), `maxRows` (default `10`). Emits `update:modelValue`. Unrecognised attributes
(`aria-label`, `@keydown`, `@paste`, …) fall through to the inner `<textarea>`, not the
wrapper — the same contract `AspInput` uses.

Exposes `focus(options)`, `select()`, and `el` (the inner `<textarea>`) to a caller holding a
template ref — the same imperative contract as `AspInput` (§5). A `ref` on a component yields
the *instance*, so without the exposure `x.focus()` is `undefined` and an open-and-type
affordance (an inline composer that focuses on open) degrades silently: the field renders,
binds, and submits, and the caret never arrives. The two members of the text-entry family must
not drift, so `tests/e2e/imperative-parity.spec.js` asserts both expose the same names (§3.96).

`AspComposer` now consumes this primitive (§16) — its own `<style scoped>` reaches across the
component boundary via `:deep(.asp-composer__input)` to apply the composer's dark chrome over
`AspTextarea`'s default light field; the compiled selector's extra scope-attribute-plus-class
term gives it higher specificity than `AspTextarea`'s own base rule regardless of stylesheet
load order, so the override is not a race. The composer's old manual `resize: vertical` drag
handle is gone — auto-grow supersedes it, the same way it does for every other consumer of this
primitive.

### 23. `AspSelect` — ✅ shipped

The dropdown-of-record (corpus §3.10). The trigger carries the same filter-control treatment as
`AspInput` (34px, `--surface-elevated`, radius 8, `--border-control`) and reads `Label ▾`; the
open panel sits on `--surface-card` with a shadow, a capped height and internal scroll. Keyboard
(↑/↓ over the options skipping disabled ones, Enter to select, Escape to close, Tab commits
nothing) is handled in the component rather than a shared composable — one consumer is not enough
to know the shape of a general `useKeyboard`.

**Caption typography matches the field-control family** (§3.95). `.select__label` renders at
`--text-sm` / `--font-weight-medium` / `line-height: 1.3`, identical to `AspInput` and
`AspTextarea`'s `.field__label` — a form built from all three shows one caption treatment, not
two. The former `--text-xs` was silent divergence, not a documented variant; the
`caption-parity` e2e spec now reads the resolved caption typography off all three controls and
turns red if a fourth ever mismatches.

**A consumer `id` forwards to the labelable trigger, not the wrapper** (§3.95). `inheritAttrs`
is off and `$attrs` is bound onto the `.select__trigger` `<button>` (the labelable element),
exactly as `AspInput`/`AspTextarea` forward onto their inner control — a fall-through `id` on
the wrapper `<div>` is unreachable to a `<label for>` (#4477's defect). The id is
label-conditional: when the `label` prop is present the component's own `<label for>` owns the
generated trigger id and a consumer id does not override it (the internal association is never
broken); with no `label` prop, a consumer `id` forwards to the trigger so an external
`<label for="x">` names it. The component's own trigger bindings — `role="combobox"`, the
`aria-expanded`/`aria-controls`/`aria-activedescendant` wiring, `disabled`, the click/keydown
handlers — are reserved and win over any colliding fall-through attr.

**Option groups** (system_3 #10701): `options` may be `[{ group, options: [...] }, ...]`. Each
group renders as a `role="group"` named by its visible label, which is never an option; the
keyboard walks the options across groups; and the closed trigger reads `<group> · <label>` for a
grouped selection. A grouped list may also hold plain options (#10712), e.g. an "All
categories" before the groups: they render in order outside any group, with no heading, and their
trigger reads the bare label. Every group needs its label.

Props: `modelValue` (v-model), `options` (`[{ value, label, disabled? }]`, or grouped as above), `placeholder`
(default `Select`), `label`, `labelHint` (#9927; same opt-in hover/focus affordance as `AspInput`'s), `disabled`, `ariaLabel` (accessible name when no visible `label`).
Emits `update:modelValue`, `open`, `close`.

### 24. `AspDateInput` — built

A day, or a day and a time, in the same field as every other on the form (system_3 #12810, design_conventions §3.184). It renders the browser's own `<input type="date">` or `<input type="datetime-local">` in `AspInput`'s field shell, and draws no calendar. The picker is the platform's own: localised, the one a phone's user already knows, with no dependency. How accessible it is depends on the engine.

**The shell is `AspInput`'s, exactly:**
- the label row with `labelHint` and the required mark; one `hint` or `error` line;
- `required`, `disabled` and `surface` (`auto | page | card`), with the dark-setter mark and error state (§3.121);
- the 34px `.field__control` and the focus look;
- the typed text at `--text-base` below 768px and `--text-sm` from 768px up.

The component carries a copy of `AspInput`'s styles, as `AspTextarea` does, so `AspInput` itself is untouched. `tests/e2e/date-input.spec.js` renders the two side by side and compares their boxes and focus looks. Unrecognised attributes (`min`, `max`, `step`, `readonly`, `name`, `aria-label`, `data-test`, `@input`, …) fall through to the inner `<input>`. Exposes `focus()` and `el`; a date input has no `select()`.

Props: `modelValue` (v-model), `type` (date | datetime-local), `emptyText` (default `Not set`), `clearable`, `clearLabel` (default `Clear`), `label`, `labelHint`, `hint`, `error`, `required`, `disabled`, `surface`. Emits `update:modelValue` on `input`, and `change` with the value on the input's `change`.

**The value is the input's own string**, never a `Date`:
- `YYYY-MM-DD`, or `YYYY-MM-DDTHH:mm`;
- `:ss` or `:ss.sss` only when a `step` allows seconds and they are not zero (the browser writes the shortest form), so accept both;
- `''` when empty, and for a partly typed field too (as the browser reports it); a `null` reads as `''`.

The component converts and checks nothing: time zones, display forms and validation are the consumer's. Bind `v-model`, never a one-way `:value`, because the field is controlled.

`type` is a **closed allowlist** (§3.85, §3.184 Decision 3). `time`, `month` and `week` join it only through a design ruling that covers their values and empty state; none of them ever joins `AspInput`'s.

**Empty reads as empty in every engine.** Engines draw an empty field three ways: Chromium and Firefox draw a format mask, desktop Safari draws today's date in grey (which reads as a value), and iOS Safari draws nothing.
- **Empty** is read from the element: `value === ''` and not `validity.badInput`. A partly typed field is not empty.
- While empty and unfocused, the input carries `data-empty`.
- **Chromium and WebKit** (`@supports selector(::-webkit-datetime-edit)`): the engine's text is hidden (`opacity: 0`), and the component shows `emptyText` in its place, muted from the field's own ink. The line is `aria-hidden` and takes no pointer events, so a tap still reaches the input.
- **Firefox and other engines:** no line. The engine's own mask shows, muted, with its calendar button.
- **Under `forced-colors: active`** the line is hidden and the engine's own text shows.
- A field whose empty value means something words it with `emptyText` ("Open now", "No limit") and says so in its `hint` too, because Firefox shows its mask, not `emptyText`.

The calendar button stays the browser's, themed by the inherited `color-scheme` (#11585; the component never sets it). In Chromium and WebKit it is a 24×24 target.

**`clearable`** puts a "Clear" text button (`AspButton` `variant="link"`) at the end of the label row, for fields where empty means something. It needs a `label` (a dev warning fires without one).
- It shows when the field is not empty and is not `disabled`, `readonly` or `required`.
- Otherwise it keeps its place with `visibility: hidden`, so a long label never re-wraps when a value is picked. That also takes it out of the tab order and the accessibility tree.
- Its word is `clearLabel`. Its accessible name is that word and the label ("Clear Opens at").
- Pressing it empties the input and fires bubbling `input`, then `change`, on it, as a user's edit would. So `update:modelValue` and `change` emit `''`, and a consumer's own listener on the input runs too. Focus returns to the input.
- It takes the label's type, so the row is no taller with it. Its 24×24 hit area is a `::before` under the control, as `AspLabelHint`'s is.

**A form that holds an `AspDateInput` carries `novalidate`.** `min`, `max`, `step` and `required` reach the input and bound the picker, but the browser also checks them on submit and shows its own bubble, before the consumer's line can show. The cost: `novalidate` turns off the browser's checks on the form's *other* fields too, so each of those needs its own check. Show the consumer's checks as §3.184 Decision 4 routes them:
- a check that stops a save shows at its field through `error`;
- a note on a date the app accepts, a mark of what is still needed, or a line about two fields together is the consumer's own line beside the fields, never `error`.

## Deferred (not in v0 10)

- `AsTable` — data table. Defer until we redesign a table-heavy surface.
- `AsTabs` — no clear v0 requirement.
- `AsAvatar` — no user-avatar surface today.
- `AsToast` / `AsNotification` — belongs in v1 alongside a global feedback pattern.
- `AspForm` — collection wrapper around `AspInput` + `AspButton` — defer, use composition.
- `AsDropdown` / `AsMenu` — nice-to-have; check if aspirant-client needs it.

## Cross-cutting

**Composables** (in `src/composables/`):
- `useTheme` — light/dark switch, watches `prefers-color-scheme`, persists to localStorage
- `useMobile` — port `checkMobile` + resize logic from `aspirant-client/src/global_state_manager.js`
- `useFocusTrap` — ✅ shipped with `AspModal`; exported from the barrel. Takes a ref to a
  container, confines Tab/Shift-Tab to it, and restores focus to whatever was focused before
  `activate()` (captured at activation, not read at release — by then the trigger may be gone).
  `activate({ initialFocus })` takes an element, or a function called after the container
  renders; with neither it focuses the first focusable element (AspModal passes its own
  resolver, which defaults to the panel).
  `AspSidebar`'s mobile overlay is the other named candidate, not yet wired.
- `useKeyboard` — escape / arrow keys for menus + modals

**Accessibility baseline** (WCAG AA):
- Every interactive component: keyboard-operable, focus-visible with `--shadow-focus`
- Every color pair passes 4.5:1 contrast (verify `#424242` on `#e4e4e4` and amber-on-charcoal)
- `AspIcon` requires `label` prop unless explicitly `aria-hidden`

## Definition of done (per component)

- [ ] Vue 3 `<script setup>` with typed props
- [ ] Uses tokens from `build/tokens.css` — no hardcoded color/spacing/type
- [ ] Light + dark variants render correctly
- [ ] Mobile-first CSS (min-width media queries only)
- [ ] Histoire story covering default + all prop variants + edge cases (empty, loading, error where applicable)
- [ ] Keyboard-navigable + focus-visible
- [ ] Documented in the story: purpose, when to use, when not to
