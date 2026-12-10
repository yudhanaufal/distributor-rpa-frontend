<script setup lang="ts" generic="T extends { id: string }">
import EmptyState from './EmptyState.vue'
import ErrorState from './ErrorState.vue'
import type { DataTableColumn } from './table'

withDefaults(
  defineProps<{
    columns: DataTableColumn[]
    items: T[]
    loading?: boolean
    error?: string | null
    emptyTitle?: string
    emptyDescription?: string
  }>(),
  {
    loading: false,
    error: null,
    emptyTitle: 'Belum ada data',
    emptyDescription: 'Data akan tampil di sini setelah ditambahkan.',
  },
)

const emit = defineEmits<{ retry: [] }>()

function alignClass(align: DataTableColumn['align']): string {
  if (align === 'right') return 'text-right'
  if (align === 'center') return 'text-center'
  return 'text-left'
}
</script>

<template>
  <div class="relative" :aria-busy="loading">
    <div
      v-if="loading && items.length"
      class="absolute inset-x-0 top-0 z-10 h-0.5 animate-pulse bg-brand-500"
    />

    <div class="overflow-x-auto">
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
          <template v-if="loading && !items.length">
            <tr v-for="row in 6" :key="row">
              <td v-for="column in columns" :key="column.key" class="px-4 py-3.5">
                <div
                  class="h-3.5 animate-pulse rounded bg-slate-100"
                  :class="
                    column.align === 'right'
                      ? 'ml-auto w-16'
                      : column.align === 'center'
                        ? 'mx-auto w-14'
                        : 'w-24'
                  "
                />
              </td>
            </tr>
          </template>

          <tr v-else-if="error">
            <td :colspan="columns.length" class="px-4 py-6">
              <ErrorState :message="error" @retry="emit('retry')" />
            </td>
          </tr>

          <tr v-else-if="!items.length">
            <td :colspan="columns.length" class="px-4 py-6">
              <slot name="empty">
                <EmptyState :title="emptyTitle" :description="emptyDescription" />
              </slot>
            </td>
          </tr>

          <template v-else>
            <tr
              v-for="(item, index) in items"
              :key="item.id"
              class="transition-colors hover:bg-slate-50/80"
            >
              <slot name="row" :item="item" :index="index" />
            </tr>
          </template>
        </tbody>
      </table>
    </div>
  </div>
</template>
