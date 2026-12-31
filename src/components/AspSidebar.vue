<script setup>
import { computed, provide, watch } from 'vue'
import { SHELL_MOBILE_QUERY, useMobile } from '../composables/useMobile.js'

const props = defineProps({
  collapsed: { type: Boolean, default: false },
  width: { type: String, default: '240px' },
  collapsedWidth: { type: String, default: '60px' },
  hideOnMobile: { type: Boolean, default: false },
  showToggle: { type: Boolean, default: true },
})

const emit = defineEmits(['update:collapsed'])

const { isMobile } = useMobile()

// On mobile the collapsed prop toggles overlay visibility (collapsed = hidden).
const mobileHidden = computed(() => isMobile.value && props.collapsed)

const rootStyle = computed(() => {
  if (isMobile.value) return { width: props.width }
  return { width: props.collapsed ? props.collapsedWidth : props.width }
})

const rootClasses = computed(() => ({
  sidebar: true,
  'sidebar--collapsed': props.collapsed && !isMobile.value,
  'sidebar--mobile': isMobile.value,
  'sidebar--mobile-hidden': mobileHidden.value,
  'sidebar--hidden': isMobile.value && props.hideOnMobile,
}))

// The desktop rail state the header/footer slots receive. On mobile `collapsed`
// means "overlay hidden", not "rail", so the slots always get false there.
const railCollapsed = computed(() => props.collapsed && !isMobile.value)
// AspSidebarLink reads the rail state to show its label tooltip and keep its
// accessible name while the label is hidden (§3.119 R6, system_3 #9138).
provide('aspSidebar', { railCollapsed })

const overlayVisible = computed(
  () => isMobile.value && !mobileHidden.value && !props.hideOnMobile
)

const toggle = () => {
  emit('update:collapsed', !props.collapsed)
}

// `collapsed` is the desktop rail state AND, on mobile, "overlay hidden". Going
// mobile collapses it so the overlay starts closed; coming back restores the
// rail the viewer had (§3.120 Q12, system_3 #9181), not a leftover collapse.
// Per instance and not persisted; a sidebar mounted at a mobile width comes
// back expanded.
let lastDesktopCollapsed = false
// useMobile starts false and reads the real width on mount, so a sidebar
// mounted narrow sees one false → true change that is the mount reading, not a
// narrowing: its `collapsed` then is no desktop state to restore.
let mountReading =
  typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(SHELL_MOBILE_QUERY).matches

watch(isMobile, (nowMobile, wasMobile) => {
  if (nowMobile && !wasMobile) {
    if (mountReading) mountReading = false
    else lastDesktopCollapsed = props.collapsed
    if (!props.collapsed) emit('update:collapsed', true)
  } else if (!nowMobile && wasMobile) {
    emit('update:collapsed', lastDesktopCollapsed)
  }
})
</script>

<template>
  <div v-if="overlayVisible" class="sidebar-overlay" @click="toggle" />
  <aside :class="rootClasses" :style="rootStyle" aria-label="Primary navigation">
    <div v-if="$slots.header" class="sidebar__header">
      <slot name="header" :collapsed="railCollapsed" />
    </div>
    <nav class="sidebar__links">
      <slot />
    </nav>
    <div v-if="$slots.footer" class="sidebar__footer">
      <slot name="footer" :collapsed="railCollapsed" />
    </div>
    <div v-if="showToggle" class="sidebar__toggle-band">
      <button
        class="sidebar__toggle"
        type="button"
        :aria-expanded="!collapsed"
        :aria-label="collapsed ? 'Expand sidebar' : 'Collapse sidebar'"
        @click="toggle"
      >
        <span aria-hidden="true">{{ isMobile ? '✕' : (collapsed ? '›' : '‹') }}</span>
      </button>
    </div>
  </aside>
</template>

<style scoped>
.sidebar {
  position: relative;
  display: flex;
  flex-direction: column;
  background: var(--surface-card);
  color: var(--text-on-dark);
  min-height: 100vh;
  transition: width var(--transition-moderate);
  font-family: var(--font-family-base);
  z-index: var(--z-index-sticky, 500);
  border-right: 1px solid var(--surface-card-inner);
}

.sidebar__header {
  padding: var(--space-md);
  border-bottom: 1px solid var(--surface-card-inner);
  /* Brand block (§3.8: "bigger + centered at the top of the sidebar"). The
     content is the consumer's; the slot receives { collapsed } so it can
     swap to its short form ("S3") in the rail, where the header stays. */
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  font-size: var(--text-xl);
  font-weight: var(--font-weight-bold);
  color: var(--text-heading-card);
}

.sidebar--collapsed .sidebar__header {
  padding: var(--space-sm) var(--space-2xs);
}

.sidebar__links {
  display: flex;
  flex-direction: column;
  gap: var(--space-2xs);
  padding: var(--space-sm);
  flex: 1;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: var(--brand-accent) var(--surface-card);
}

.sidebar__links::-webkit-scrollbar {
  width: 6px;
}
.sidebar__links::-webkit-scrollbar-thumb {
  background: var(--brand-accent);
  border-radius: 3px;
}

