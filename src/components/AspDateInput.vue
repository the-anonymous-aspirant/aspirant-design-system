<script>
// Module scope: one counter shared by every instance (as AspInput's).
let idCounter = 0
</script>

<script setup>
// AspDateInput (system_3 #12810, design_conventions §3.184): the browser's own
// `date` or `datetime-local` control in AspInput's field shell. It draws no
// calendar: the picker is the platform's own (Decision 1). The shell is a copy
// of AspInput's, in this component's scoped style, so AspInput itself is not
// touched; date-input.spec.js renders both side by side and fails on any drift.
//
// Only two things differ from AspInput (Decisions 5 and 6): an empty field
// reads as empty in every engine, and an opt-in "Clear" in the label row.
import { computed, nextTick, onMounted, ref, useAttrs, watch } from 'vue'
import AspButton from './AspButton.vue'
import AspLabelHint from './AspLabelHint.vue'

defineOptions({ inheritAttrs: false })

const props = defineProps({
  // The input's own string: `YYYY-MM-DD`, or `YYYY-MM-DDTHH:mm` (with `:ss` or
  // `:ss.sss` only when a `step` allows seconds and they are not zero). Never a
  // Date; the component converts nothing. A `null` reads as ''.
  modelValue: { type: String, default: '' },
  // §3.85 / §3.184 Decision 3: a CLOSED allowlist. `time`, `month` and `week`
  // join only through a ruling that covers their values and empty state.
  type: {
    type: String,
    default: 'date',
    validator: (v) => ['date', 'datetime-local'].includes(v),
  },
  // What an empty field says. A consumer whose empty value means something
  // words it ("Open now", "No limit") and says so in `hint` too: Firefox shows
  // its own mask, not this line.
  emptyText: { type: String, default: 'Not set' },
  // Decision 6: a "Clear" text button at the end of the label row.
  clearable: { type: Boolean, default: false },
  clearLabel: { type: String, default: 'Clear' },
  label: { type: String, default: null },
  labelHint: { type: String, default: null },
  hint: { type: String, default: null },
  // As AspInput: a string shows its message; `true` styles the field invalid.
  error: { type: [String, Boolean], default: '' },
  required: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
  // The setter the required mark and the error state resolve against (§3.121).
  surface: {
    type: String,
    default: 'auto',
    validator: (v) => ['auto', 'page', 'card'].includes(v),
  },
})

const emit = defineEmits(['update:modelValue', 'change'])
const attrs = useAttrs()

const uid = `asp-date-input-${++idCounter}`

const hasError = computed(() => props.error !== '' && props.error !== false)
const errorText = computed(() =>
  typeof props.error === 'string' && props.error !== '' ? props.error : null
)
const hintText = computed(() => (hasError.value ? null : props.hint))
const messageId = computed(() => {
  if (errorText.value) return `${uid}-error`
  if (hintText.value) return `${uid}-hint`
  return undefined
})

const inputEl = ref(null)

// Empty is read from the element, never from modelValue: a partly typed field
// reports '' as its value too, but `validity.badInput` is true (Decision 5).
const empty = ref(!props.modelValue)
const focused = ref(false)
const readEmpty = () => {
  const el = inputEl.value
  if (!el) return
  empty.value = el.value === '' && !el.validity.badInput
}
onMounted(readEmpty)
watch(
  () => props.modelValue,
  () => nextTick(readEmpty)
)

// `readonly` arrives through $attrs: a bare `readonly` is ''.
const readonly = computed(() => attrs.readonly !== undefined && attrs.readonly !== false)
const canClear = computed(
  () =>
    props.clearable && !empty.value && !props.disabled && !readonly.value && !props.required
)

if (import.meta.env?.DEV) {
  watch(
    () => props.clearable && !props.label,
    (missing) => {
      if (missing) {
        // eslint-disable-next-line no-console
        console.warn('[AspDateInput] `clearable` needs a `label`: Clear lives in the label row.')
      }
    },
    { immediate: true }
  )
}

const onInput = (event) => {
  emit('update:modelValue', event.target.value)
  readEmpty()
}
const onChange = (event) => {
  emit('change', event.target.value)
  readEmpty()
}
const onFocus = () => {
  focused.value = true
  readEmpty()
}
const onBlur = () => {
  focused.value = false
  readEmpty()
}

// Clear acts as a user's edit would: the value goes, then bubbling `input` and
// `change` fire on the input, so the component's emits and every listener a
// consumer put on the input hear it the same way. Focus returns to the input.
const onClear = () => {
  const el = inputEl.value
  if (!el) return
  el.value = ''
  if (el.validity.badInput) {
    // An engine that kept the typed segments: re-setting `type` resets them.
    const t = el.type
    el.type = 'text'
    el.type = t
    el.value = ''
  }
  el.dispatchEvent(new Event('input', { bubbles: true }))
  el.dispatchEvent(new Event('change', { bubbles: true }))
  el.focus()
}

