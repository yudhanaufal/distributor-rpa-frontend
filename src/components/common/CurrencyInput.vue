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
    placeholder: '',
    disabled: false,
  },
)

const emit = defineEmits<{ 'update:modelValue': [value: number | null] }>()

const nominalFormatter = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const focused = ref(false)
const display = ref(toDisplay(props.modelValue))

function toDisplay(value: number | null | undefined): string {
  if (value === null || value === undefined) return ''
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return ''
  return nominalFormatter.format(numeric)
}

function parseDisplay(text: string): number | null {
  const cleaned = text.trim().replace(/[^\d.,]/g, '')
  if (cleaned === '') return null
  // Format id-ID: titik = pemisah ribuan, koma = pemisah desimal.
  const normalized = cleaned.includes(',')
    ? cleaned.replace(/\./g, '').replace(/,/g, '.')
    : cleaned.replace(/\./g, '')
  if (normalized === '') return null
  const numeric = Number(normalized)
  if (!Number.isFinite(numeric)) return null
  return Math.round(numeric * 100) / 100
}

watch(
  () => props.modelValue,
  (value) => {
    if (focused.value) return
    const current = parseDisplay(display.value)
    if (current !== (value ?? null)) {
      display.value = toDisplay(value)
    }
  },
)

function onFocus(): void {
  focused.value = true
}

function sanitizeInput(raw: string): string {
  let result = ''
  let seenComma = false
  for (const char of raw) {
    if (char >= '0' && char <= '9') {
      result += char
    } else if (char === '.') {
      result += char
    } else if (char === ',' && !seenComma) {
      result += char
      seenComma = true
    }
  }
  return result
}

function onInput(event: Event): void {
  const input = event.target as HTMLInputElement
  const sanitized = sanitizeInput(input.value)
  display.value = sanitized
  emit('update:modelValue', parseDisplay(sanitized))
}

function onBlur(): void {
  focused.value = false
  const numeric = parseDisplay(display.value)
  emit('update:modelValue', numeric)
  display.value = toDisplay(numeric)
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
      inputmode="decimal"
      autocomplete="off"
      class="input pl-10 text-right font-medium tabular-nums"
      :placeholder="placeholder"
      :disabled="disabled"
      @focus="onFocus"
      @input="onInput"
      @blur="onBlur"
    />
  </div>
</template>