.sidebar__footer {
  padding: var(--space-md);
  border-top: 1px solid var(--surface-card-inner);
}

.sidebar__toggle {
  width: var(--space-lg);
  height: var(--space-lg);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background var(--transition-fast), color var(--transition-fast);
}
.sidebar__toggle:focus-visible {
  outline: none;
  box-shadow: var(--shadow-focus);
}

/* Desktop (§3.12): the sidebar is a viewport-tall column that stays in view on a
   long page, and its list scrolls inside it (system_3 #15316, design ack c100264
   on 12-29 walk finding X:5). Before, the aside was min-height 100vh and grew
   with its list, so the list never scrolled and a sticky chevron sat over
   whichever entry reached the viewport's bottom edge ("Artifacts" at 1440 with
   Agents open). 100dvh after 100vh: on a tablet (the rail starts at 768px) the
   browser toolbars make 100vh taller than what is visible. */
.sidebar:not(.sidebar--mobile) {
  position: sticky;
  top: 0;
  align-self: flex-start;
  min-height: 0;
  height: 100vh;
  height: 100dvh;
}
.sidebar:not(.sidebar--mobile) .sidebar__header,
.sidebar:not(.sidebar--mobile) .sidebar__footer,
.sidebar:not(.sidebar--mobile) .sidebar__toggle-band {
  flex-shrink: 0;
}
/* A flex item's min-height defaults to its content; 0 lets the list shrink to
   the space left and scroll, so nothing below it is pushed out of the column. */
.sidebar:not(.sidebar--mobile) .sidebar__links {
  min-height: 0;
}

/* The chevron sits in a footer band below the list, which the list cannot
   reach, at the sidebar's BOTTOM edge (§3.12), inside the rail, never over the
   consumer's header title (system_3 #7972) or an entry (#15316). One rule
   separates the list from the band: the band's own, or, when the consumer's
   footer slot is shown above it, that slot's border-top and no second one. */
.sidebar:not(.sidebar--mobile) .sidebar__toggle-band {
  display: flex;
  justify-content: center;
  border-top: 1px solid var(--surface-card-inner);
}
.sidebar:not(.sidebar--mobile):not(.sidebar--collapsed) .sidebar__footer + .sidebar__toggle-band {
  border-top: none;
}
.sidebar:not(.sidebar--mobile) .sidebar__toggle {
  margin: var(--space-xs) 0 var(--space-sm);
  border: none;
  border-radius: var(--radius-md);
  background: var(--surface-card);
  color: var(--text-muted);
  font-size: var(--text-lg);
}
.sidebar:not(.sidebar--mobile) .sidebar__toggle:hover {
  color: var(--text-on-dark);
}

/* Mobile: the ✕ keeps its original placement and look, unchanged. */
.sidebar--mobile .sidebar__toggle {
  position: absolute;
  top: var(--space-sm);
  right: calc(-1 * var(--space-md));
  border-radius: var(--radius-full);
  border: 1px solid var(--surface-card-inner);
  background: var(--surface-card);
  color: var(--text-on-dark);
}
.sidebar--mobile .sidebar__toggle:hover {
  /* No colour override: the base rule's --text-on-dark is correct here. The
     hover surface is amber-over---surface-card, i.e. still dark chrome. */
  background: var(--brand-primary-alpha);
}

/* Collapsed desktop: hide label text of child links via CSS attribute selector
   so consumers using AspSidebarLink automatically compact. Consumers using other
   link renderers can opt-in with the .sidebar-link__label class. */
.sidebar--collapsed :deep(.sidebar-link__label),
.sidebar--collapsed :deep(.sidebar-link__badge),
.sidebar--collapsed .sidebar__footer {
  display: none;
}

/* Mobile overlay pattern — full-height off-canvas that slides in from left. */
.sidebar--mobile {
  position: fixed;
  top: 0;
  left: 0;
  transform: translateX(0);
  transition:
    transform var(--transition-moderate),
    box-shadow var(--transition-moderate);
  box-shadow: var(--shadow-lg);
  z-index: var(--z-index-modal, 1000);
}

/* Hidden off-canvas, the sidebar sheds its shadow (§3.119 decision 2, system_3
   #9135): translated by -100% it still cast --shadow-lg ~20px into the page,
   a grey ramp at x = 0-22 on every phone route (#9104 B1-12). */
.sidebar--mobile.sidebar--mobile-hidden {
  transform: translateX(-100%);
  box-shadow: none;
}

.sidebar--hidden {
  display: none;
}

.sidebar-overlay {
  position: fixed;
  inset: 0;
  /* Same wash as AspModal — tokenised when the modal needed it, identical value. */
  background: var(--surface-scrim);
  z-index: calc(var(--z-index-modal, 1000) - 1);
  animation: sidebar-overlay-fade-in var(--transition-fast) ease-out;
}

@keyframes sidebar-overlay-fade-in {
  from { opacity: 0; }
  to   { opacity: 1; }
}

@media (prefers-reduced-motion: reduce) {
  .sidebar,
  .sidebar--mobile { transition: none; }
  .sidebar-overlay { animation: none; }
}
</style>
