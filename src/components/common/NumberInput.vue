<script setup lang="ts">
import { ref, watch } from 'vue'

/**
 * Input angka polos tanpa tombol stepper (panah naik/turun) bawaan
 * `<input type="number">`. Hanya menerima digit dan satu pemisah desimal.
 */
const props = withDefaults(
  defineProps<{
    modelValue: number | null | undefined
    disabled?: boolean
    placeholder?: string
    /** Hanya izinkan bilangan bulat (tanpa pemisah desimal). */
    integer?: boolean
  }>(),
  {
    disabled: false,
    placeholder: '',
    integer: false,
  },
)

const emit = defineEmits<{ 'update:modelValue': [value: number | null] }>()

function toDisplay(value: number | null | undefined): string {
  if (value === null || value === undefined) return ''
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return ''
  return props.integer ? String(Math.trunc(numeric)) : String(numeric)
}

function parse(raw: string): number | null {
  if (raw === '' || raw === '.' || raw === ',') return null
  const normalized = raw.replace(',', '.')
  const numeric = Number(normalized)
  if (!Number.isFinite(numeric)) return null
  return numeric
}

function sanitize(raw: string): string {
  if (props.integer) return raw.replace(/\D/g, '')

  let cleaned = raw.replace(/[^\d.,]/g, '')
  const separatorIndex = cleaned.search(/[.,]/)
  if (separatorIndex !== -1) {
    cleaned =
      cleaned.slice(0, separatorIndex + 1) +
      cleaned.slice(separatorIndex + 1).replace(/[.,]/g, '')
  }
  return cleaned
}

const display = ref(toDisplay(props.modelValue))

watch(
  () => props.modelValue,
  (value) => {
    const next = value === null || value === undefined ? null : Number(value)
    const current = parse(display.value)
    if (current !== next) {
      display.value = toDisplay(next)
    }
  },
)

function onInput(event: Event): void {
  const input = event.target as HTMLInputElement
  const cleaned = sanitize(input.value)
  if (input.value !== cleaned) input.value = cleaned
  display.value = cleaned
  emit('update:modelValue', parse(cleaned))
}

function onBlur(): void {
  if (display.value === '') return
  const parsed = parse(display.value)
  if (parsed === null) {
    display.value = ''
    emit('update:modelValue', null)
    return
  }
  const normalized = props.integer ? String(Math.trunc(parsed)) : String(parsed)
  if (display.value !== normalized) display.value = normalized
}
</script>

<template>
  <input
    :value="display"
    type="text"
    :inputmode="integer ? 'numeric' : 'decimal'"
    autocomplete="off"
    :placeholder="placeholder"
    :disabled="disabled"
    @input="onInput"
    @blur="onBlur"
  />
</template>
