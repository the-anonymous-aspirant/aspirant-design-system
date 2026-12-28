// A LIVE AspTimeSince and AspFreshness with no injected `now`, whose stamp
// starts null and is set after mount, the way a console page sets
// `lastSuccessfulAt` when its first load lands (system_3 #15073). The spec runs
// it under Playwright's fake clock, paused, and mounts it on demand with
// `window.__mount()`, so the live ticks fall at fixed points of that clock.
// `window.__setStamp(ageMs)` sets the stamp to the fake clock's now, less
// `ageMs` (default 0); it may run before `__mount()`. `window.__texts`
// records every text either reading shows, so the spec can assert that one
// never appeared, not just that the last one is right.
import { createApp, h, reactive } from 'vue'

import '../../../build/tokens.css'
import { AspFreshness, AspTimeSince } from '../../../src/index.js'

const state = reactive({ stamp: null })
window.__texts = { live: [], fresh: [] }
window.__setStamp = (ageMs = 0) => {
  state.stamp = Date.now() - ageMs
}

const record = (id, key) => {
  const el = document.getElementById(id)
  const push = () => {
    const text = el.textContent.replace(/\s+/g, ' ').trim()
    const seen = window.__texts[key]
    if (seen[seen.length - 1] !== text) seen.push(text)
  }
  new MutationObserver(push).observe(el, { subtree: true, childList: true, characterData: true })
  push()
}

window.__mount = () => {
  createApp({
    setup() {
      return () =>
        h('div', { style: 'padding:24px;display:flex;flex-direction:column;gap:8px' }, [
          h('div', { id: 'live' }, h(AspTimeSince, { datetime: state.stamp, live: true })),
          h('div', { id: 'fresh' }, h(AspFreshness, { lastSuccessfulAt: state.stamp })),
        ])
    },
  }).mount('#app')
  record('live', 'live')
  record('fresh', 'fresh')
}
