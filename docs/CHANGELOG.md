# Changelog

Changes to `@aspirant/design-system` that a consumer can see. Consumers pin a
commit of `main`, so entries are listed under the change that introduces them,
newest first. Each entry names the design ruling it implements.

## Unreleased

- **AspSplitPane: `pinPrimary` keeps the stacked primary pane at the top of
  the page** (system_3 #15491, §3.204 Decision 2; first consumer the Ice
  Breaker admin console, #15482).
  - New Boolean prop, default `false`. With the default nothing changes.
  - Below `md`, when true, `.split-pane__primary` is `position: sticky; top:
    0` with a `z-index` above the secondary, so it stays pinned while the
    reader scrolls through the secondary.
  - It pins only while the primary is at most 40% of the viewport's height,
    measured with a `ResizeObserver` and re-read on resize. A taller primary
    scrolls with the page.
  - While pinned it paints `--surface-page` (a stated exception to the
    inheritor role, §3.18); it paints nothing while not pinned.
  - Opening the secondary scrolls its top to just below the pinned pane.
  - From `md` up the prop has no effect.

- **AspContent: a token wider than its column breaks inside it** (system_3
  #15330, the general form of #15209's T:2; design ack c100518, D11, §3.122
  P3).
  - `.asp-content__prose` takes `overflow-wrap: break-word`. Before, only
    inline `code` wrapped, so a bare path, URL or `Signal-Key:` line with no
    break point ran out of its column, and at 390 the page scrolled sideways.
  - `break-word`, not `anywhere`: only a token that cannot fit breaks, and
    min-content sizing is unchanged.
  - Unchanged: inline `code` keeps `anywhere`; `pre`, `pre code` and table
    cells keep `normal`, so a code block and a table still scroll in their
    own box.
  - **AspChatBubble** re-asserts `anywhere` on the prose it holds
    (`.chat-bubble__content :deep(.asp-content__prose)`), so a bubble's prose
    renders as before (design correction c100535).
  - A surface that still widens needs `min-width: 0` on the nearest flex or
    grid item above the content that is not a scroll container (`.asp-content`
    is one, so its own minimum is already 0).

- **AspSidebar: the collapse chevron sits in a footer band the list cannot
  reach** (system_3 #15316, from UX walk finding X:5 on #15207; design ack
  c100264, §3.12's chevron "at the sidebar's bottom edge").
  - The desktop aside was `min-height: 100vh` and grew with its list, so the
    list never scrolled. Once an open group made the list taller than the
    viewport, the `position: sticky` chevron sat over whichever entry
    reached the viewport's bottom edge.
  - On desktop (768px and up) the aside is now a viewport-tall column
    (`position: sticky; top: 0; height: 100vh`, then `100dvh`) that stays in
    view on a long page. The list scrolls inside it, with the scrollbar it
    already styled. The chevron sits in normal flow in a band below the list.
  - One rule separates the list from the band: the `footer` slot's
    `border-top` when that slot is shown, otherwise the band's own.
  - Unchanged: the mobile overlay and its ✕, the rail widths, and the
    `footer` slot's content. The toggle is now wrapped in
    `.sidebar__toggle-band`, so a selector that matched it as a direct child
    of the aside no longer matches. No consumer here does that.
  - Consumers: the system_3 console and aspirant-explorer, both through
    `AspAppShell`. There is no new prop.

- **AspContent: a stored HTML comment is not shown** (system_3 #15193, from
  UX walk finding X:1 on #15174; rule D2, what is shown is what was meant for
  the reader).
  - Markdown mode escaped every raw-HTML token, so a body opening with a gate
    marker such as `<!-- no-ask -->` printed that line as text above the
    writer's first sentence.
  - A complete `<!-- … -->` is now removed from the raw token before it is
    escaped. A token that was only comments renders nothing.
  - Every other raw HTML is still escaped and visible. A comment inside a tag
    cannot assemble markup (`<scr<!-- -->ipt>` renders as the text
    `<script>`), and an unterminated `<!--` stays text.
  - Consumers: any surface that renders stored markdown through `AspContent`
    stops printing HTML comments. There is no new prop.

- **AspTimeSince: an elapsed age is never in the future, and the live clock
  catches up when its input changes** (system_3 #15073; design ruling c98491
  on #15072, §3.10's `AspTimeSince` row).
  - A console page sets `AspFreshness`'s `lastSuccessfulAt` when its first
    load lands, after mount. The component read that stamp against the last
    tick's clock, so the header said "Updated in 4s".
  - When `datetime`, `seconds`, `variant` or `live` changes, the reading now
    takes the current instant first, unless `now` is injected.
  - Under `variant="elapsed"`, a reading under one second old, or later than
    now by any amount, reads `just now`, with no "ago", so `AspFreshness`
    shows "Updated just now". `in Xs` is gone. The tooltip still shows the true
    instant. From one second on nothing changes: `1s ago`, `59s ago`, `1m ago`.
  - `duration` and `countdown` are unchanged. There is no new prop or variant.
  - Consumers: an `elapsed` reading that used to say `0s ago` or `in …` now
    says `just now`.

- **AspBarChart: the time axis places and labels its ticks in UTC**
  (system_3 #15034; design ruling c97978 on #15033, §3.19 Decision 1 as
  amended by #15036).
  - With `x-axis="time"`, the axis placed its ticks on the viewer's local
    boundaries and labelled them in local time. A New York browser drew New
    York times, and in a half-hour zone such as Asia/Kolkata every tick read
    `:30`.
  - Every calendar field is now UTC, in every viewer's zone. That covers where
    the ticks go (the ladder's boundaries and midnight) and what they say (the
    clock, the date band, the day name, and the repetition rule's tests). The
    label forms are unchanged. There is no zone prop.
  - The time-axis stories now open their window at UTC midnight, and their
    tooltip labels are ISO instants, so they show one clock.

- **AspContent: a cell with prose and a long code token wraps its prose**
  (system_3 #14575; §3.162 Decision 7 as amended by #14513).
  - A cell holding a word longer than the 30ch cap was marked and lost its cap
    entirely, so in an overflowing table the whole cell set on one line. A
    cell of prose with one long code token, such as `backend/db.py::get_connection_string`,
    made its column 2018px on the console's configuration inventory.
  - The marked cell is now bounded by its longest word, measured in
    `fitTable`. The token stays whole on one line, and the prose beside it
    wraps at that width. A cell that is one long word is unchanged.

- **AspBarChart: the sparkline's tooltip hides when its chart is rebuilt**
  (system_3 #14540; design ack c93193 on #14504).
  - `AspChart` rebuilds the chart on any change to `options`, `height` or
    `plugins`, and on a theme flip. A chart rebuilt under the pointer left the
    tooltip node showing after the pointer left, until a scroll.
  - The node now hides whenever its chart is destroyed, whatever the consumer
    passes. A consumer that builds `options` inline no longer strands it.
  - A card that re-polls is covered too: the sparkline builds its options from
    its data, so new data rebuilds the chart and hides the node. A spec case
    now checks that path (system_3 #14557).

- **AspContent: an overflowing table takes its cells' width, 30ch a cell**
  (system_3 #14514; §3.162 Decision 7 as amended by #14513).
  - Once a table's default layout is wider than its box, each cell is as wide
    as its content on one line, up to `min(30ch, the box)`, and wraps there.
    At 390, #14508's wide table goes from 711px with a four-line tallest row
    to 1046px with a two-line one.
  - A table that fits keeps full width, with no scroll and no keyboard stop.
    The test is made on the default layout, so a table that fits again after
    its box widens goes back to it.
  - A cell holding one word longer than the cap keeps the word whole and
    widens its column. Code with spaces wraps at the cap.
  - Fades, the surface they read, the keyboard stop and its label are
    unchanged. A resize or font load re-measures and keeps the reader's place.

- **AspBarChart: the sparkline's tooltip is whole** (system_3 #14524; design
  ack c93193 on #14504, §3.53, §3.66g, P8).
  - The `sparkline` variant draws its hover tooltip as a DOM node through
    Chart.js's `external` hook, instead of on its 48px canvas, which cut off
    the second series line on a paired card.
  - The lines and tokens are the same as before. It is fixed above the
    neighbouring cards, clamped inside the viewport, `pointer-events: none`
    and `aria-hidden`.
  - It shows only for a pointer that can hover, and hides on leave and on
    scroll.
  - `regular` and `compact` are unchanged.

- **AspContent: a wide table or code block scrolls in its own box; bubble
  cells break at words; AspSplitPane's ✕ stays inside its pane** (system_3
  #14508; §3.162 Decision 7, design ack c93013 on #14319).
  - **AspContent.** A table or fenced block in rendered markdown that is wider
    than its column now scrolls sideways in a box of its own, and the prose,
    the page and `AspContent`'s own box stay still.
    - An edge fade shows on the side with more. It dissolves into the surface
      the block sits on, read per block, or into a code block's own paint.
    - While a box overflows, it is a keyboard stop with a name.
    - A cell, and code in it, breaks between words only, so a table made wide
      by its identifiers scrolls instead of squeezing.
    - It moves from the system_3 console (`useWideBlocks`, and the corpus
      page's own build), whose copies retire with the next pin bump.
  - **AspChatBubble.** Table cells, and code inside them, break between words
    only. Inherited `overflow-wrap: anywhere` crushed a wide table into the
    bubble, so the scroller never engaged. Inline code outside tables keeps
    `anywhere`.
  - **AspSplitPane.** The ✕ control is no longer pulled past the pane's end
    edge. At `md` and up that edge scrolled sideways by 8px (#14319 UX walk
    P.1). The console's `split-pane.css` override can go.

- **AspChart: a data-only change updates in place, with no entrance replay**
  (system_3 #14486; design-spec ruled with #14308, D2 and D3 through §3.51).
  Every prop change used to destroy the chart and build a new one, so a chart
  whose `data` refreshed on a timer replayed its entrance: each bar grew from
  zero for about a second while the consumer's caption already stated the new
  values. A change to `data` alone now updates the existing chart with
  `update('none')`, in one frame and with the same theming. `type`, `options`,
  `height`, `plugins` and a theme flip still rebuild it, and first paint is
  unchanged. `AspBarChart` and the other wrappers get this with no change on
  the consumer's side, on their next pin bump.

- **Icon registry: `roadmap`, the console's Roadmap page** (system_3
  #13778, design #13768; §3.197 Decision 1). The console's backlog map becomes
  the Roadmap, with its own sidebar entry directly before Tasks. Its icon is
  the registered name `roadmap`, glyph ⇶ (U+21F6), which is in Iosevka 400
  latin and used by no other name. No other entry changes.

- **AspChart: an axis title takes its tick labels' ink and face** (system_3
  #12384; §3.78). AspChart themed each cartesian scale's ticks but not its
  `title`, so a title a consumer turned on was drawn in Chart.js's `#666` and
  default sans, 3.03:1 on the dark page. The x and y scales now default
  `title.color` and `title.font.family` to the ticks' values. A consumer's own
  title colour or font is kept; `display`, `text` and `font.size` stay the
  consumer's. Consumers that turn titles on see them change on their next pin
  bump.

- **AspSelect: the trigger grows with a long value; it is never cut or run
  over** (system_3 #12390). The trigger had a fixed 34px height, so a value
  wider than it wrapped inside the box and ran past its top and bottom edges:
  a 43-character client name lost a third of each line at 360, and a
  74-character one showed only its middle line. `--asp-select-height` (34px)
  is now the trigger's least height, with a 4px block padding: the value
  wraps from its own left edge (`overflow-wrap: anywhere`), and the trigger
  grows to hold it. One line is exactly the old box. The caret never shrinks
  and stays centred. A call site that sets `white-space: nowrap` on
  `.select__value` keeps its one line, as AspDataTable's card sort does.

- **AspBarChart time axis: the day name goes on a second line under the
  clock** (system_3 #13007, design c86134 and c86114 clause 2; §3.19). A 30h
  window opening at 13:00 drew `Sun 18:00Mon 00:00` on the 6h rung, and even
  apart a one-line `Mon 00:00` (65px) cleared a bare `06:00` by 4-5px, under
  the 12px gutter. In the middle band (over 6h, up to 72h) a day-named tick
  is now the two-line label `['00:00', 'Mon']`, so every clock line is the
  bare form the budget is priced on, and no rung is lost. On the 24h rung every
  tick reads as the day alone (`Mon · Tue · Wed`). The time-mode end
  reservation is re-derived from the widest end line, the date band's
  `30 May` (43px): `TIME_AXIS_END_PADDING` is `{ left: 0, right: 22 }`, was
  33, and `TIME_AXIS_WIDE_LABEL_WIDTH` is 43, was 65. A middle-band axis is
  about one tick line (~14px) taller in its tick area, taken from the plot.
  `selectTimeTicks` now returns an array for a two-line label.

- **AspInput: the input fills its control, so a tap or click inside the
  field focuses it** (system_3 #13547, design c85132, c85185 and c85211, on
  c84997: a label hint's hit area never overlaps a field's control). The
  control's padding took a 13px strip on each side, 33px beside the search
  icon. A click there focused nothing, and a tap at 390 could open the
  label's "?" hint. The padding moves onto the input, and the search icon is
  drawn over the input's start padding with `pointer-events: none`, so the
  pointer reaches the input through it. The drawn box, its height and the
  text's place are unchanged. One tie stays on Chromium, through its tap
  adjustment (as AspDateInput's, #13541): the row 2px below the top under the
  mark, and the row 6px below it within 10px of the right edge where the mark
  sits over the control's end. It is pinned by place and exact count. One
  known defect is pinned apart: in the fixture's form, a tap near the bottom
  of one field can go to the "?" of the field below it. system_3 #13553
  closed without a fix (design c85360), so the case stays pinned as it is.

- **AspDateInput: a tap or click anywhere inside the drawn field focuses it**
  (system_3 #13541, design rulings c84997, c85084 and c85122). The control's
  12px side padding moves onto the `<input>`, so the input's box fills the
  bordered control. Before, a click 4px inside either edge focused nothing,
  and a tap there could open the label's "?" hint beside it. The drawn box,
  its height and the text's place do not change. One tie stays, by design:
  on Chromium, a tap on the top row (2px in) under the mark can still go to
  the mark, through Chromium's tap adjustment; 4px in always focuses the
  field. `date-input-strip.spec.js` and its WebKit twin pin that tie by place
  and size.

- **New token `--feedback-warning-text-on-dark`** (system_3 #13540, design
  ack c85037, §3.108). This is warning text on a dark setter: the
  always-dark `--surface-card` and `AspModal`'s panel. It is the 4.5:1 text
  sibling of the `--feedback-warning-on-dark` mark fill, as
  `--feedback-error-text-on-dark` is for error. It uses that mark's value,
  so no colour is new: `#ffb75f`, 5.83:1 on `#424242` and 8.33:1 on
  `#2a2a2a`. `--feedback-warning-text` is meant for the tinted `-bg`, and on
  the light theme's card it reads 1.14:1. Its first consumer is
  aspirant-client's draft invoice "Needed to issue" lines.

- **AspTooltip: a chip that focus asked for stays when the pointer leaves**
  (system_3 #12310, design ruling c84400: content shown on focus stays while
  its trigger lasts, WCAG 1.4.13). The chip closed on `mouseleave` even while
  its trigger kept focus. A label hint's "?" clicked with the mouse lost its
  hint as soon as the mouse moved on, and the next click on the still-focused
  mark only blurred it and showed nothing. A trigger reached with Tab lost
  its chip when the mouse crossed it. Now `mouseleave` leaves an open chip
  up while the trigger holds keyboard focus (`:focus-visible`), or while it
  holds the focus of a press on a trigger with the new `pressShows` prop.
  `AspLabelHint` sets `pressShows`. A mouse press on any other trigger asks
  for its action, not the tip, so its chip still goes on `mouseleave`.
  Focusout and Escape close the chip as before.

- **AspDataTable: an empty value sorts last in both directions** (system_3
  #13370, design ack c84318: "A row that shows nothing in the sorted column
  should never lead the list, in either direction"). The table's own sort
  applied the direction to an empty value's place too, so a `null` led a
  descending sort and an empty string, compared as text, led an ascending
  one. Empty now means `null`, `undefined`, `''` or `[]`, the same rule the
  card list uses to omit an empty secondary cell (§3.119), read from one
  predicate. Such a row sorts last ascending and descending, and two empty
  rows keep their incoming order. The direction orders only two filled
  values; `0`, `false` and a whitespace-only string are values. A
  `manualSort` table is unchanged.

- **AspButton: ghost and secondary hover keep their resting ink** (system_3
  #13188, design ruling c83904: "On hover a button's ground may change, but
  its ink stays the ink that already passes on that surface"). A hovered ghost
  button swapped its label to `--text-body` over the 51%
  `--brand-primary-alpha`, which read 2.60:1 on the light theme's dark card,
  3.43:1 on the dark one and 3.83:1 on the dark page. It now keeps its resting
  ink, which follows the surface, over the new `--brand-primary-wash` (amber at
  12%), at 4.55:1 or more on all four. A hovered secondary button keeps
  `--text-body` and moves only its border to amber; its label used to turn
  `--brand-primary-hover`, 2.91:1 on the light theme. `--brand-primary-alpha`
  is unchanged for its other consumers.
- **AspDataTable: a full row, one cell across every column** (system_3
  #12301, its ruling 8: "From 640px it is one table row across all
  columns"). A new `fullRow(row, index)` prop names the rows that draw one
  cell spanning every column, filled by the new `full-row` slot, in place of
  their cells. Such a row keeps its place in the order and its `rowAttrs`,
  and is never interactive: no tab stop, no `row-click`, no Enter or Space,
  so only the controls in its slot act. In a card the cell spans the card.
  Tables that do not pass `fullRow` render as before.
- **AspModal: focus opens on the panel, and a consumer can name the target**
  (system_3 #12335, design's ruling in the task, from the #11498 invoicing
  review, finding W2-12). Until now every dialog put focus on its ✕, the first
  focusable element, so a first Enter closed the dialog and a screen reader said
  "Close dialog" before the title. Now the panel, named by the title, takes
  focus, and the first Tab reaches the first control. The new `initialFocus`
  prop names another target: a selector inside the panel, an element, or a
  function returning one. A target that cannot take focus falls back to the
  panel. **Consumers see this with the pin bump:** a spec that expects the ✕
  focused on open now finds the panel focused. `useFocusTrap`'s `activate`
  also accepts a function for `initialFocus`, and without one it behaves as
  before.

- **AspDateInput: the browser's own date field in AspInput's shell** (system_3
  #12810, design_conventions §3.184). A new component for `date` and
  `datetime-local`, with the same label row, hint and error, required mark,
  `surface`, 34px box and focus look as `AspInput`. The picker is the
  browser's own. The value is the input's own string (`YYYY-MM-DD` or
  `YYYY-MM-DDTHH:mm`), and the component converts nothing. An empty field
  reads as empty in every engine: Chromium and WebKit show `emptyText` ("Not
  set") in place of their mask or sample date, and Firefox shows its own
  mask, muted. `clearable` adds a "Clear" text button in the label row. A
  form that holds one carries `novalidate`. `AspInput` is unchanged, and its
  `type` allowlist stays closed.
- **Icon registry: `prs`, the console's PR list** (system_3 #12230, design
  ack c75887 on system_3 #12076, design_conventions §3.171). A glyph-only name,
  `⇄` (U+21C4), in the console nav set after `tasks`. It is in Iosevka 400
  latin and no other name uses it. Nothing renders it yet: the console's `PRs`
  sidebar entry and the agent page's `PRs` link will name it. Like the other
  glyph-only names, it upgrades silently once the SVG pipeline serves
  `prs.svg`.
- **AspDataTable: a row with a `select` column opens again on a click
  elsewhere** (system_3 #11747, a fix to its own entry below). The select
  cell's own click and key listeners, added with the `select` role, kept an
  `interactive` table's row click from running in a consumer's build: in
  aspirant-client's Invoices list a click on a row no longer opened the
  invoice, even in a table with no `select` column. The cell now holds no
  listener; the row's click and key handlers ignore an event from inside the
  select cell instead, so a tick still opens nothing.
- **AspDataTable: a `select` column leads the card, before the identity**
  (system_3 #11747, design_conventions §3.132 Decision 6). A column may declare
  `role: 'select'` for the row's checkbox: at most one, and it must be the
  first column; a second, or one that is not first, warns and is secondary,
  and no `select` column is ever the default identity. In a card the select
  cell sits on the first line, before the identity, in a grid column of the
  column's `width` (2.5rem if none), the same on every card, so every identity
  starts on one edge, also where the cell renders nothing; a wrapped identity
  keeps the checkbox on its first line. No label is drawn for it. A click or a
  key in the select cell never reaches the row, in a card and in the table, so
  a tick does not open an `interactive` row. The card sort bar never offers
  it, and the virtualized card estimate does not count it as a line. The table
  itself, and any table without a `select` column, render as before.
- **Icon registry: the last four glyphs move into the house typeface, and the
  coverage test has no allowlist** (system_3 #11420, design ack c70242).
  `aspiring_hand` ✋ → ☝ (U+261D), `support` ☕ → ⊔ (U+2294), `attach` 📎 →
  `+` and `responsibilities` ⚖ → ⊜ (U+229C). The old four are not in Iosevka
  400 latin, so they drew in the device font, as a colour emoji or as a box.
  A consumer sees the change with no code edit in one place: `AspComposer`'s
  attach button, which reads `+` under its name "Attach file". The button
  draws it at the `lg` icon size (design c71563): at `sm` the `+` was about
  7px of ink where the paperclip filled 18px. The button is 58 × 44px and
  the composer's height is unchanged. The glyphs
  of `aspiring_hand` and `support` show only on the icon specimen today:
  aspirant-client's sidebar draws both as their image assets. The console's
  agent page passes its own fallback for `responsibilities`, so it changes
  with system_3 #11425. `icon-font-coverage.spec.js` now fails on any
  registered glyph outside the font; the four pinned misses are gone.
- **AspDataTable: cards when the identity column cannot keep its floor, and no
  label for an empty slot cell in a card** (system_3 #11626, design_conventions
  §3.165, completing §3.119). At 640px and wider, a table with a declared
  identity now shows its card list when, after its secondary columns have
  yielded, the identity cell is narrower than its 24ch floor or the table is
  wider than its box. The test is on the table as it renders, so it holds in
  `table-layout: fixed`, where the floor's `min-width` does not hold a column
  open. In card mode the table returns only once its box is as wide as the
  table last needed, so a drag across the switch changes mode once each way,
  and if the switch still loops it settles on the cards. A table with no
  declared identity, a `narrow="scroll"` table, and a table that fits render as
  before. In a card, a `cell-<key>` slot that renders nothing for the row (only
  a false `v-if` or blank text) over an empty value draws no label; any element
  the slot renders, an empty wrapper or a checkbox, is content and keeps its
  label, as #9825 requires.
- **`data-theme` sets `color-scheme`, so the browser's own parts follow the
  theme** (system_3 #11585, design spec on that task). `build/tokens.css` now
  gives `[data-theme='dark']` `color-scheme: dark` and adds `[data-theme='light']
  { color-scheme: light; }`, so scrollbars, date/file/colour pickers and autofill
  draw dark inside a dark theme and light inside a light island. `:root` is
  unchanged: with no attribute the browser default stays. No token value
  changes, and in dark no component's computed colours move
  (`tests/e2e/color-scheme.spec.js`). aspirant-client's own copy of this rule in
  `src/style.css` can go once it ships this `main`.
- **AspSelect: a searchable select can take a new name, from an "Add" row in
  its panel** (system_3 #11577, design_conventions §3.161 Decision 1). A new
  opt-in prop, `addable`, works with `searchable`. While the typed text,
  trimmed, is not empty and equals no option's label (ignoring case), the list
  ends with one row, `Add “<text>”`: after the matches, or alone where the
  "No match" line was, which this mode does not show. Choosing it (a tap, a
  click, or Enter once ↓ has reached it) emits `add` with the trimmed text and
  closes the panel. The select does not change its own value; the page
  decides. Typing never makes the row active, so Enter with nothing matching
  adds nothing. The row is an option in size and ink, wraps a long name inside
  the panel's width, and is announced by name. With `addable` off, nothing
  changes.

- **Icon registry: four glyphs move into the house typeface, and a test keeps
  them there** (system_3 #11151, design c68713 on #10973 and ack c70197 on
  #11151). `messages` ✉ → `@`, `search` ⌕ → ◎ (U+25CE), `disabled` ⌀ → ⊘
  (U+2298) and `processes` ⟳ → ↻ (U+21BB). The old four are not in Iosevka 400
  latin, so they drew in the device font or as a box. A consumer sees the new
  glyph wherever the name renders as a glyph with no code change: the
  console's Inbox and Processes nav, and every `AspInput type="search"`. A
  new spec, `icon-font-coverage.spec.js`, reads the shipped WOFF2's own cmap
  and fails on any registered glyph outside it. Variation selectors are
  skipped. Four known misses (`aspiring_hand`, `support`, `attach`,
  `responsibilities`) are pinned by name and code point until system_3 #11420
  replaces them.
- **Two series text tokens for dark setters: series 3 and 10** (system_3
  #11346 of #11340, design_conventions §3.156 Decision 8, applying §3.131
  Decision 2). `--chart-series-3-text-on-dark` (`#5dc1a6`) and
  `--chart-series-10-text-on-dark` (`#82b1ff`) are the words that name those
  segments in the console's task lifecycle list. Each is `deriveInk` of its
  mark token on `#424242` and clears 4.5:1 on `#424242`, `#2a2a2a` and
  `#1a1a1a`. The tests pin both, as they pin series 1 and 2. Flat across
  themes; the mark tokens do not change (§3.108).
- **AspDataTable: the card-mode sort bar fits, and a short list has none**
  (system_3 #11287 of #10974, UX walk E-13 and E-9, design_conventions §3.155,
  §3.99, §3.135, §3.122 P3). The direction toggle is now `AspButton
  size="icon"`, 44×44 instead of 34×24. "Sort by" and the select's text no
  longer wrap inside themselves, and the select takes the width of its longest
  option. A narrow container wraps the bar between "Sort by" and the
  select-and-toggle pair, which stay together. The new prop
  `cardSortMinRows` (default 6) leaves the bar out of a card list of 5 rows or
  fewer, unless `manualSort` is on or the operator has changed the order. A
  consumer with a short card list loses the bar with no code change. Pass
  `:card-sort-min-rows="1"` to keep it.
- **AspPathTitle: the current folder keeps its whole name, and the middle
  collapse fires on a short path** (system_3 #11248 of #10972, UX walk E4,
  design_conventions §3.22 and §3.122 P3). Segments no longer shrink with an
  ellipsis of their own. That shrinking hid the overflow from the collapse
  measurement, so a three-part path of long names read "l… / syn… / doc…" on a
  phone and never collapsed. Now the middle collapses first. If root + `…` +
  current still does not fit, the line wraps and the current folder sits whole
  on a line of its own. The header still never scrolls sideways. The title also
  measures again once web fonts load. A consumer picks this up with no code
  change.
- **Icon registry: aspirant-explorer's nav names** (system_3 #10973, UX walk
  E5). `overview` ◱, `browse` ▦, `datasets` ▤, `documents` ▯ and `upload` ⇧,
  glyph-only like the console's nav names, and its Browse rows' `folder` ◫,
  `image` ◪, `audio` ♪ and `message-export` ▭. Each glyph is in the house
  typeface's own coverage, so an explorer that loads `fonts.css` draws them
  in Iosevka on every device rather than in the device font or as a box.
- **`normalizeValueDomain` / `padByRange`: a line's focused frame is never
  narrower than the flat-series frame** (system_3 #11100, design_conventions
  §3.120 Q3, amended 2026-11-14). The position frame is the larger of the
  range-padded frame and ±10% of the series' largest absolute value, centred
  on the series, then rounded and clamped as before. A series that drifts
  against its level is drawn as drift: a database growing 1.36% in a day
  (3.064 to 3.106) now fills 7% of its frame, not all of it. A line whose
  range is over about a sixth of its level gets exactly the frame it had, and
  a flat series is unchanged. The frame changes smoothly across the two
  cases. A consumer that frames a line with `normalizeValueDomain` picks this
  up with no code change. Bar and diverging domains are unchanged.
- **Export `deriveInk`, `parseColor`, `contrastRatio`, `toRgbString` and `AA` from the barrel**
  (system_3 #10994). AspBarChart already used these internally to pick a
  legible ink for a dynamically-coloured series; a consumer painting its own
  dynamically-coloured surface (a chip, a tag, a swatch) can now reuse the
  same derive-and-adjust algorithm instead of reimplementing contrast math —
  the two-value light/dark pick it replaces fails on colours like `#c063c0`
  that are sub-threshold against both ends. No existing component's behaviour
  changes; this is additive only.
- **AspSelect: on a phone, an open panel stays inside the 16px gutter**
  (system_3 #10854, design_conventions §3.151). Below 768px the panel never
  starts left of x=16 or ends past `innerWidth − 16`; from 768px up, the 8px
  edge clamp is unchanged. Its width is chosen at open: at least the trigger,
  as wide as its longest option needs, at most the content width between the
  gutters. A longer option wraps and is never cut. The width holds until it
  closes, so typing in a searchable panel moves neither edge; a resize may
  re-place it. Before this, a trigger in the right half with long options got
  a panel ending on the screen edge with most options wrapped, because the
  width was read at the old `left` and the box regrew to the edge.
- **AspSelect: Escape on an open select closes only its list** (system_3
  #10761). Inside an AspModal, Escape used to close both the list and the
  dialog, because the select did not consume the key. Now an open select
  stops it, on the trigger and in the search field. A second Escape, with the
  list closed, still closes the modal.

- **AspSelect: an opt-in search field in the open panel** (design_conventions
  §3.149; built under system_3 #10748, Design ack c67019).
  - `searchable` (default off) puts a field at the top of the open panel that
    narrows the options. Matching ignores case and every typed word must appear
    in the label or the option's optional `search` text. Matches keep their
    order, and a group shows while one of its options matches. The first match
    is active, the arrows walk only matches, and Enter picks.
  - With nothing matching, the panel shows `No match for "<text>"`, announced
    politely, and stays open. Escape, an outside press and Tab leave the value
    unchanged. Every close drops the text.
  - The field takes focus on a keyboard or mouse open, but not on a touch open,
    so a phone keeps its keyboard down. A printable key on the closed trigger
    opens the panel already typed.
  - The panel chooses its side at open and keeps it, and the field never moves
    while she types. A panel opened above keeps its opening height, so it stays
    against its trigger (design_agent c67045). `searchPlaceholder` defaults to "Type to filter". Without
    `searchable`, nothing changes.

- **AspSelect: a grouped list may also hold plain options** (Design ack
  c66693 on system_3 #10702; built under #10712).
  - In a grouped list, an entry without `options` is a plain option: it renders
    in the order given, straight in the listbox and outside any group, with no
    heading. `[{ value: 'all', label: 'All categories' }, { group: 'In', ... }, { group: 'Out', ... }]`
    puts "All categories" above In and Out.
  - A plain option's trigger reads its bare label ("All categories"); only a
    labelled group lends `<group> · `. An unlabelled group is not a supported
    shape, and the trigger no longer prints "undefined · " for one.
  - The groups' divider also separates a run of plain options from a group
    next to it. The arrows walk plain and grouped options together, in display
    order. Flat and all-grouped lists render as before.

- **AspSelect: option groups with a visible label** (design_agent c66290 (b) on
  system_3 #10630, Design ack c66607 on #10701).
  - `options` may be grouped: `[{ group: 'In', options: [{ value, label, disabled? }] }, ...]`.
    A flat list renders exactly as before.
  - Each group is `role="group"` named by its label (`aria-labelledby`). The
    label is presentation only: not an option, not focusable, and a click on
    it selects nothing. It keeps the panel's `--text-on-dark` ink at
    `--text-xs`, bold and uppercase, with a thin divider between groups.
  - The arrows walk options across groups and skip disabled ones; Enter,
    Space, Escape and Tab are unchanged.
  - The closed trigger names the group of a grouped selection, as
    `<group> · <label>` ("Out · Other"). The open panel keeps its options bare.

- **AspLabelHint: the field label "?" opens on a tap, with a larger hit area**
  (design_agent c62075/c62082 on system_3 #10033; the #9927 hint).
  - The `labelHint` mark of AspInput, AspTextarea and AspSelect is now the
    exported `AspLabelHint`: a `<button>` beside the label (in a new
    `.field__label-row` / `.select__label-row`), never inside it. Inside
    `<label for>` a tap on the mark focused the field and the hint never
    opened; that is fixed. A tap opens the hint and focuses nothing in the
    field, a second tap or a tap elsewhere or Esc closes it, keyboard focus
    still opens it, and `aria-expanded` / `aria-controls` follow the tooltip.
  - The 14px mark keeps its look and sits centred on the label line (1.2px
    above where it sat on the text baseline). Its hit area is 44px wide below
    768px and 24px from 768px up, from 11px above the label row to the
    control's top, and stays under every control (`z-index`), so a control
    always wins its own tap.
  - `AspTooltip` gains an optional `tipId` prop and a `visible-change` event.
  - A consumer's plain label (a `<dt>`) uses `<AspLabelHint>` in a row with
    `position: relative; display: flex; align-items: center`.

- **AspInput, AspTextarea: the error state reads on a dark setter** (conventions
  §3.121, design_agent c61986 on system_3 #10026; found by #9994, report 850).
  Inside AspModal's panel, a non-ghost AspCard or `surface="card"`:
  - The error message takes `--feedback-error-text-on-dark`, the same token the
    required mark already used there. It was `#8b0f10` on `#424242`, 1.04:1;
    it is now 4.96:1 (light) and 7.08:1 (dark).
  - The errored control keeps its normal fill, so the typed text keeps its usual
    contrast (it was 1.00:1 on `--feedback-error-bg`). The state is carried by a
    2px two-tone edge: the outer border `--feedback-error-on-dark` against the
    setter, and an inner inset ring of `--feedback-error-text` against the fill.
    Each clears 3:1.
  - On the page and inside a ghost card nothing changes. No token is added.

- **AspChart: legend words wear their series' colour; two series TEXT tokens**
  (conventions §3.131, task #9941; operator ask on system_3 #9656: tell which
  line is "created" and which is "done" on the system_3 Overview flow cards).
  - On a legend with two or more distinct series colours, each label is drawn
    in its series' hue derived to 4.5:1 against the chart's own surface.
    Single-colour legends, unparseable colours and a consumer-set
    `legend.labels.color` keep their current ink. Swatches are unchanged.
  - New tokens `--chart-series-1-text-on-dark` (`#ffb300`) and
    `--chart-series-2-text-on-dark` (`#7fb8d8`): the 4.5:1 text siblings of the
    series 1 and 2 mark tokens, for DOM text on a dark setter. No
    `series-*-on-dark` / `series-*-on-light` mark value changed.

- **AspInput, AspSelect, AspTextarea: a `labelHint` prop for a per-field "what is this" affordance**
  (task #9927, from an aspirant-client operator ask on #9926). A short
  explanation shown next to the label on hover/focus, via `AspTooltip` —
  distinct from the always-visible `hint` line below the control. Opt-in: a
  caller that does not pass `labelHint` renders exactly as before.

- **AspDataTable: a slot-rendered secondary cell is never omitted on a card**
  (fix to #9769's T2 rule; task #9825).
  - #9769 omitted a card-mode secondary cell when `row[col.key]` was empty,
    without asking whether the consumer renders that column through a
    `cell-<key>` slot. An action, badge or link column often has no raw value
    under its key, so on phones it vanished: aspirant-client's admin roster
    lost its Block button and unverified badge, a browser flow its run links,
    and a job source its details. A column with a `cell-<key>` slot now
    always renders, and the slot decides what it shows; only a plain-text
    secondary cell with an empty value is omitted.

- **AspDataTable: empty secondary cells are omitted; a 3-column table cards
  too** (UX walk 2026-11-02 T2/O1; task #9769).
  - Card mode's band widens from more than three columns to more than two: a
    declared identity plus one other column is enough to be worth stacking.
    A 3-column table (identity + secondary + figure) now flips to card mode
    below a 640px container instead of being stuck in table mode at any
    width, where a narrow secondary column truncated past the ≥640px
    yield-cap floor.
  - A card-mode secondary cell whose resolved value is
    `null`/`undefined`/`''`/an empty array renders neither its label nor its
    value — no "Priority" row with nothing after it. `0` and `false` are
    real values and still show.
  - **Consumer note.** A 2-or-fewer-column table is unaffected. A 3+ column
    table that previously stayed in table mode at every width now cards
    below 640px; check any consumer that relied on that table staying a
    table at narrow widths.

- **An inline `code` span in AspContent or AspProse wraps rather than
  forcing a sideways scroll** (UX walk 2026-11-02 C1; task #9770).
  - A long inline identifier or path rendered at its natural width, so
    `/corpus/347`'s inline code measured a right edge of 458/406px in a
    390px viewport and the content box scrolled sideways. Both components
    now give inline `code` `overflow-wrap: anywhere`, extending §3.120's
    identifier-wrap rule to `AspContent`'s own inline code.
  - A fenced code block (`pre code`) is unaffected: it keeps its own
    horizontal-scroll affordance, reset back to `overflow-wrap: normal`
    explicitly so the block's `white-space: pre` stays the sole source of
    truth for that behaviour.
  - No consumer change.

- **An image in AspContent or AspProse never exceeds its column**
  (UX walk 2026-11-02 R2; task #9578).
  - Markdown images rendered at their natural width, so a 1440px screenshot in
    a 390px column was clipped to its left quarter on a phone. Both components
    now give a descendant `img` `max-width: 100%; height: auto`: it scales
    to the column and keeps its aspect ratio. To see an image at full size,
    wrap it in a link.
  - No consumer change. The console receives it with its DS pin bump (#9579).

- **The required-field mark reads AspModal's panel as a dark setter**
  (`system_3_design_conventions.md` §3.121; task #9203).
  - The panel paints `--surface-card` but is not `.card`, so a required
    AspInput or AspTextarea in a modal kept `--feedback-error-text`: 1.04:1 on
    the light theme's `#424242` (the console's Submit feedback modal). The
    mark's setter list now includes `.modal__panel`, so it takes
    `--feedback-error-text-on-dark` there. `surface="page"` still opts out.
  - No consumer change: modal forms need no `surface="card"`.

- **AspDataTable window-scrolled virtual mode for phone lists**
  (`system_3_design_conventions.md` §3.120 Q11; task #9182).
  - New prop `scrollRoot: 'self' | 'window'` (default `'self'`, unchanged).
    With `'window'`, a table above `virtualizeThreshold` still renders only a
    windowed slice, but the window follows the PAGE scroll. The scroll wrapper
    takes no `maxHeight` cap, so on a phone the page is the only scroller (no
    inner box under a filter block). Below the threshold nothing changes.
  - The wrapper keeps `overflow-x: auto` for the sideways scroll and edge fade
    (#4529); with no cap it has no vertical scroll extent.
  - **Consumer note.** Pass `scroll-root="window"` on a list that sits in the
    page flow on a phone. Leave the default where the table lives in a fixed
    region (a split pane, a modal) that should scroll on its own.

- **AspSidebar restores its last desktop state after a narrow spell**
  (`system_3_design_conventions.md` §3.120 Q12; task #9181).
  - Crossing into mobile still collapses the sidebar, so the overlay starts
    closed. Crossing back to desktop now emits `update:collapsed` with the rail
    state from before the narrow spell: an expanded rail comes back expanded,
    not collapsed. A sidebar mounted at a mobile width comes back expanded.
  - The remembered state is per instance and not persisted. The shell
    breakpoint (`SHELL_BREAKPOINT_PX = 768`) and the mobile overlay are
    unchanged.

- **Chart labels never rotate: a category label wraps, else the bars turn
  horizontal** (`system_3_design_conventions.md` §3.120 Q10; task #9180).
  - `TICKS.regular.x` is `maxRotation: 0` (it was 90, and labels settled at up
    to 56°). `autoSkip` stays on.
  - A regular `AspBarChart` on a category axis measures its own width. A label
    wider than its slot splits at a word boundary into two lines. If any label
    cannot fit two lines (`unattributed` has no break), the chart draws
    horizontal bars (`indexAxis: 'y'`) with full-length labels on the y axis.
    The two modes never mix, and the decision is made once per render in
    `buildBarOptions` (new `fitCategoryLabels`, `categoryLabelLayout`).
  - It never switches when `threshold` or `markExtremes` is set (those plugins
    draw against a vertical value axis), when the consumer sets `indexAxis`, or
    when the bars would not fit the plot height. Those charts wrap only.
  - **Consumer note.** On a horizontal chart, a consumer's `options.scales.y`,
    written for the value axis, is applied to the value axis, now `x`. A
    console `y: { min: 0, max: 100 }` keeps bounding the values.

- **A stock line's focused range is padded by its own range**
  (`system_3_design_conventions.md` §3.120 Q3; task #9179).
  - `normalizeValueDomain`'s `position` arm pads each bound by 10% of the
    observed range, at least one rounding unit, then rounds outward (new
    `padByRange`). It used to pad by 10% of each bound's magnitude, so a 51–52
    level was framed [45, 58] and drew a 10px band in a 48px sparkline. It is
    now framed [50, 53]: 20px. A 74.3–75.8% series goes from 10px to 40px.
  - Clamps, the flat and all-zero fallbacks, and the `magnitude` and
    `magnitude-diverging` arms are unchanged.
  - **Consumer note.** Every stock (position) line, sparkline or axis, frames
    tighter on the next build. A displayed axis's ticks move with it.

- **The required-field mark resolves against its setter**
  (`system_3_design_conventions.md` §3.121, §3.119; task #9189).
  - `AspInput` and `AspTextarea` take a `surface` prop, `'auto' | 'page' |
    'card'` (default `'auto'`), the same prop as `AspComposer`'s. Inside an
    AspCard (any variant but `ghost`), or with `surface="card"`, the required
    `*` takes `--feedback-error-text-on-dark`: 4.96:1 on `#424242`, 7.08 on
    `#2a2a2a`, where `#8b0f10` measured 1.04:1. On the page it keeps
    `--feedback-error-text`. Nothing else in the field changes.
  - **Consumer note.** A field on a hand-rolled dark surface the DS cannot
    see, such as aspirant-client's `.sidebar` sign-in form, must pass
    `surface="card"`. `surface="page"` keeps the page ink inside a card.

- **AspContent markdown headings ramp below the page title; AspCard header at
  `--text-md`** (`system_3_design_conventions.md` §3.120 Q1; task #9178).
  - `AspContent` prose headings were browser-default sizes (h1 32px, h2 24px,
    h3 18.72px, h5 13.28px, h6 10.72px), so a markdown h1 outranked the page
    title above it. They are now bold: `h1` `--text-lg` (19.2px), `h2`
    `--text-md` (16.8px), and `h3`–`h6` `--text-base` (16px), so h5 and h6
    grow. Margins, line-height and inherited ink are unchanged, and so are
    paragraphs, list items and code.
  - `AspCard`'s `header` slot drops from `--text-lg` to `--text-md` (16.8px),
    still bold, still `--text-heading-card`.
  - **Consumer note.** Every AspCard header and every rendered markdown heading
    shrinks on the next client build. A view that sized its own title inside a
    card's `header` slot keeps its own size.

- **24px minimum targets on DS controls; AspBackButton keeps its own box**
  (`system_3_design_conventions.md` §3.99 Tier 1, §3.119 decision 5; task #9139).
  - `AspButton size="sm"` (and so `AspFreshness`'s trigger), the `AspDataTable`
    sort button and the `AspBadge` remove × now clear 24 × 24px. The badge pill
    keeps its size.
  - `AspBackButton` no longer stretches across a column flex parent.

- **No `[object Object]` reveal; meaningful hovers through AspTooltip**
  (`system_3_design_conventions.md` §3.119 R6; task #9138).
  - `AspDataTable`: a truncated cell's `title` comes from a column's
    `title(row)`, or else is a scalar's text or an object's compact JSON.
  - `AspBadge`'s legend and `AspTimeSince`'s absolute instant show in
    `AspTooltip` instead of a native `title`. The badge is described through
    `aria-describedby`, with no new tab stop.
  - A link in a collapsed `AspSidebar` rail shows its label in a tooltip on
    hover and focus, and keeps it as its accessible name.
  - **Consumer note.** In these cases the component's root is now an
    `.asp-tooltip-anchor` wrapper: `AspBadge` with a `legend`, `AspTimeSince`
    with a readable instant, and `AspSidebarLink` in a collapsed rail. A passed
    `class` (and every other attribute) still lands on the inner element.
    Vue puts your scoped `data-v-*` attribute on the root, though, so:
    - a scoped rule `.my-class { … }` on that class stops matching. Write
      `:deep(.my-class)` under a route-owned ancestor instead.
    - layout properties on that class (flex or grid item sizing, truncation)
      no longer reach the item, because the anchor is the item now. Put them
      on a route-owned wrapper around the component.
    - `AspTimeSince` already sets `--text-muted`. A consumer colour rule
      re-applied through a wrapper mixes the muted ink twice; use
      `:deep(.time-since) { color: inherit }` there.
    - a badge already inside your own `AspTooltip` now opens two tooltips.
      Pass that text as `legend` and drop the outer tooltip.
    (Found adopting this on the system_3 console, #9145.)

- **AspDataTable: alignment modifiers win; a content-sized breakdown table**
  (`system_3_design_conventions.md` §3.119 R4; task #9136).
  - `align: 'right' | 'center'` now applies to the header and every cell. The
    base `text-align: left` used to outrank the modifiers, so declared alignment
    did nothing.
  - The new `fit: 'fill' | 'content'` (default `fill`): `content` sizes a
    breakdown table to its columns, so a figure sits beside its label.

- **AspContent: a markdown link's colour yields to the setter rule**
  (`system_3_design_conventions.md` §3.119 decision 4; task #9137). The link
  colour moved under `:where()`, which compiles to zero specificity, so a
  consumer's rule decides: in the console, a markdown link inside a card now
  takes the card's link ink like any other link there. With no consumer rule,
  the DS formula still applies.

- **One shell breakpoint; a hidden sidebar sheds its shadow**
  (`system_3_design_conventions.md` §3.119 decision 2; task #9135).
  - `useMobile()` now defaults to `(max-width: 767.98px)`. The bound is exported
    once as `SHELL_BREAKPOINT_PX`, `SHELL_MOBILE_QUERY` and `SHELL_DESKTOP_QUERY`.
    At exactly 768px the shell used to show neither the rail nor the menu.
  - A hidden off-canvas sidebar no longer casts its shadow into the page.

- **AspComposer: the field resolves its fill and ink against its setter**
  (`system_3_design_conventions.md` §3.119 decision 3; task #9134).
  - On the page, the field is now the page field `AspInput` and `AspTextarea`
    use. It used to paint the dark-card treatment there: #9f9f9f with white
    text at 2.64:1.
  - Inside an `AspCard` (except the transparent ghost variant), the field keeps
    the card fill and ink, and gains an edge mixed from the card ink.
  - The new `surface: 'auto' | 'page' | 'card'` forces either treatment.

- **AspDataTable: phone card list, column roles and an identity floor**
  (`system_3_design_conventions.md` §3.119, which extends §3.114 D6; task #9133).
  - Below a 640px container, a table of more than three columns renders one card
    per row, with the identity top-left, the figure top-right and the rest as
    label-value pairs. This is the default for every consumer.
  - A homogeneous matrix opts out with the new `narrow="scroll"`, which keeps
    today's sideways scroll and edge fade.
  - Columns take an optional `role: 'identity' | 'figure' | 'secondary'`.
  - At 640px and wider, a declared identity keeps a 24ch floor. If that would
    push the table sideways, the widest secondary columns truncate by exactly
    the overflow. A table that declares no roles is unchanged at those widths.
