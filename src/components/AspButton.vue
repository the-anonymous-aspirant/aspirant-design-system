<script setup>
import { computed, resolveDynamicComponent, useAttrs, watchEffect } from 'vue'

const props = defineProps({
  variant: {
    type: String,
    default: 'primary',
    // 'link' (§3.97) is an unboxed inline text-link that stays a real <button>:
    // no box in any state, font/color inherited from the ambient run, underline
    // as the affordance. It amends §3.89's "NO link/text variant" clause.
    validator: (v) => ['primary', 'secondary', 'ghost', 'destructive', 'link'].includes(v),
  },
  // 'icon' is a fixed SQUARE shape (§3.89 / §3.23 rule-4) for a glyph-only
  // button — a fixed ≥44px box, never label-width-driven. The default slot
  // carries the glyph; iconLeft/iconRight are inert in icon mode.
  size: {
    type: String,
    default: 'md',
    validator: (v) => ['sm', 'md', 'lg', 'icon'].includes(v),
  },
  loading: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
  type: {
    type: String,
    default: 'button',
    validator: (v) => ['button', 'submit', 'reset'].includes(v),
  },
  // A button that navigates is a link (§3.23, system_3 #9246): `href` renders
  // an <a>, `to` the app's RouterLink (an <a> with client-side navigation).
  // Same classes and look; `type` and `disabled` are not rendered on a link.
  href: { type: String, default: null },
  to: { type: [String, Object], default: null },
})

const emit = defineEmits(['click'])

const attrs = useAttrs()
const isIcon = computed(() => props.size === 'icon')

// Accessible-name hard gate: an icon-only button has no visible text, so it
// MUST carry an accessible name. Warn in dev when the shape is set and neither
// aria-label nor aria-labelledby is present (§3.89; the a11y counterpart of
// §3.85's "the control must not silently render a mismatched affordance").
if (import.meta.env?.DEV) {
  watchEffect(() => {
    if (isIcon.value && !attrs['aria-label'] && !attrs['aria-labelledby']) {
      // eslint-disable-next-line no-console
      console.warn(
        '[AspButton] size="icon" has no accessible name — pass aria-label or aria-labelledby.',
      )
    }
  })
}

const isBlocked = computed(() => props.disabled || props.loading)

// The DS takes no vue-router dependency: `to` resolves whatever RouterLink the
// app registered, and without one a string `to` is a plain href.
const routerLink = computed(() => {
  if (props.to == null) return null
  const c = resolveDynamicComponent('RouterLink')
  return typeof c === 'string' ? null : c
})
const isLink = computed(() => props.href != null || props.to != null)

const tag = computed(() => {
  if (!isLink.value) return 'button'
  if (routerLink.value && !isBlocked.value) return routerLink.value
  return 'a'
})

const rootAttrs = computed(() => {
  if (!isLink.value) {
    return { type: props.type, disabled: isBlocked.value }
  }
  // A blocked link has nowhere to go: no href, out of the tab order, and named
  // disabled to assistive tech. The click handler swallows any click.
  if (isBlocked.value) {
    return { role: 'link', 'aria-disabled': 'true', tabindex: '-1' }
  }
  const out = routerLink.value ? { to: props.to } : { href: props.href ?? props.to }
  // A new tab must not hand the opener to the page it opens.
  if (attrs.target === '_blank' && attrs.rel == null) out.rel = 'noopener noreferrer'
  return out
})

const classes = computed(() => ({
  btn: true,
  [`btn--${props.variant}`]: true,
  [`btn--size-${props.size}`]: true,
  'btn--loading': props.loading,
}))

const onClick = (event) => {
  if (isBlocked.value) {
    event.preventDefault()
    event.stopPropagation()
    return
  }
  emit('click', event)
}
</script>

<template>
  <component
    :is="tag"
    v-bind="rootAttrs"
    :class="classes"
    :aria-busy="loading || undefined"
    @click="onClick"
  >
    <span v-if="$slots.iconLeft && !loading && !isIcon" class="btn__icon btn__icon--left">
      <slot name="iconLeft" />
    </span>
    <span v-if="loading" class="btn__spinner" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="1em" height="1em">
        <circle
          cx="12"
          cy="12"
          r="9"
          fill="none"
          stroke="currentColor"
          stroke-width="3"
          stroke-linecap="round"
          stroke-dasharray="14 42"
        />
      </svg>
    </span>
    <!-- Icon mode: the glyph rides the default slot with NO .btn__label wrapper,
         so it centres in the square instead of being padded to a text pill. -->
    <slot v-if="isIcon && !loading" />
    <span v-else-if="!isIcon" class="btn__label"><slot /></span>
    <span v-if="$slots.iconRight && !loading && !isIcon" class="btn__icon btn__icon--right">
      <slot name="iconRight" />
    </span>
  </component>
