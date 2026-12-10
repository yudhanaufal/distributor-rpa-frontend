<script setup lang="ts">
import { Inbox } from '@lucide/vue'

withDefaults(
  defineProps<{
    title?: string
    description?: string
  }>(),
  {
    title: 'Belum ada data',
    description: 'Data akan tampil di sini setelah ditambahkan.',
  },
)
</script>

<template>
  <div class="flex flex-col items-center justify-center px-4 py-8 text-center">
    <div class="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400">
      <Inbox class="h-5 w-5" />
    </div>
    <p class="mt-3 text-sm font-semibold text-slate-700">{{ title }}</p>
    <p v-if="description" class="mt-1 max-w-sm text-sm text-slate-500">{{ description }}</p>
    <div v-if="$slots.default" class="mt-4">
      <slot />
    </div>
  </div>
</template>
