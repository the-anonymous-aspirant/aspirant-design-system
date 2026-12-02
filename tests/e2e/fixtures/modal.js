// Three modals plus the page content they overlay:
//
//   #open-main   a dismissible dialog with two footer buttons and a text input,
//                so Tab cycling has something to cycle between
//   #open-sticky a `dismissible: false` dialog, to prove Esc and scrim are inert
//   #open-bare   a dialog with no focusable content at all, which is the case
//                the trap's container fallback exists for
//   #open-named-* one dialog whose `initialFocus` each button sets: a selector,
//                a function returning an element, a selector that matches
//                nothing, an invalid selector, and a disabled target
//                (system_3 #12335)
//
// `#behind` is a focusable control OUTSIDE every dialog. If the trap leaks, Tab
// reaches it — that assertion is the whole point of putting it here. The tall
// spacer gives the document a scrollbar so the scroll-lock is observable.
import { createApp, h, ref } from 'vue'

import '../../../build/tokens.css'
import { AspButton, AspInput, AspModal } from '../../../src/index.js'

createApp({
  setup() {
    const main = ref(false)
    const sticky = ref(false)
    const bare = ref(false)
    const sheet = ref(false)
    const text = ref('')
    const closes = ref(0)

    const countClose = () => (closes.value += 1)

    // #12335: one dialog, several ways of naming where focus goes on open.
    const named = ref(false)
    const namedTarget = ref(null)
    const fnField = ref(null)
    const openNamed = (target) => () => {
      namedTarget.value = target
      named.value = true
    }

    return () =>
      h('div', { style: 'padding:24px' }, [
        h(AspButton, { id: 'open-main', onClick: () => (main.value = true) }, () => 'Open main'),
        h(AspButton, { id: 'open-sticky', onClick: () => (sticky.value = true) }, () => 'Open sticky'),
        h(AspButton, { id: 'open-bare', onClick: () => (bare.value = true) }, () => 'Open bare'),
        h(AspButton, { id: 'open-sheet', onClick: () => (sheet.value = true) }, () => 'Open sheet'),
        h(
          AspButton,
          { id: 'open-named-selector', onClick: openNamed('[data-test="named-second"]') },
          () => 'Named: selector'
        ),
        // The function form is the one a template ref needs: the ref is empty
        // when `open` turns true and filled once the content renders.
        h(
          AspButton,
          { id: 'open-named-fn', onClick: openNamed(() => fnField.value) },
          () => 'Named: function'
        ),
        h(
          AspButton,
          { id: 'open-named-missing', onClick: openNamed('#not-in-this-dialog') },
          () => 'Named: missing'
        ),
        h(
          AspButton,
          { id: 'open-named-invalid', onClick: openNamed('[[') },
          () => 'Named: invalid'
        ),
        h(
          AspButton,
          { id: 'open-named-disabled', onClick: openNamed('[data-test="named-disabled"]') },
          () => 'Named: disabled'
        ),
        // Focusable but outside every dialog: naming it must not pull focus out.
        h(
          AspButton,
          {
            id: 'open-named-outside',
            onClick: openNamed(() => document.getElementById('outside-target')),
          },
          () => 'Named: outside'
        ),
        h('input', { id: 'outside-target', 'aria-label': 'outside' }),
        h('button', { id: 'behind', type: 'button' }, 'behind the dialog'),
        h('output', { id: 'closes' }, String(closes.value)),
        // Forces a document scrollbar so `overflow: hidden` on <body> is visible
        // to a scrollTo assertion.
        h('div', { id: 'spacer', style: 'height:300vh' }),

        h(
          AspModal,
          {
            open: main.value,
            'onUpdate:open': (v) => (main.value = v),
            onClose: countClose,
            title: 'Main dialog',
          },
          {
            default: () => [h(AspInput, { id: 'field', label: 'Title', modelValue: text.value })],
            footer: () => [
              h(AspButton, { id: 'cancel', variant: 'ghost', onClick: () => (main.value = false) }, () => 'Cancel'),
              h(AspButton, { id: 'confirm', variant: 'primary', onClick: () => (main.value = false) }, () => 'Confirm'),
            ],
          }
        ),

        h(
          AspModal,
          {
            open: sticky.value,
            'onUpdate:open': (v) => (sticky.value = v),
            onClose: countClose,
            title: 'Sticky dialog',
            dismissible: false,
          },
          { default: () => h('p', null, 'Must be answered.') }
        ),

        h(
          AspModal,
          {
            open: bare.value,
            'onUpdate:open': (v) => (bare.value = v),
            onClose: countClose,
            title: 'Bare dialog',
            showClose: false,
          },
          { default: () => h('p', null, 'Nothing focusable in here.') }
        ),

        h(
          AspModal,
          {
            open: named.value,
            'onUpdate:open': (v) => (named.value = v),
            onClose: countClose,
            title: 'Named dialog',
            initialFocus: namedTarget.value,
          },
          {
            default: () => [
              h(AspInput, { 'data-test': 'named-first', label: 'First', modelValue: '' }),
              h(AspInput, { 'data-test': 'named-second', label: 'Second', modelValue: '' }),
              h('input', { ref: fnField, 'data-test': 'named-fn', 'aria-label': 'Third' }),
              h('input', {
                'data-test': 'named-disabled',
                'aria-label': 'Disabled',
                disabled: true,
              }),
            ],
          }
        ),

        // placement="end" side sheet — same modality, edge-anchored geometry.
        h(
          AspModal,
          {
            open: sheet.value,
            'onUpdate:open': (v) => (sheet.value = v),
            onClose: countClose,
            title: 'Sheet dialog',
            placement: 'end',
            size: 'md',
          },
          {
            default: () => [h(AspInput, { id: 'sheet-field', label: 'Note', modelValue: text.value })],
          }
        ),
      ])
  },
}).mount('#app')
