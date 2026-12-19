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

/**
 * Membersihkan input: hanya digit dan satu koma desimal.
 * Titik dianggap pemisah ribuan (diabaikan saat parse) dan ditambahkan ulang
 * secara otomatis oleh formatLive.
 */
function sanitizeInput(raw: string): string {
  let result = ''
  let seenComma = false
  for (const char of raw) {
    if (char >= '0' && char <= '9') {
      result += char
    } else if (char === ',' && !seenComma) {
      result += char
      seenComma = true
    }
  }
  return result
}

/**
 * Format langsung saat mengetik dengan pemisah ribuan titik (id-ID),
 * koma desimal, dan maksimal dua digit desimal.
 * Contoh: "500012" -> "500.012", "5000,12" -> "5.000,12".
 */
function formatLive(sanitized: string): string {
  if (sanitized === '') return ''

  const commaIndex = sanitized.indexOf(',')
  const hasComma = commaIndex !== -1
  const rawInt = hasComma ? sanitized.slice(0, commaIndex) : sanitized
  const rawDec = hasComma ? sanitized.slice(commaIndex + 1) : ''

  let intPart = rawInt.replace(/^0+(?=\d)/, '')
  if (intPart === '' && hasComma) intPart = '0'
  const decPart = rawDec.slice(0, 2)

  const groupedInt =
    intPart === '' ? '' : intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.')

  return hasComma ? `${groupedInt},${decPart}` : groupedInt
}

function parseDisplay(text: string): number | null {
  const cleaned = text.trim().replace(/[^\d.,]/g, '')
  if (cleaned === '' || cleaned === ',' || cleaned === '.') return null
  // Format id-ID: titik = pemisah ribuan, koma = pemisah desimal.
  const normalized = cleaned.includes(',')
    ? cleaned.replace(/\./g, '').replace(/,/g, '.')
    : cleaned.replace(/\./g, '')
  if (normalized === '') return null
  const numeric = Number(normalized)
  if (!Number.isFinite(numeric)) return null
  return Math.round(numeric * 100) / 100
}

function countMeaningful(text: string): number {
  let count = 0
  let seenComma = false
  for (const char of text) {
    if (char >= '0' && char <= '9') {
      count += 1
    } else if (char === ',' && !seenComma) {
      seenComma = true
      count += 1
    }
  }
  return count
}

function caretPosition(
  formatted: string,
  meaningful: number,
  skipLeadingZero = false,
): number {
  if (meaningful <= 0) return 0

  let count = 0
  let seenComma = false
  const start = skipLeadingZero ? 1 : 0

  for (let i = start; i < formatted.length; i += 1) {
    const char = formatted[i]
    if (char >= '0' && char <= '9') {
      count += 1
    } else if (char === ',' && !seenComma) {
      seenComma = true
      count += 1
    }
    if (count >= meaningful) return i + 1
  }

  return formatted.length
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

function onInput(event: Event): void {
  const input = event.target as HTMLInputElement
  const raw = input.value
  const rawCaret = input.selectionStart ?? raw.length
  const meaningful = countMeaningful(raw.slice(0, rawCaret))

  const sanitized = sanitizeInput(raw)
  const formatted = formatLive(sanitized)
  const skipLeadingZero = sanitized.startsWith(',') && formatted.startsWith('0,')

  display.value = formatted
  // Sinkronkan nilai DOM agar caret dapat dipulihkan sebelum render berikutnya.
  input.value = formatted

  const nextCaret = caretPosition(formatted, meaningful, skipLeadingZero)
  input.setSelectionRange(nextCaret, nextCaret)

  emit('update:modelValue', parseDisplay(formatted))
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