</template>

<style scoped>
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-xs);
  border: 1px solid transparent;
  border-radius: var(--radius-md);
  cursor: pointer;
  font-family: var(--font-family-base);
  font-weight: var(--font-weight-medium);
  line-height: 1;
  transition: background var(--transition-fast), border-color var(--transition-fast),
    color var(--transition-fast), box-shadow var(--transition-fast),
    transform var(--transition-fast);
  user-select: none;
  white-space: nowrap;
  appearance: none;
  /* Rendered as a link (href/to), it is still a button to look at: no UA or app
     link underline. variant="link" sets its own, later in the cascade. */
  text-decoration: none;
}

/* Size — sm/md/lg are PADDING-DRIVEN by design. md and lg clear the 24px WCAG
   2.5.8 (AA) target-size floor on padding alone (§3.99 Tier 1), but sm does
   not: measured with getBoundingClientRect it renders 23.59px tall (327
   buttons on 12 console routes, #9104 B3-3), and an icon-only sm (AspFreshness'
   trigger) 23.59 x 23.59. So sm alone carries a 24px minimum in both
   dimensions (§3.119 decision 5, system_3 #9139); its padding and font size
   are unchanged. The 44px Tier-2 touch target is deliberately NOT applied
   here — it is reserved for controls small in BOTH dimensions (size="icon"
   above) or standalone touch-first affordances. AspFreshness' trigger is one,
   and takes the 44px in its own component (system_3 #9241). Ruling: §3.99 /
   #4461. */
.btn--size-sm {
  padding: var(--space-2xs) var(--space-sm);
  font-size: var(--text-sm);
  min-height: 24px;
  min-width: 24px;
}
.btn--size-md {
  padding: var(--space-xs) var(--space-md);
  font-size: var(--text-base);
}
.btn--size-lg {
  padding: var(--space-sm) var(--space-lg);
  font-size: var(--text-lg);
}
/* Icon-only: a FIXED square (§3.89), never label-width-driven. The 44px is the
   §3.99 Tier-2 touch target — WCAG 2.5.5 (Enhanced) / Apple HIG + Material touch
   guidance, NOT the 2.5.8 AA floor (which is 24px): an icon-only control is
   small in BOTH dimensions, with no label to widen it, so it earns the enhanced
   target. Padding is zeroed and width/height pinned so a lone glyph centres (via
   the flex container) in a square hit target rather than a pill. */
.btn--size-icon {
  padding: 0;
  width: 44px;
  height: 44px;
  min-width: 44px;
  min-height: 44px;
  flex: none;
  font-size: var(--text-lg);
}

/* Variants */
.btn--primary {
  background: var(--brand-primary);
  /* Brand amber is light in EVERY theme, so its ink must not flip with the
     theme. --text-on-light did flip (#e0e0e0 in dark), which put light ink on
     an amber button: measured 1.36:1. Task-#2417. */
  color: var(--text-on-fixed-light);
}
/* Hover used to swap BOTH the fill and the ink to --brand-primary-hover
   (#e07800) / --text-on-dark (white): white on #e07800 is 3.06:1, under the
   4.5:1 text floor (WCAG 1.4.3 has no hover exemption). --brand-primary-hover
   stays as-is for its other consumers (GameTimeline.vue, Assets.vue text ink);
   this rule stops reading it. Keeping the SAME ink as rest (--text-on-fixed-
   light, #424242 — never flips with theme, same reasoning as line 206 above)
   and darkening only the fill one ramp step, to --brand-primary-600 (#ffa000,
   not --brand-primary-hover/-900's #e07800), clears the floor: #424242 on
   #ffa000 measures 4.92:1, in both themes, since neither token flips.
   Task-#9237. */
.btn--primary:hover:not(:disabled) {
  background: var(--brand-primary-600);
  color: var(--text-on-fixed-light);
}

.btn--secondary {
  background: var(--surface-elevated);
  color: var(--text-body);
  border-color: var(--border-subtle);
}
/* Hover moves the border only. The label keeps --text-body on
   --surface-elevated (9.55:1 light, 9.57:1 dark). It used to swap to
   --brand-primary-hover, which reads 2.91:1 on the light surface.
   Task-#13188, design ruling c83904. */
