<script setup lang="ts">
import { Loader2, ShieldAlert } from '@lucide/vue'

withDefaults(
  defineProps<{
    message?: string | null
    submitting?: boolean
    confirmLabel?: string
  }>(),
  {
    message: null,
    submitting: false,
    confirmLabel: 'Tetap Simpan (Saldo Minus)',
  },
)

const emit = defineEmits<{ confirm: []; cancel: [] }>()
</script>

<template>
  <div
    v-if="message"
    class="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-800"
    role="alert"
  >
    <div class="flex items-start gap-2">
      <ShieldAlert class="mt-0.5 h-4 w-4 shrink-0" />
      <div class="min-w-0 flex-1 space-y-1">
        <p class="font-semibold">Saldo akan menjadi minus</p>
        <p class="leading-relaxed">{{ message }}</p>
        <p class="text-xs text-amber-700">
          Konfirmasi untuk tetap menyimpan transaksi dengan saldo minus.
        </p>
      </div>
    </div>
    <div class="mt-3 flex flex-wrap items-center justify-end gap-2">
      <button
        type="button"
        class="btn btn-secondary py-1.5"
        :disabled="submitting"
        @click="emit('cancel')"
      >
        Batal
      </button>
      <button
        type="button"
        class="btn bg-amber-600 py-1.5 text-white hover:bg-amber-700 focus-visible:ring-amber-500"
        :disabled="submitting"
        @click="emit('confirm')"
      >
        <Loader2 v-if="submitting" class="h-4 w-4 animate-spin" />
        {{ confirmLabel }}
      </button>
    </div>
  </div>
</template>
