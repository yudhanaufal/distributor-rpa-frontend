<script setup lang="ts">
import { AlertTriangle, Info } from '@lucide/vue'

withDefaults(
  defineProps<{
    message?: string | null
    tone?: 'error' | 'info'
  }>(),
  {
    message: null,
    tone: 'error',
  },
)
</script>

<template>
  <div
    v-if="message"
    class="rounded-lg border px-3.5 py-2.5 text-sm"
    :class="
      tone === 'error'
        ? 'border-rose-200 bg-rose-50 text-rose-700'
        : 'border-brand-200 bg-brand-50 text-brand-700'
    "
    role="alert"
  >
    <div class="flex items-start gap-2">
      <AlertTriangle v-if="tone === 'error'" class="mt-0.5 h-4 w-4 shrink-0" />
      <Info v-else class="mt-0.5 h-4 w-4 shrink-0" />
      <span class="leading-relaxed">{{ message }}</span>
    </div>
  </div>
</template>
