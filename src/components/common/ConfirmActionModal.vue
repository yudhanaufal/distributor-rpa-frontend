<script setup lang="ts">
import { Loader2 } from '@lucide/vue'
import AppModal from './AppModal.vue'
import InlineAlert from './InlineAlert.vue'

withDefaults(
  defineProps<{
    open: boolean
    title: string
    description?: string
    confirmLabel?: string
    danger?: boolean
    submitting?: boolean
    errorMessage?: string | null
  }>(),
  {
    description: undefined,
    confirmLabel: 'Lanjutkan',
    danger: false,
    submitting: false,
    errorMessage: null,
  },
)

const emit = defineEmits<{ close: []; confirm: [] }>()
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
    <div class="space-y-3">
      <InlineAlert :message="errorMessage" />
      <p class="text-sm leading-relaxed text-slate-600">
        <slot>
          Pastikan data sudah benar sebelum melanjutkan.
        </slot>
      </p>
    </div>

    <template #footer>
      <button type="button" class="btn btn-secondary" :disabled="submitting" @click="emit('close')">
        Kembali
      </button>
      <button
        type="button"
        class="btn"
        :class="danger ? 'btn-danger' : 'btn-primary'"
        :disabled="submitting"
        @click="emit('confirm')"
      >
        <Loader2 v-if="submitting" class="h-4 w-4 animate-spin" />
        {{ confirmLabel }}
      </button>
    </template>
  </AppModal>
</template>
