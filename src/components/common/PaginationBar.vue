<script setup lang="ts">
import { computed } from 'vue'
import { ChevronLeft, ChevronRight } from '@lucide/vue'

const props = defineProps<{
  page: number
  limit: number
  total: number
  totalPages: number
  loading?: boolean
}>()

const emit = defineEmits<{
  'update:page': [page: number]
  'update:limit': [limit: number]
}>()

const pageSizes = [10, 20, 50, 100]

const maxPage = computed(() => Math.max(props.totalPages, 1))

const rangeLabel = computed(() => {
  if (props.total === 0) return 'Tidak ada data'
  const start = (props.page - 1) * props.limit + 1
  const end = Math.min(props.page * props.limit, props.total)
  return `${start}–${end} dari ${props.total} data`
})

function onLimitChange(event: Event): void {
  emit('update:limit', Number((event.target as HTMLSelectElement).value))
}
</script>

<template>
  <footer
    class="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
  >
    <div class="flex flex-wrap items-center gap-4 text-xs text-slate-500">
      <span class="tabular-nums">{{ rangeLabel }}</span>
      <label class="flex items-center gap-1.5">
        <span>Baris</span>
        <select
          :value="limit"
          class="rounded-md border-slate-300 py-1 pl-2 pr-7 text-xs focus:border-brand-500 focus:ring-brand-500"
          :disabled="loading"
          aria-label="Jumlah baris per halaman"
          @change="onLimitChange"
        >
          <option v-for="size in pageSizes" :key="size" :value="size">{{ size }}</option>
        </select>
      </label>
    </div>

    <div class="flex items-center gap-1">
      <button
        type="button"
        class="btn btn-secondary px-2 py-1.5"
        :disabled="page <= 1 || loading"
        aria-label="Halaman sebelumnya"
        @click="emit('update:page', page - 1)"
      >
        <ChevronLeft class="h-4 w-4" />
      </button>
      <span class="px-2 text-xs font-medium tabular-nums text-slate-600">
        Halaman {{ page }} / {{ maxPage }}
      </span>
      <button
        type="button"
        class="btn btn-secondary px-2 py-1.5"
        :disabled="page >= maxPage || loading"
        aria-label="Halaman berikutnya"
        @click="emit('update:page', page + 1)"
      >
        <ChevronRight class="h-4 w-4" />
      </button>
    </div>
  </footer>
</template>
