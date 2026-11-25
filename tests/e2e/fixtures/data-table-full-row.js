// A full row (system_3 #12301): Transactions' shape, where row 2 was removed
// and stands as one line across every column, "Removed: … " with a Restore.
// The table is interactive; #clicks counts row clicks and #restored names
// the line whose Restore was pressed.
//
// ?width=<px> sets #box (below 640 the table cards); ?theme=dark.
import { createApp, h, ref } from 'vue'

import '../../../build/tokens.css'
import { AspButton, AspDataTable } from '../../../src/index.js'

const params = new URLSearchParams(location.search)
const width = params.get('width') || '1100'

const COLUMNS = [
  { key: 'paid_on', label: 'Date paid', width: '110px' },
  { key: 'who', label: 'Who and what for', role: 'identity' },
  { key: 'category', label: 'Category', width: '140px' },
  { key: 'amount', label: 'Amount', width: '110px', align: 'right', role: 'figure' },
  { key: 'actions', label: '', sortable: false, width: '90px' },
]
const ROWS = [
  { id: 1, paid_on: '2026-09-28', who: 'Max Platzhalter · Tattoo (small)', category: 'Paid work', amount: '€60.00' },
  { id: 2, paid_on: '2026-09-20', who: 'Galerie Beispiel · Tattoo', category: 'Paid work', amount: '€220.00', line: 'Removed: Galerie Beispiel, €220.00. Taken off its draft.' },
  { id: 3, paid_on: '2026-09-12', who: 'Studio Erfunden · Wandbild', category: 'Paid work', amount: '€480.00' },
]

createApp({
  setup() {
    const clicks = ref(0)
    const restored = ref('')
    return () =>
      h('div', [
        h('div', { id: 'box', class: 'fixed', style: `width:${width}px` }, [
          h(
            AspDataTable,
            {
              columns: COLUMNS,
              rows: ROWS,
              rowKey: 'id',
              interactive: true,
              fullRow: (row) => !!row.line,
              rowAttrs: (row) => ({ 'data-test': row.line ? 'line' : 'row' }),
              onRowClick: () => (clicks.value += 1),
            },
            {
              'cell-actions': () => h(AspButton, { variant: 'secondary', size: 'sm' }, () => 'Edit'),
              'full-row': ({ row }) =>
                h('span', { class: 'line' }, [
                  h('span', { 'data-test': 'line-text' }, row.line),
                  h(AspButton, { variant: 'secondary', size: 'sm', 'data-test': 'line-restore', onClick: () => (restored.value = String(row.id)) }, () => 'Restore'),
                ]),
            },
          ),
        ]),
        h('p', { id: 'clicks' }, String(clicks.value)),
        h('p', { id: 'restored' }, restored.value),
      ])
  },
}).mount('#app')
