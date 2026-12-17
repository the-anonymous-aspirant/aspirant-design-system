// Wide blocks in authored text (system_3 #14508; §3.162 Decision 7; design ack
// c93013 on #14319). Each region gives the spec a place to stand:
//   - #page: AspContent on the page with a wide table, a narrow table (fits:
//     must add no keyboard stop) and a wide fenced block.
//   - #bubble: the same wide table inside an inbound AspChatBubble, whose
//     content rule breaks words anywhere, plus a long inline code span outside
//     the table, which must keep breaking anywhere.
//   - #own: an own (operator) bubble, a different surface for the fade.
//   - #swap: replaces #page's markdown with a new wide table, so the spec can
//     see the scroller re-wrap a re-render.
import { createApp, h, ref } from 'vue'

import '../../../build/tokens.css'
import '../../../src/fonts/fonts.css'
import { AspContent, AspChatBubble } from '../../../src/index.js'

const WIDE_TABLE = [
  '| Metric | Window | Threshold | Observed | Disposition | Owner |',
  '| --- | --- | --- | --- | --- | --- |',
  '| `verify_queue_wait_seconds` | trailing seven days | 900 seconds | 1,284 seconds | accepted with re-band | aspirant_engineer |',
  '| attestation_drift_count | trailing twenty-four hours | zero | three | fix filed under the standing epic | system_3_manager |',
].join('\n')

const NARROW_TABLE = ['| A | B |', '| --- | --- |', '| 1 | 2 |'].join('\n')

const WIDE_CODE = [
  '```bash',
  's3 action log --kind reconcile_checked --actor-id 204 -- s3 backlog --agent aspirant_engineer --with-a-long-tail',
  '```',
].join('\n')

const SWAPPED_TABLE = [
  '| Swapped | Column two | Column three | Column four | Column five |',
  '| --- | --- | --- | --- | --- |',
  '| replacement_identifier_one | replacement_identifier_two | replacement_identifier_three | four | five |',
].join('\n')

const LONG_IDENTIFIER = "backend.human_review_queue.subject_review_state(conn, 'task', task_id)"

createApp({
  setup() {
    const pageBody = ref(
      `Before the table.\n\n${WIDE_TABLE}\n\nBetween.\n\n${NARROW_TABLE}\n\n${WIDE_CODE}\n\nAfter.`
    )
    return () =>
      h('div', [
        h(
          'button',
          {
            id: 'swap',
            type: 'button',
            onClick: () => {
              pageBody.value = `Swapped.\n\n${SWAPPED_TABLE}`
            },
          },
          'swap'
        ),
        h('section', { id: 'page' }, [
          h(AspContent, { content: pageBody.value, type: 'markdown' }),
        ]),
        h('section', { id: 'bubble' }, [
          h('ul', [
            h(AspChatBubble, { kind: 'agent', sender: 'engineer' }, () =>
              h(AspContent, {
                content: `Read \`${LONG_IDENTIFIER}\` first.\n\n${WIDE_TABLE}`,
                type: 'markdown',
                maxHeight: null,
              })
            ),
          ]),
        ]),
        h('section', { id: 'own' }, [
          h('ul', [
            h(AspChatBubble, { kind: 'operator', sender: 'operator' }, () =>
              h(AspContent, { content: WIDE_TABLE, type: 'markdown', maxHeight: null })
            ),
          ]),
        ]),
      ])
  },
}).mount('#app')
