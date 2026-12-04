// Fixture for AspButton's non-default shapes: the icon-only affordance (§3.89,
// #4328) and the unboxed inline `variant="link"` (§3.97, #4565). Covers the four
// variants in icon shape (each with an accessible name), a lone-glyph geometry
// probe, a deliberately un-named icon button (to exercise the a11y dev-warn), a
// plain text button (backward-compat baseline), and the link variant in a muted
// run, a brand-inked call site, and disabled — plus reference spans that resolve
// the muted/brand tokens for the ink-inherit assertions. It also renders the
// destructive text button (at rest, disabled, and on an AspCard) with reference
// spans for its label/fill pair (§3.108, #7969), and the primary text button
// (id="text") doubles as the primary-hover contrast fixture (#9237). A ghost on
// the page and on an AspCard, and a secondary, are the hover fixture for #13188.
import { createApp, h } from 'vue'

import '../../../build/tokens.css'
import { AspButton, AspCard } from '../../../src/index.js'

const iconBtn = (id, variant, label) =>
  h('section', { id, style: 'margin:8px' }, [
    h(AspButton, { size: 'icon', variant, 'aria-label': label }, () => '★'),
  ])

createApp({
  setup() {
    return () =>
      h('div', { style: 'padding:24px; display:flex; flex-wrap:wrap; gap:8px' }, [
        iconBtn('icon-primary', 'primary', 'Favourite'),
        iconBtn('icon-secondary', 'secondary', 'Favourite'),
        iconBtn('icon-ghost', 'ghost', 'Favourite'),
        iconBtn('icon-destructive', 'destructive', 'Delete'),
        // No aria-label / aria-labelledby → must trigger the dev-warn.
        h('section', { id: 'icon-noname', style: 'margin:8px' }, [
          h(AspButton, { size: 'icon', variant: 'ghost' }, () => '★'),
        ]),
        // A wide glyph must NOT stretch the square — the box stays fixed.
        h('section', { id: 'icon-wide', style: 'margin:8px' }, [
          h(AspButton, { size: 'icon', variant: 'ghost', 'aria-label': 'Wide' }, () =>
            'WWWWWWWW',
          ),
        ]),
        // Backward-compat baseline: an ordinary text button, unchanged.
        h('section', { id: 'text', style: 'margin:8px' }, [
          h(AspButton, { variant: 'primary' }, () => 'Save changes'),
        ]),

        // --- variant="link" (§3.97) -------------------------------------------
        // Inline in a MUTED run: the ink must INHERIT the ambient --text-muted
        // (color: inherit, §3.18), never a pinned brand. Framed inside real text.
        h('section', { id: 'link-muted', style: 'margin:8px; color: var(--text-muted)' }, [
          'Node ',
          h(AspButton, { variant: 'link' }, () => 'edit'),
          ' or ',
          h(AspButton, { variant: 'link' }, () => 'delete'),
          ' this node.',
        ]),
        // Inline with a BRAND call-site colour (ValuationStatement's "+ add"):
        // the ink follows the call-site color, distinct from the muted context.
        h('section', { id: 'link-brand', style: 'margin:8px' }, [
          'Estimate ',
          h(AspButton, { variant: 'link', style: 'color: var(--brand-primary)' }, () => '+ Lägg till fler'),
        ]),
        // Disabled link — keeps the shared :disabled semantics.
        h('section', { id: 'link-disabled', style: 'margin:8px; color: var(--text-muted)' }, [
          h(AspButton, { variant: 'link', disabled: true }, () => 'edit'),
        ]),
        // --- variant="destructive" label contrast (§3.108, #7969) ------------
        // A text button, a disabled one, and one on the always-dark AspCard, so
        // the pinned pair is read where the console actually renders it.
        h('section', { id: 'destructive', style: 'margin:8px' }, [
          h(AspButton, { variant: 'destructive' }, () => 'Kill'),
        ]),
        h('section', { id: 'destructive-disabled', style: 'margin:8px' }, [
          h(AspButton, { variant: 'destructive', disabled: true }, () => 'Kill'),
        ]),
        h(AspCard, { id: 'destructive-card', style: 'margin:8px' }, () => [
          h(AspButton, { variant: 'destructive' }, () => 'Kill'),
        ]),
        // Token reference spans for the ink-inherit assertions.
        h('span', { id: 'ref-muted', style: 'color: var(--text-muted)' }, 'ref'),
        h('span', { id: 'ref-brand', style: 'color: var(--brand-primary)' }, 'ref'),
        // Token references for the destructive pair: the SOLID fill it must
        // paint, the MARK fill it must not, and the label ink.
        h('span', { id: 'ref-error-solid', style: 'background: var(--feedback-error-solid)' }, 'ref'),
        h('span', { id: 'ref-error-mark', style: 'background: var(--feedback-error)' }, 'ref'),
        h('span', { id: 'ref-on-dark', style: 'color: var(--text-on-dark)' }, 'ref'),
        // Token references for the primary-hover pair (§3.108-adjacent,
        // #9237): the fill it must paint on hover, and the fill it must NOT
        // (the old --brand-primary-hover/-900, white-on-#e07800 at 3.06:1).
        h('span', { id: 'ref-primary-600', style: 'background: var(--brand-primary-600)' }, 'ref'),
        h('span', { id: 'ref-primary-hover-old', style: 'background: var(--brand-primary-hover)' }, 'ref'),
        // --- ghost and secondary hover (#13188, design c83904) ----------------
        // A ghost on the page and a ghost on the always-dark AspCard: its ink
        // follows whichever surface it lands on, so its hover is read on both.
        // The page section paints the page's own ground and ink, so the
        // composite is the one a page renders.
        h(
          'section',
          {
            id: 'ghost',
            style: 'margin:8px; padding:8px; background: var(--surface-page); color: var(--text-body)',
          },
          [
            h(AspButton, { variant: 'ghost' }, () => 'Draw an icon'),
            h('span', { id: 'secondary' }, [
              h(AspButton, { variant: 'secondary' }, () => 'Cancel'),
            ]),
          ],
        ),
        h(AspCard, { id: 'ghost-card', style: 'margin:8px' }, () => [
          h(AspButton, { variant: 'ghost' }, () => 'Remove'),
        ]),
        // The wash the ghost hover must paint, and the old pair it replaced
        // (--text-body over --brand-primary-alpha), for the must-fail control.
        h('span', { id: 'ref-primary-wash', style: 'background: var(--brand-primary-wash)' }, 'ref'),
        h('span', { id: 'ref-primary-alpha', style: 'background: var(--brand-primary-alpha)' }, 'ref'),
        h('span', { id: 'ref-text-body', style: 'color: var(--text-body)' }, 'ref'),
      ])
  },
}).mount('#app')
