<script setup lang="ts">
import { ref, watch } from 'vue'
import { Pencil, Plus, RefreshCw } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import SearchField from '@/components/common/SearchField.vue'
import DataTable from '@/components/common/DataTable.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import StatusBadge from '@/components/common/StatusBadge.vue'
import type { DataTableColumn } from '@/components/common/table'
import MarketerFormModal from '@/components/master/MarketerFormModal.vue'
import { listMarketers } from '@/api/endpoints/master'
import type { Marketer } from '@/api/types/master'
import { usePaginatedList } from '@/composables/usePaginatedList'
import { formatDateTime } from '@/utils/format'

const activeFilter = ref<'' | 'true' | 'false'>('')

const {
  items,
  meta,
  page,
  limit,
  search,
  loading,
  error,
  load,
  resetAndLoad,
  changePage,
  changeLimit,
} = usePaginatedList<Marketer>((params) =>
  listMarketers({
    page: params.page,
    limit: params.limit,
    search: params.search || undefined,
    is_active: activeFilter.value === '' ? undefined : activeFilter.value === 'true',
  }),
)

watch(activeFilter, () => resetAndLoad())

const formOpen = ref(false)
const editing = ref<Marketer | null>(null)

function openCreate(): void {
  editing.value = null
  formOpen.value = true
}

function openEdit(marketer: Marketer): void {
  editing.value = marketer
  formOpen.value = true
}

function handleSaved(): void {
  const wasEditing = Boolean(editing.value)
  formOpen.value = false
  editing.value = null
  if (wasEditing) void load()
  else resetAndLoad()
}

const columns: DataTableColumn[] = [
  { key: 'area', label: 'Area Pemasar', width: '18rem' },
  { key: 'status', label: 'Status' },
  { key: 'updated', label: 'Diperbarui' },
  { key: 'actions', label: 'Aksi', align: 'right', width: '5rem' },
]
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="Pemasar"
      description="Kelola area pemasar. Pemasar harus dibuat sebelum dapat dipilih pada data pelanggan."
    >
      <template #actions>
        <button
          v-can="'master.pemasar.write'"
          type="button"
          class="btn btn-primary"
          @click="openCreate"
        >
          <Plus class="h-4 w-4" />
          Tambah Pemasar
        </button>
      </template>
    </PageHeader>

    <div class="card overflow-hidden">
      <div class="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center">
        <div class="lg:max-w-sm lg:flex-1">
          <SearchField v-model="search" placeholder="Cari nama area…" />
        </div>

        <div class="flex items-center gap-2">
          <select
            v-model="activeFilter"
            class="input w-full sm:w-40"
            aria-label="Filter status pemasar"
          >
            <option value="">Semua status</option>
            <option value="true">Aktif</option>
            <option value="false">Nonaktif</option>
          </select>

          <button
            type="button"
            class="btn btn-secondary px-3"
            title="Muat ulang"
            :disabled="loading"
            @click="load"
          >
            <RefreshCw class="h-4 w-4" :class="loading ? 'animate-spin' : ''" />
          </button>
        </div>

        <p class="text-xs text-slate-400 lg:ml-auto">{{ meta.total }} area</p>
      </div>

      <DataTable
        :columns="columns"
        :items="items"
        :loading="loading"
        :error="error"
        empty-title="Belum ada pemasar"
        empty-description="Tambahkan area pemasar pertama atau ubah filter pencarian."
        @retry="load"
      >
        <template #row="{ item }">
          <td class="px-4 py-3 font-medium text-slate-800">{{ item.area_name }}</td>
          <td class="px-4 py-3">
            <StatusBadge :active="item.is_active" />
          </td>
          <td class="px-4 py-3 text-slate-500">{{ formatDateTime(item.updated_at) }}</td>
          <td class="px-4 py-3 text-right">
            <button
              v-can="'master.pemasar.write'"
              type="button"
              class="btn btn-secondary px-2.5 py-1.5"
              :title="`Ubah ${item.area_name}`"
              @click="openEdit(item)"
            >
              <Pencil class="h-3.5 w-3.5" />
              <span class="sr-only">Ubah {{ item.area_name }}</span>
            </button>
          </td>
        </template>
      </DataTable>

      <PaginationBar
        :page="page"
        :limit="limit"
        :total="meta.total"
        :total-pages="meta.total_pages"
        :loading="loading"
        @update:page="changePage"
        @update:limit="changeLimit"
      />
    </div>

    <MarketerFormModal
      :open="formOpen"
      :marketer="editing"
      @close="formOpen = false"
      @saved="handleSaved"
    />
  </div>
</template>
