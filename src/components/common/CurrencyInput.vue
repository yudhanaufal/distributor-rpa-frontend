<script setup lang="ts">
import { ref, watch } from 'vue'

const props = withDefaults(
  defineProps<{
    modelValue: number | null | undefined
    id?: string
    placeholder?: string
    disabled?: boolean
  }>(),
  {
    id: undefined,
    placeholder: '0',
    disabled: false,
  },
)

const emit = defineEmits<{ 'update:modelValue': [value: number | null] }>()

const groupFormatter = new Intl.NumberFormat('id-ID')

function toDisplay(value: number | null | undefined): string {
  if (value === null || value === undefined) return ''
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return ''
  return groupFormatter.format(numeric)
}

const display = ref(toDisplay(props.modelValue))

watch(
  () => props.modelValue,
  (value) => {
    const digits = display.value.replace(/\D/g, '')
    const current = digits === '' ? null : Number(digits)
    if (current !== (value ?? null)) {
      display.value = toDisplay(value)
    }
  },
)

function onInput(event: Event): void {
  const input = event.target as HTMLInputElement
  const digits = input.value.replace(/\D/g, '')
  const numeric = digits === '' ? null : Number(digits)

  emit('update:modelValue', numeric)
  display.value = numeric === null ? '' : groupFormatter.format(numeric)
}
</script>

<template>
  <div class="relative">
    <span
      class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400"
    >
      Rp
    </span>
    <input
      :id="id"
      :value="display"
      type="text"
      inputmode="numeric"
      autocomplete="off"
      class="input pl-10 text-right font-medium tabular-nums"
      :placeholder="placeholder"
      :disabled="disabled"
      @input="onInput"
    />
  </div>
</template>
