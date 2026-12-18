// How wide a table is once it overflows its AspContent box (system_3 #14514;
// §3.162 Decision 7 as amended by #14513). Each region holds the same four
// tables, so the spec reads each rule on the page and in both bubbles:
//   - WIDE: #14508's wide table. It overflows at 390 and 360, so it takes its
//     cells' width, each cell up to min(30ch, the box). It fits at 1440.
//   - NARROW and PROSE: tables that fit. They keep the default layout, at the
//     scroller's full width, with no scroll and no keyboard stop.
//   - CODE: one identifier longer than the cap (kept whole, so its column
//     widens), and code with spaces in the next column (wraps at the cap).
//     They sit in separate columns: in one, the spaced code would wrap at the
//     widened column instead.
//   - MIXED: prose with a code token longer than the cap in one cell, as the
//     console's configuration inventory has (system_3 #14575). The cell widens
//     to the token, not to its whole text on one line, and the prose wraps.
// #page keeps AspContent's own 480px box, as a real page does; the bubbles
// grow to their content.
import { createApp, h } from 'vue'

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

const PROSE_TABLE = [
  '| Term | Meaning |',
  '| --- | --- |',
  '| queue wait | the time a run waits for headroom before it starts |',
  '| re-band | a threshold moved after a measured week |',
].join('\n')

const CODE_TABLE = [
  '| Identifier | Command | Note |',
  '| --- | --- | --- |',
  '| `backend.human_review_queue.subject_review_state_for_task` | `s3 action log --kind reconcile_checked --actor-id 204 -- s3 backlog` | short |',
].join('\n')

const MIXED_TABLE = [
  '| Setting | Read site | Default |',
  '| --- | --- | --- |',
  '| database URL | read once at startup by `backend/db.py::get_connection_string_for_role`, then cached for the life of the process | none |',
].join('\n')

const BODY = `Before.\n\n${WIDE_TABLE}\n\nA table that fits.\n\n${NARROW_TABLE}\n\nA prose table.\n\n${PROSE_TABLE}\n\nCode in cells.\n\n${CODE_TABLE}\n\nProse and code in one cell.\n\n${MIXED_TABLE}\n\nAfter.`

createApp({
  render: () =>
    h('div', [
      h('section', { id: 'page' }, [h(AspContent, { content: BODY, type: 'markdown' })]),
      h('section', { id: 'bubble' }, [
        h('ul', [
          h(AspChatBubble, { kind: 'agent', sender: 'engineer' }, () =>
            h(AspContent, { content: BODY, type: 'markdown', maxHeight: null })
          ),
        ]),
      ]),
      h('section', { id: 'own' }, [
        h('ul', [
          h(AspChatBubble, { kind: 'operator', sender: 'operator' }, () =>
            h(AspContent, { content: BODY, type: 'markdown', maxHeight: null })
          ),
        ]),
      ]),
    ]),
}).mount('#app')
