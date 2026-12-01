<script setup>
import { h, ref } from 'vue'
import AspCard from '../src/components/AspCard.vue'
import AspDateInput from '../src/components/AspDateInput.vue'
import AspModal from '../src/components/AspModal.vue'

// Every variant is drawn twice, light and dark, side by side (system_3 #12810).
// The two copies share one value, so a pick in one shows in both.
const Themes = (_, { slots }) =>
  h(
    'form',
    {
      novalidate: true,
      style: 'display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px',
      onSubmit: (e) => e.preventDefault(),
    },
    ['light', 'dark'].map((theme) =>
      h(
        'div',
        {
          'data-theme': theme,
          style:
            'padding: 24px; background: var(--surface-page); color: var(--text-body); display: flex; flex-direction: column; gap: 16px',
        },
        slots.default?.()
      )
    )
  )

const day = ref('')
const dayFilled = ref('2026-12-20')
const moment = ref('')
const momentFilled = ref('2026-12-20T09:30')
const hinted = ref('')
const errored = ref('2026-12-24')
const required = ref('2026-12-20')
const disabledEmpty = ref('')
const disabledFilled = ref('2026-12-20')
const readonly = ref('2026-12-20')
const opens = ref('2026-12-20T18:00')
const until = ref('')
const unlabelled = ref('')
const onCard = ref('')
const onCardFilled = ref('2026-12-20')
const dialogOpen = ref(false)
const inDialog = ref('')
</script>

<template>
  <Story title="Components/AspDateInput">
    <template #docs>
      <p>
        <strong>Purpose:</strong> a day, or a day and a time, in the same field as every other on
        the form (§3.184). It wraps the browser's own <code>date</code> or
        <code>datetime-local</code> control in <code>AspInput</code>'s shell, so the picker is the
        platform's own.
      </p>
      <p>
        <strong>The value</strong> is the input's own string: <code>YYYY-MM-DD</code> or
        <code>YYYY-MM-DDTHH:mm</code>, and <code>''</code> when empty. It is never a
        <code>Date</code>; time zones and display forms are the consumer's.
      </p>
      <p>
        <strong>Empty</strong> reads as empty in every engine: Chromium and WebKit show the
        <code>emptyText</code> line ("Not set") in place of their mask or sample date; Firefox shows
        its own mask, muted. A field whose empty value means something words it ("No limit") and
        says so in its <code>hint</code> too.
      </p>
      <p>
        <strong>A form that holds one carries <code>novalidate</code></strong>, so the consumer's own
        check is the one the user meets, not the browser's bubble. That turns off the browser's
        checks for the form's other fields too, so each of them needs its own.
      </p>
    </template>

    <Variant title="Empty and filled: date">
      <Themes>
        <AspDateInput v-model="day" label="Due date" />
        <AspDateInput v-model="dayFilled" label="Due date" />
      </Themes>
    </Variant>

    <Variant title="Empty and filled: date and time">
      <Themes>
        <AspDateInput v-model="moment" type="datetime-local" label="Opens at" />
        <AspDateInput v-model="momentFilled" type="datetime-local" label="Opens at" />
      </Themes>
    </Variant>

    <Variant title="Hint">
      <Themes>
        <AspDateInput
          v-model="hinted"
          label="Paid until"
          empty-text="No limit"
          hint="Leave empty for no limit."
        />
      </Themes>
    </Variant>

    <Variant title="Error">
      <Themes>
        <AspDateInput v-model="errored" label="Date paid" error="This date is in the future." />
      </Themes>
    </Variant>

    <Variant title="Required">
      <Themes>
        <AspDateInput v-model="required" label="Service date" required clearable />
      </Themes>
    </Variant>

    <Variant title="Disabled and read-only">
      <Themes>
        <AspDateInput v-model="disabledEmpty" label="Empty and disabled" disabled />
        <AspDateInput v-model="disabledFilled" label="Filled and disabled" disabled />
        <AspDateInput v-model="readonly" label="Read-only" readonly />
      </Themes>
    </Variant>

    <Variant title="Clearable">
      <Themes>
        <AspDateInput
          v-model="opens"
          type="datetime-local"
          label="Opens at"
          empty-text="Open now"
          hint="Leave empty to open the hunt now."
          clearable
        />
        <AspDateInput v-model="until" label="Filter until" empty-text="No limit" clearable />
      </Themes>
    </Variant>

    <Variant title="No visible label">
      <Themes>
        <AspDateInput v-model="unlabelled" aria-label="Filter from" />
      </Themes>
    </Variant>

    <Variant title="On a dark card">
      <Themes>
        <AspCard>
          <div style="display: flex; flex-direction: column; gap: 16px">
            <AspDateInput v-model="onCard" label="Due date" surface="card" />
            <AspDateInput v-model="onCardFilled" label="Due date" surface="card" clearable />
          </div>
        </AspCard>
      </Themes>
    </Variant>

    <Variant title="Inside AspModal">
      <button type="button" @click="dialogOpen = true">Open the dialog</button>
      <AspModal v-model:open="dialogOpen" title="Hunt times">
        <form novalidate @submit.prevent>
          <AspDateInput
            v-model="inDialog"
            type="datetime-local"
            label="Opens at"
            empty-text="Open now"
            clearable
          />
        </form>
      </AspModal>
    </Variant>
  </Story>
</template>
