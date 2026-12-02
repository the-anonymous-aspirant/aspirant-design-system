// system_3 #12292: a table's row rules and an open select's edge on the three
// surfaces a table sits on (the page, a card, the elevated surface), so the
// spec can measure the rule against each in both themes.
import { createApp, h, ref } from 'vue'

import '../../../build/tokens.css'
import { AspCard, AspDataTable, AspSelect } from '../../../src/index.js'

const columns = [
  { key: 'day', label: 'Day' },
  { key: 'who', label: 'Who' },
  { key: 'amount', label: 'Amount', align: 'right' },
]
const rows = [
  { id: 1, day: '03.11.2026', who: 'Galerie Nord', amount: '€1,200.00' },
  { id: 2, day: '04.11.2026', who: 'Studio rent', amount: '€640.00' },
  { id: 3, day: '05.11.2026', who: 'Aylin Öztürk', amount: '€90.00' },
]
const options = [
  { value: 'all', label: 'All categories' },
  { value: 'rent', label: 'Studio rent and energy' },
  { value: 'travel', label: 'Travel' },
]

const table = (surface) =>
  h(AspDataTable, { columns, rows, rowKey: 'id', 'data-surface': surface, narrow: 'scroll' })

createApp({
  setup() {
    const pick = ref('all')
    return () => [
      h('section', { 'data-case': 'page' }, [
        table('page'),
        h('div', { style: 'max-width: 16rem; margin-top: 12px' }, [
          h(AspSelect, {
            modelValue: pick.value,
            'onUpdate:modelValue': (v) => (pick.value = v),
            options,
            'aria-label': 'Category',
          }),
        ]),
      ]),
      h('section', { 'data-case': 'card' }, [h(AspCard, null, { default: () => table('card') })]),
      h('section', { 'data-case': 'elevated', class: 'elevated' }, [table('elevated')]),
    ]
  },
}).mount('#app')
