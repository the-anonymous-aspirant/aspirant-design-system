// Drives AspInput through a template ref, the way a consumer with an inline
// rename or an inline create does: open the affordance, put the caret in the
// field, and (for rename) select the text so the first keystroke replaces it.
//
// The buttons call the EXPOSED methods rather than reaching for the DOM node,
// because the exposure is the thing under test. Without it, `ref` yields the
// component instance, `.focus` is undefined, and the affordance degrades
// silently — no error, no failing assertion, just a caret that never arrives.
import { createApp, h, onMounted, reactive, ref } from 'vue'

import '../../../build/tokens.css'
import { AspInput } from '../../../src/index.js'

// ?strip=1 (system_3 #13547): the kinds of field as a two-column form, for
// input-strip.spec.js. Hinted fields whose labels take one line, two and three
// (the last two with the mark over the control's end), one with no hint, and
// a search field.
const strip = reactive({ 'strip-one': '', 'strip-two': '', 'strip-three': '', 'strip-plain': '', 'strip-search': '' })
const stripField = (id, props) =>
  h('div', { id }, [
    h(AspInput, { ...props, modelValue: strip[id], 'onUpdate:modelValue': (v) => (strip[id] = v) }),
  ])
const stripFields = () =>
  h(
    'form',
    {
      novalidate: true,
      style:
        'padding:16px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px;max-width:390px;box-sizing:border-box',
    },
    [
      stripField('strip-one', { label: 'Prefix', labelHint: 'Put before every number.' }),
      stripField('strip-two', { label: 'Account holder (optional)', labelHint: 'As the bank prints it.' }),
      stripField('strip-three', { label: 'The name on the bank account (optional)', labelHint: 'As the bank prints it.' }),
      // Nothing beside the three-line label: its mark's hit area reaches past
      // the column gap, and a control there would take part of the measure.
      h('div', { 'aria-hidden': 'true' }),
      stripField('strip-plain', { label: 'Reference' }),
      stripField('strip-search', { type: 'search', label: 'Search', placeholder: 'Client' }),
    ]
  )

createApp({
  setup() {
    if (new URLSearchParams(location.search).get('strip') === '1') return stripFields

    const value = ref('existing name')
    const field = ref(null)
    const elTag = ref('(unmounted)')

    // Read after mount rather than inside render: the template ref is null on
    // the first pass, and reading it there would make the readout depend on a
    // re-render that may never come.
    onMounted(() => {
      elTag.value = field.value?.el?.tagName ?? '(missing)'
    })

    return () =>
      h('div', { style: 'padding:24px;display:flex;flex-direction:column;gap:12px' }, [
        h(AspInput, {
          ref: field,
          label: 'Name',
          'data-field': 'rename',
          modelValue: value.value,
          'onUpdate:modelValue': (v) => (value.value = v),
        }),
        h('output', { id: 'value' }, value.value),

        h('button', { id: 'do-focus', onClick: () => field.value.focus() }, 'focus'),
        h(
          'button',
          {
            id: 'do-select',
            onClick: () => {
              field.value.focus()
              field.value.select()
            },
          },
          'focus + select'
        ),
        // Proves `el` hands back the real node, not a wrapper: a caller that
        // needs something the two convenience methods do not cover should not
        // have to query the DOM by class name to get it.
        h('output', { id: 'el-tag', style: 'display:block' }, elTag.value),

        // One field per accepted text-shaped mode. The spec reads the rendered
        // `type` attribute AND watches the console: a rejected value passes the
        // prop validator's warning to stderr and still renders, so asserting
        // the attribute alone would go green on a type the contract refuses.
        ...['password', 'email', 'tel', 'url'].map((mode) =>
          h(AspInput, {
            key: mode,
            type: mode,
            label: mode,
            'data-mode': mode,
            modelValue: '',
            'onUpdate:modelValue': () => {},
          })
        ),
      ])
  },
}).mount('#app')
