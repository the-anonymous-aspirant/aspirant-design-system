// system_3 #12390: AspSelect's trigger grows with its value; the value is never
// cut or run over. One select per case, each in the 312px box of the edited
// payment's "Client" at 360 (the names are invented):
//
//   #short        28 characters: one line, the trigger stays 34px
//   #long         43 characters: two lines at 360, and at 1440 in --text-sm
//   #longest      74 characters: three lines at 360
//   #placeholder  a 74-character placeholder, nothing chosen
//   #searchable   the 74-character value on a searchable select
//   #nowrap       the 74-character value where the call site sets nowrap
import { createApp, h } from 'vue'

import '../../../src/fonts/fonts.css'
import '../../../build/tokens.css'
import { AspSelect } from '../../../src/index.js'

export const VALUES = {
  short: 'Beispiel Handelsgesellschaft',
  long: 'Rechtsanwaltskanzlei Beispiel & Partner mbB',
  longest: 'Mara-Sophie Esempio-Fittizio (Rechtsanwaltskanzlei Beispiel & Partner mbB)',
}
const options = Object.entries(VALUES).map(([value, label]) => ({ value, label }))

const select = (id, props, cls) =>
  h('div', { id, class: cls }, [
    h(AspSelect, {
      options,
      'aria-label': `Client (${id})`,
      'data-test': `select-${id}`,
      ...props,
    }),
  ])

createApp({
  render: () =>
    h('div', { class: 'box' }, [
      select('short', { modelValue: 'short' }),
      select('long', { modelValue: 'long' }),
      select('longest', { modelValue: 'longest' }),
      select('placeholder', { modelValue: null, placeholder: VALUES.longest }),
      select('searchable', { modelValue: 'longest', searchable: true }),
      select('nowrap', { modelValue: 'longest' }, 'nowrap'),
    ]),
}).mount('#app')

window.__values = VALUES
