<script setup lang="ts" generic="T">
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'

export interface ReportColumn {
  key: string
  label: string
  align?: 'left' | 'right' | 'center'
  width?: string
}

const props = withDefaults(
  defineProps<{
    columns: ReportColumn[]
    rows: T[]
    loading?: boolean
    error?: string | null
    emptyTitle?: string
    emptyDescription?: string
    rowKey?: (row: T, index: number) => string | number
  }>(),
  {
    loading: false,
    error: null,
    emptyTitle: 'Belum ada data',
    emptyDescription: 'Ubah filter atau rentang tanggal untuk menampilkan data.',
    rowKey: undefined,
  },
)

const emit = defineEmits<{ retry: [] }>()

function alignClass(align?: ReportColumn['align']): string {
  if (align === 'right') return 'text-right'
  if (align === 'center') return 'text-center'
  return 'text-left'
}

function cellValue(row: T, column: ReportColumn): string {
  const value = (row as Record<string, unknown>)[column.key]
  if (value === null || value === undefined || value === '') return '—'
  return String(value)
}

function keyFor(row: T, index: number): string | number {
  return props.rowKey ? props.rowKey(row, index) : index
}
</script>

<template>
  <div class="relative">
    <div v-if="loading" class="space-y-2 p-4">
      <div class="h-9 animate-pulse rounded bg-slate-100" />
      <div v-for="n in 5" :key="n" class="h-8 animate-pulse rounded bg-slate-50" />
    </div>

    <div v-else-if="error" class="p-4">
      <ErrorState :message="error" @retry="emit('retry')" />
    </div>

    <div v-else-if="!rows.length" class="p-4">
      <EmptyState :title="emptyTitle" :description="emptyDescription" />
    </div>

    <div v-else class="overflow-x-auto">
      <table class="min-w-full divide-y divide-slate-200 text-sm">
        <colgroup>
          <col
            v-for="column in columns"
            :key="column.key"
            :style="column.width ? { width: column.width } : undefined"
          />
        </colgroup>
        <thead class="bg-slate-50">
          <tr>
            <th
              v-for="column in columns"
              :key="column.key"
              scope="col"
              class="whitespace-nowrap px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500"
              :class="alignClass(column.align)"
            >
              {{ column.label }}
            </th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100 bg-white">
          <tr
            v-for="(row, index) in rows"
            :key="keyFor(row, index)"
            class="transition-colors hover:bg-slate-50/80"
          >
            <td
              v-for="column in columns"
              :key="column.key"
              class="px-4 py-3 text-slate-600"
              :class="alignClass(column.align)"
            >
              <slot name="cell" :row="row" :column="column" :index="index">
                {{ cellValue(row, column) }}
              </slot>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
