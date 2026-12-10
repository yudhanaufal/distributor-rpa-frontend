<script setup lang="ts">
import { ref, watch } from 'vue'
import { Ban, Loader2 } from '@lucide/vue'
import AppModal from './AppModal.vue'
import InlineAlert from './InlineAlert.vue'

const props = withDefaults(
  defineProps<{
    open: boolean
    title: string
    description?: string
    requireReason?: boolean
    submitting?: boolean
    errorMessage?: string | null
    confirmLabel?: string
  }>(),
  {
    description: undefined,
    requireReason: true,
    submitting: false,
    errorMessage: null,
    confirmLabel: 'Batalkan Nota',
  },
)

const emit = defineEmits<{ close: []; confirm: [reason: string] }>()

const reason = ref('')
const localError = ref<string | null>(null)

watch(
  () => props.open,
  (open) => {
    if (open) {
      reason.value = ''
      localError.value = null
    }
  },
  { immediate: true },
)

function submit(): void {
  localError.value = null
  const value = reason.value.trim()

  if (props.requireReason && !value) {
    localError.value = 'Alasan pembatalan wajib diisi.'
    return
  }

  emit('confirm', value)
}
</script>

<template>
  <AppModal
    :open="open"
    :title="title"
    :description="description"
    size="sm"
    :dismissible="!submitting"
    @close="emit('close')"
  >
    <div class="space-y-4">
      <InlineAlert :message="errorMessage" />

      <div class="flex items-start gap-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
        <Ban class="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          Tindakan ini tidak dapat dibatalkan. Pastikan nota dan alasan pembatalan sudah benar.
        </p>
      </div>

      <div>
        <label for="cancel-reason" class="label">
          Alasan
          <span v-if="requireReason" class="text-rose-500">*</span>
          <span v-else class="font-normal text-slate-400">(opsional)</span>
        </label>
        <textarea
          id="cancel-reason"
          v-model="reason"
          rows="3"
          maxlength="500"
          class="input resize-y"
          placeholder="Contoh: salah input harga beli supplier"
          :disabled="submitting"
          @input="localError = null"
        />
        <div class="mt-1 flex items-center justify-between text-xs">
          <span v-if="localError" class="text-rose-600">{{ localError }}</span>
          <span v-else class="text-slate-400">Maksimal 500 karakter.</span>
          <span class="tabular-nums text-slate-400">{{ reason.length }}/500</span>
        </div>
      </div>
    </div>

    <template #footer>
      <button type="button" class="btn btn-secondary" :disabled="submitting" @click="emit('close')">
        Kembali
      </button>
      <button type="button" class="btn btn-danger" :disabled="submitting" @click="submit">
        <Loader2 v-if="submitting" class="h-4 w-4 animate-spin" />
        <Ban v-else class="h-4 w-4" />
        {{ confirmLabel }}
      </button>
    </template>
  </AppModal>
</template>