defineExpose({
  /** The inner `<input>` element. */
  el: inputEl,
  focus: (options) => inputEl.value?.focus(options),
})
</script>

<template>
  <div
    class="field"
    :class="{ 'field--disabled': disabled, [`field--surface-${surface}`]: surface !== 'auto' }"
  >
    <div v-if="label" class="field__label-row">
      <label class="field__label" :for="uid">
        {{ label }}
        <span v-if="required" class="field__required" aria-hidden="true">*</span>
      </label>
      <AspLabelHint v-if="labelHint" :content="labelHint" :label="label" mark-class="field__label-hint" />
      <!-- Kept in the row when it cannot act (visibility: hidden), so the row
           never re-wraps when a value is picked (Decision 6). -->
      <AspButton
        v-if="clearable"
        variant="link"
        size="sm"
        class="field__clear"
        :class="{ 'field__clear--idle': !canClear }"
        :aria-label="`${clearLabel} ${label ?? ''}`.trim()"
        data-asp-date-clear
        @click="onClear"
      >
        {{ clearLabel }}
      </AspButton>
    </div>

    <div class="field__control" :class="{ 'field__control--error': hasError }">
      <input
        :id="uid"
        ref="inputEl"
        class="field__input"
        :type="type"
        :value="modelValue ?? ''"
        :disabled="disabled"
        :required="required"
        :aria-required="required || undefined"
        :aria-invalid="hasError || undefined"
        :aria-describedby="messageId"
        :data-empty="empty && !focused ? '' : undefined"
        v-bind="$attrs"
        @input="onInput"
        @change="onChange"
        @focus="onFocus"
        @blur="onBlur"
        @keyup="readEmpty"
      >
      <!-- The empty line: shown only where the engine draws its text as
           ::-webkit-datetime-edit (Chromium, WebKit). The outer span carries
           --text-body, so --text-muted (a mix of currentColor) mutes from the
           field's own ink, not a dark setter's white. -->
      <span class="field__empty" aria-hidden="true">
        <span class="field__empty-text">{{ emptyText }}</span>
      </span>
    </div>

    <p v-if="errorText" :id="messageId" class="field__message field__message--error">
      {{ errorText }}
    </p>
    <p v-else-if="hintText" :id="messageId" class="field__message field__message--hint">
      {{ hintText }}
    </p>
  </div>
</template>

<style scoped>
/* ---- The shell: AspInput's, copied (§3.184 Decision 2). Keep in step with
   AspInput.vue; date-input.spec.js compares the two rendered side by side. ---- */

.field__label-row {
  position: relative;
  display: flex;
  align-items: center;
}

.field__control {
  position: relative;
  z-index: 1;
}
.field {
  --asp-input-height: 34px;
  display: flex;
  flex-direction: column;
  gap: var(--space-2xs);
  font-family: var(--font-family-base);
}

.field__label {
  color: inherit;
  font-size: var(--text-sm);
  font-weight: var(--font-weight-medium);
  line-height: 1.3;
}

.field__required {
  color: var(--feedback-error-text);
}

:where(.card:not(.card--variant-ghost), .modal__panel) .field:not(.field--surface-page) .field__required,
.field--surface-card .field__required {
  color: var(--feedback-error-text-on-dark);
}

.field__control {
  display: flex;
  align-items: center;
  gap: var(--space-2xs);
  height: var(--asp-input-height);
  /* No padding of its own: the input carries the inset (below), so its box
     fills the control and a tap or click anywhere inside the border lands on
     it (system_3 #13541, design c84997). The one departure from AspInput's
     shell; the drawn box and the text's place are the same. */
  padding: 0;
  background: var(--surface-elevated);
  border: 1px solid var(--border-control);
  border-radius: var(--radius-md);
  transition:
    border-color var(--transition-fast),
    box-shadow var(--transition-fast),
    background var(--transition-fast);
}

.field__control:focus-within {
  border-color: var(--text-body);
  box-shadow: var(--shadow-focus);
}

.field__control--error {
  background: var(--feedback-error-bg);
  border-color: var(--feedback-error-solid);
}

.field__input {
  flex: 1 1 auto;
  min-width: 0;
  height: 100%;
  padding: 0 var(--space-sm);
  border: none;
  background: transparent;
  color: var(--text-body);
  font-family: inherit;
  font-size: var(--text-base);
  line-height: 1;
  appearance: none;
}

@media (min-width: 768px) {
  .field__input {
    font-size: var(--text-sm);
  }
}

