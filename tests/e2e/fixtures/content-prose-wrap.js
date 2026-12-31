// A bare token wider than a phone's column (system_3 #15330, design ack
// c100518): a 60-character path with no break point, in prose, beside a
// fenced block with the same token, which keeps its own horizontal scroll.
// A table cell holding it stays `normal`, so the table scrolls in its box.
// In a chat bubble, the prose keeps the bubble's `anywhere`.
import { createApp, h } from 'vue'

import '../../../build/tokens.css'
import { AspChatBubble, AspContent } from '../../../src/index.js'

// 60 characters with no break opportunity: letters, digits, `_` and `.` only
// (a hyphen or a slash can already be a soft break, which would hide the rule).
export const LONG_TOKEN = 'adherence.fleet_rule_stopped.system_3_engineer.dwell_window4'

createApp({
  setup() {
    return () =>
      h('div', [
        h('section', { id: 'prose' }, [
          h(AspContent, {
            content: `The filer keys on ${LONG_TOKEN} for this row.\n\n\`\`\`\n${LONG_TOKEN}\n\`\`\``,
            type: 'markdown',
          }),
        ]),
        // A bubble's prose keeps the bubble's `anywhere` (c100535 on #15330).
        h('section', { id: 'bubble' }, [
          h(AspChatBubble, { kind: 'agent', sender: 'engineer' }, () => [
            h(AspContent, { content: `The filer keys on ${LONG_TOKEN} for this row.`, type: 'markdown' }),
          ]),
        ]),
        h('section', { id: 'table' }, [
          h(AspContent, {
            content: `| key | note |\n| --- | --- |\n| ${LONG_TOKEN} | one row |`,
            type: 'markdown',
          }),
        ]),
      ])
  },
}).mount('#app')
