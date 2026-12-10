<script setup lang="ts">
import { AlertTriangle, RefreshCw } from '@lucide/vue'

withDefaults(
  defineProps<{
    message?: string
  }>(),
  {
    message: 'Gagal memuat data.',
  },
)

const emit = defineEmits<{ retry: [] }>()
</script>

<template>
  <div class="flex flex-col items-center justify-center px-4 py-8 text-center">
    <div class="flex h-11 w-11 items-center justify-center rounded-full bg-rose-50 text-rose-500">
      <AlertTriangle class="h-5 w-5" />
    </div>
    <p class="mt-3 text-sm font-semibold text-slate-700">Data gagal dimuat</p>
    <p class="mt-1 max-w-md text-sm text-slate-500">{{ message }}</p>
    <button type="button" class="btn btn-secondary mt-4" @click="emit('retry')">
      <RefreshCw class="h-4 w-4" />
      Coba lagi
    </button>
  </div>
</template>