.field__input:focus {
  outline: none;
}

.field--disabled .field__label,
.field--disabled .field__message {
  opacity: 0.6;
}

.field__control:has(.field__input:disabled) {
  opacity: 0.6;
  cursor: not-allowed;
}

.field__input:disabled {
  cursor: not-allowed;
}

.field__message {
  margin: 0;
  font-size: var(--text-xs);
  line-height: 1.4;
}

.field__message--hint {
  color: var(--text-muted);
}

.field__message--error {
  color: var(--feedback-error-text);
}

:where(.card:not(.card--variant-ghost), .modal__panel) .field:not(.field--surface-page) .field__message--error,
.field--surface-card .field__message--error {
  color: var(--feedback-error-text-on-dark);
}

:where(.card:not(.card--variant-ghost), .modal__panel) .field:not(.field--surface-page) .field__control--error,
.field--surface-card .field__control--error {
  background: var(--surface-elevated);
  border-color: var(--feedback-error-on-dark);
  box-shadow: inset 0 0 0 1px var(--feedback-error-text);
}

:where(.card:not(.card--variant-ghost), .modal__panel) .field:not(.field--surface-page) .field__control--error:focus-within,
.field--surface-card .field__control--error:focus-within {
  box-shadow:
    inset 0 0 0 1px var(--feedback-error-text),
    var(--shadow-focus);
}

@media (prefers-reduced-motion: reduce) {
  .field__control {
    transition: none;
  }
}

/* ---- The date field's own rules (§3.184 Decisions 5 and 6) ---- */

/* WebKit: the value starts at the field's start, as typed text does, and as
   the empty line does (WebKit's own start margin would set it 4px further in).
   The input's 100% height holds the 34px box when iOS would collapse it empty. */
.field__input::-webkit-date-and-time-value {
  margin-inline-start: 0;
  text-align: start;
}

/* The calendar button stays the browser's, themed by the inherited
   color-scheme (#11585; never set here). Where the page may size it, it is a
   24x24 target (WCAG 2.5.8). */
.field__input::-webkit-calendar-picker-indicator {
  box-sizing: content-box;
  width: 16px;
  height: 16px;
  padding: 4px;
  margin: 0;
  cursor: pointer;
}

/* The empty line, in the input's text box at the typed text's inset and size.
   Hidden unless the engine draws ::-webkit-datetime-edit (below). */
.field__empty {
  position: absolute;
  inset-block: 0;
  inset-inline-start: var(--space-sm);
  display: none;
  align-items: center;
  color: var(--text-body);
  font-size: var(--text-base);
  line-height: 1;
  white-space: nowrap;
  pointer-events: none;
}

@media (min-width: 768px) {
  .field__empty {
    font-size: var(--text-sm);
  }
}

.field__empty-text {
  color: var(--text-muted);
}

/* Firefox and any engine without ::-webkit-datetime-edit: its own mask is
   honest, so it shows, muted from the field's own ink (as the placeholder is),
   with its calendar button, which takes the input's colour. */
.field__input[data-empty] {
  color: color-mix(in srgb, var(--text-body) 88%, transparent);
}

@supports selector(::-webkit-datetime-edit) {
  .field__input[data-empty] {
    color: var(--text-body);
  }
  /* opacity, not color: transparent. WebKit colours an empty segment from the
     input's own colour, and the calendar indicator is its own part. */
  .field__input[data-empty]::-webkit-datetime-edit {
    opacity: 0;
  }
  .field__input[data-empty] + .field__empty {
    display: flex;
  }
}

@media (forced-colors: active) {
  .field__input[data-empty] + .field__empty {
    display: none;
  }
  .field__input[data-empty]::-webkit-datetime-edit {
    opacity: 1;
  }
}

/* Clear: a link at the end of the label row, in the label's type, so the row
   is no taller with it. The selectors outrank AspButton's .btn--link
   (font: inherit) and its press transform. */
.field__label-row .field__clear.btn {
  flex: none;
  margin-inline-start: auto;
  font-size: var(--text-sm);
  font-weight: var(--font-weight-medium);
  line-height: 1.3;
}

.field__label-row .field__clear.btn:active {
  transform: none;
}

.field__label-row .field__clear--idle.btn {
  visibility: hidden;
}

/* The hit area, drawn as AspLabelHint draws its own: the row is the containing
   block (the button is not positioned, and has no transform), and it sits
   under the control (z-index 0 against the control's 1). 24px tall, centred
   on the row; 44px wide, centred on the button by its justify-content. */
.field__label-row .field__clear.btn::before {
  content: '';
  position: absolute;
  z-index: 0;
  top: calc(50% - 12px);
  width: 44px;
  height: 24px;
}
</style>
