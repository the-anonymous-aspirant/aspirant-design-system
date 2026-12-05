// AspDateInput (system_3 #12810, §3.184). The story's variants, rendered for
// date-input.spec.js, with an AspInput beside them for the parity checks.
// ?theme=dark sets [data-theme='dark']; ?modal=1 opens an AspModal holding an
// empty field. window.__events logs what each field emits, and what a native
// `input` listener on the input (through $attrs) hears.
import { createApp, h, reactive } from 'vue'

import '../../../build/tokens.css'
import { AspCard, AspDateInput, AspInput, AspModal } from '../../../src/index.js'

const q = new URLSearchParams(location.search)
const withModal = q.get('modal') === '1'
window.__events = []
const log = (id, kind, value) => window.__events.push({ id, kind, value })

const values = reactive({
  'date-empty': '',
  'date-filled': '2026-12-20',
  'dt-empty': '',
  'dt-filled': '2026-12-20T09:30',
  'date-null': null,
  roundtrip: '',
  'roundtrip-dt': '',
  hinted: '',
  errored: '2026-12-20',
  required: '2026-12-20',
  disabled: '2026-12-20',
  readonly: '2026-12-20',
  clearable: '2026-12-20',
  'clearable-empty': '',
  'clearable-long': '2026-12-20',
  rensa: '2026-12-20',
  'no-label': '',
  card: '',
  'card-filled': '2026-12-20',
  modal: '',
  bad: '',
  'strip-one': '',
  'strip-two': '',
})

const field = (id, props = {}) =>
  h('div', { class: 'probe', id, style: 'max-width: 360px' }, [
    h(AspDateInput, {
      label: props.label === undefined ? 'Due date' : props.label,
      ...props,
      'data-test': id,
      modelValue: values[id],
      'onUpdate:modelValue': (v) => {
        values[id] = v
        log(id, 'update', v)
      },
      onChange: (v) => log(id, 'change', v),
      onInput: () => log(id, 'native-input', null),
    }),
    h('output', { 'data-value': id }, String(values[id])),
  ])

// ?strip=1 (system_3 #13541): two hinted date fields side by side, as a
// two-column form lays them out at 390. One label fits on one line, the other
// wraps to two, so the mark sits over the control's right end at both heights.
const stripFields = () =>
  h('form', { novalidate: true, style: 'padding:16px;display:grid;grid-template-columns:1fr 1fr;gap:12px;max-width:390px;box-sizing:border-box' }, [
    field('strip-one', { label: 'Work from', labelHint: 'The first day of the work.' }),
    field('strip-two', { label: 'The last day of the work (optional)', labelHint: 'Leave empty for one day.' }),
  ])

createApp({
  setup() {
    const text = reactive({ v: 'abc' })
    if (q.get('strip') === '1') return stripFields
    return () =>
      h('form', { novalidate: true, style: 'padding:24px;display:flex;flex-direction:column;gap:16px' }, [
        h('div', { class: 'probe', id: 'text', style: 'max-width: 360px' }, [
          h(AspInput, {
            label: 'Text',
            modelValue: text.v,
            'onUpdate:modelValue': (v) => (text.v = v),
            'data-test': 'text',
          }),
        ]),
        field('date-empty'),
        field('date-filled'),
        field('dt-empty', { type: 'datetime-local', label: 'Opens at' }),
        field('dt-filled', { type: 'datetime-local', label: 'Opens at' }),
        field('date-null'),
        field('roundtrip', { label: 'Round trip' }),
        field('roundtrip-dt', { type: 'datetime-local', label: 'Round trip time' }),
        field('hinted', { hint: 'Leave empty for no limit.' }),
        field('errored', { error: 'This date is in the future.' }),
        field('required', { required: true, clearable: true }),
        field('disabled', { disabled: true, clearable: true }),
        field('readonly', { readonly: '', clearable: true }),
        field('clearable', { clearable: true }),
        field('clearable-empty', { clearable: true, emptyText: 'No limit' }),
        field('clearable-long', {
          clearable: true,
          label: 'The last day this hunt accepts a found card, in Berlin time',
        }),
        field('rensa', { clearable: true, clearLabel: 'Rensa', label: 'Slutdatum' }),
        field('no-label', { label: null, 'aria-label': 'Filter from' }),
        h('section', { id: 'card-section' }, [
          h(AspCard, null, () => [field('card', { surface: 'card' }), field('card-filled', { surface: 'card' })]),
        ]),
        q.get('bad') === '1' ? field('bad', { type: 'time', label: 'Bad type' }) : null,
        withModal
          ? h(AspModal, { open: true, title: 'Hunt times' }, () => [field('modal', { label: 'Opens at' })])
          : null,
      ])
  },
}).mount('#app')
