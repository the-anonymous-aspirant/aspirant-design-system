// AspDataTable's own sort with empty values (system_3 #13370): the Clients
// shape, where a client may have no contact or PayPal email, and an "Issued"
// column where a row has no date. An empty value (null, undefined, '' or [])
// sorts last whichever way its column is sorted, and two empty values keep
// their order. Every name is invented. Seven rows, so the card list (below
// 640px) has its "Sort by" bar.
//
// ?width=<px> sets #box (below 640 the table cards); ?theme=dark.
import { createApp, h } from 'vue'

import '../../../build/tokens.css'
import { AspDataTable } from '../../../src/index.js'

const params = new URLSearchParams(location.search)
const width = params.get('width') || '1100'

const COLUMNS = [
  { key: 'name', label: 'Client', role: 'identity' },
  { key: 'issued', label: 'Issued', width: '120px' },
  { key: 'contact', label: 'Contact', width: '190px' },
  { key: 'paypal', label: 'PayPal email', width: '190px' },
  { key: 'total', label: 'Total', width: '90px', align: 'right', role: 'figure' },
]
// Each column holds one kind of empty value, so each kind can be seen to fail
// on its own: "Issued" a null, "Contact" an empty string. "PayPal email"
// holds both, in a known order (Galerie Nord, then Mara Esempio), which the
// sort keeps in both directions.
const ROWS = [
  { id: 1, name: 'Atelier Ost', issued: '2026-10-03', contact: 'ost@example.test', paypal: 'atelier@example.test', total: 120 },
  { id: 2, name: 'Galerie Nord', issued: null, contact: 'nord@example.test', paypal: null, total: 470 },
  { id: 3, name: 'Studio Sued', issued: '2026-11-14', contact: '', paypal: 'studio@example.test', total: 800 },
  { id: 4, name: 'Mara Esempio', issued: '2026-09-21', contact: 'mara@example.test', paypal: '', total: 95 },
  { id: 5, name: 'Luca Beispiel', issued: '2026-11-02', contact: 'luca@example.test', paypal: 'luca@example.test', total: 1500 },
  { id: 6, name: 'Ada Muster', issued: '2026-08-30', contact: 'ada@example.test', paypal: 'ada@example.test', total: 60 },
  { id: 7, name: 'Nina Platzhalter', issued: '2026-07-15', contact: 'nina@example.test', paypal: 'nina@example.test', total: 30 },
]

createApp({
  setup() {
    return () =>
      h('div', { id: 'box', class: 'fixed', style: `width:${width}px` }, [
        h(AspDataTable, {
          columns: COLUMNS,
          rows: ROWS,
          rowKey: 'id',
          rowAttrs: (row) => ({ 'data-name': row.name }),
        }),
      ])
  },
}).mount('#app')
