// AspSplitPane pinPrimary fixture (system_3 #15491, §3.204 Decision 2).
//
// One split pane on the page, with the page as its scroller. Query parameters
// set the case the spec reads:
//   h=<px>     the primary pane's content height (default 250)
//   pin=0      leave pinPrimary off (default on), the control for every rect
//   open=0     start closed (default open), so the spec can open it and read
//              where the open watcher lands the secondary
//   theme=dark (read by the HTML) the dark theme
// The secondary holds 2000px of striped content, so anything scrolling under
// a pane that failed to paint its surface would show through.
import { createApp, h, ref } from 'vue'

import '../../../build/tokens.css'
import { AspSplitPane } from '../../../src/index.js'

const q = new URLSearchParams(location.search)
const primaryHeight = Number(q.get('h') || 250)
const pin = q.get('pin') !== '0'

createApp({
  setup() {
    const open = ref(q.get('open') !== '0')
    return () =>
      h('div', { class: 'page' }, [
        h(
          'button',
          { id: 'toggle', type: 'button', onClick: () => (open.value = !open.value) },
          'toggle detail'
        ),
        h(
          AspSplitPane,
          {
            open: open.value,
            pinPrimary: pin,
            secondaryLabel: 'Panel',
            onClose: () => (open.value = false),
          },
          {
            primary: () =>
              h(
                'div',
                { id: 'board', style: `height:${primaryHeight}px` },
                `board, ${primaryHeight}px`
              ),
            secondary: () =>
              h('div', {
                id: 'panel',
                style:
                  'height:2000px;background:repeating-linear-gradient(0deg,rgb(255,0,0) 0 20px,rgb(0,0,255) 20px 40px)',
              }),
          }
        ),
      ])
  },
}).mount('#app')