.btn--secondary:hover:not(:disabled) {
  border-color: var(--brand-primary);
}

.btn--ghost {
  background: transparent;
  /* Brand amber cannot be the raw label ink here. A ghost button has no
     background, so it lands on whatever surface the consumer provides, and
     those have opposite polarity: --brand-primary measures 1.41:1 on the light
     page but 5.60:1 on a dark card. No single amber clears 4.5:1 on both --
     sweeping the amber hue family tops out at 2.81:1.

     Mixing a darker brand step into currentColor keeps the amber identity
     while inheriting the surface's polarity: on a light surface currentColor
     is dark ink and the result darkens; on a dark card it is white and the
     result stays bright. Worst case 4.80:1, on the light page. Task-#2419. */
  color: color-mix(in srgb, var(--brand-primary-800) 40%, currentColor);
  border-color: transparent;
}
/* Hover changes only the ground. The label keeps the resting ink above, which
   follows the surface; a fixed --text-body over the 51% --brand-primary-alpha
   read 2.60:1 on the light theme's dark card and 3.83:1 on the dark page.
   The 12% wash keeps that ink at 4.55:1 or more on the light page, the dark
   page and the dark card in both themes. Task-#13188, design ruling c83904. */
.btn--ghost:hover:not(:disabled) {
  background: var(--brand-primary-wash);
}

/* The label is TEXT on a filled surface, so the fill is the SOLID token, not
   the --feedback-error mark fill (§3.108: mark fills are tuned to the 3:1
   graphics floor, text takes 4.5:1). White on --feedback-error #ff3739 is
   3.59:1; on --feedback-error-solid #c62828 it is 5.62:1, in both themes (the
   solid is not theme-keyed). Hover may only DARKEN from here -- lightening
   toward #ff3739 walks back under the floor. button.spec.js pins the resolved
   pair at rest and on hover. Task #7969. */
.btn--destructive {
  background: var(--feedback-error-solid);
  color: var(--text-on-dark);
}
.btn--destructive:hover:not(:disabled) {
  filter: brightness(0.92);
}

/* Link variant (§3.97): an unboxed inline text-link that is still a real
   <button>. NO box in any state — zero padding, no border, no fill, no radius,
   no min-height box — so it reads as a word inside a run of text, not a pill.
   Declared AFTER the size rules so `font: inherit` and `padding: 0` win the
   cascade over the size-prop metrics: `size` is inert for this variant's box.
   `font: inherit` sizes it from the ambient run; `color: inherit` means the ink
   FOLLOWS THE SETTER (§3.18) — the consumer's ambient/call-site colour decides
   it (muted for NodeDetailPanel, --brand-primary for ValuationStatement), never
   a hardcoded brand. The underline is the non-colour affordance (§3.29–§3.31 /
   §3.72), since inherited colour is not a reliable one. It keeps the shared
   :focus-visible ring and :disabled semantics below. */
.btn--link {
  padding: 0;
  border: none;
  background: transparent;
  border-radius: 0;
  min-block-size: 0;
  font: inherit;
  color: inherit;
  text-decoration: underline;
}
/* Hover strengthens the affordance WITHOUT re-boxing (a fill would re-pill it):
   a thicker underline, not a background. */
.btn--link:hover:not(:disabled) {
  text-decoration-thickness: 2px;
}

/* Focus */
.btn:focus-visible {
  outline: none;
  box-shadow: var(--shadow-focus);
}

/* Disabled + loading. A blocked link has no :disabled, so it is matched by
   its aria-disabled, and takes no pointer events so no hover state applies. */
.btn:disabled,
.btn[aria-disabled='true'],
.btn--loading {
  opacity: 0.6;
  cursor: not-allowed;
}
.btn[aria-disabled='true'] {
  pointer-events: none;
}
.btn--loading {
  cursor: progress;
}

/* Active feedback */
.btn:not(:disabled):active {
  transform: translateY(1px);
}

/* Spinner */
.btn__spinner {
  display: inline-flex;
  animation: btn-spin var(--transition-layout) linear infinite;
}

@keyframes btn-spin {
  to { transform: rotate(360deg); }
}

@media (prefers-reduced-motion: reduce) {
  .btn__spinner { animation: none; }
  .btn { transition: none; }
}

.btn__icon {
  display: inline-flex;
  align-items: center;
}
</style>
