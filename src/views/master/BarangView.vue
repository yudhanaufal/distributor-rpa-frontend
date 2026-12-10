<script setup lang="ts">
import { ref, watch } from 'vue'
import { Pencil, Plus, RefreshCw } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import SearchField from '@/components/common/SearchField.vue'
import DataTable from '@/components/common/DataTable.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import StatusBadge from '@/components/common/StatusBadge.vue'
import type { DataTableColumn } from '@/components/common/table'
import ItemFormModal from '@/components/master/ItemFormModal.vue'
import { listItems } from '@/api/endpoints/master'
import type { Item } from '@/api/types/master'
import { usePaginatedList } from '@/composables/usePaginatedList'
import { formatNumber, formatRupiah } from '@/utils/format'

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
} = usePaginatedList<Item>((params) =>
  listItems({
    page: params.page,
    limit: params.limit,
    search: params.search || undefined,
    is_active: activeFilter.value === '' ? undefined : activeFilter.value === 'true',
  }),
)

watch(activeFilter, () => resetAndLoad())

const formOpen = ref(false)
const editing = ref<Item | null>(null)

function openCreate(): void {
  editing.value = null
  formOpen.value = true
}

function openEdit(item: Item): void {
  editing.value = item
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
  { key: 'item', label: 'Barang', width: '18rem' },
  { key: 'unit', label: 'Satuan' },
  { key: 'qty', label: 'Qty/Karton', align: 'right' },
  { key: 'hpp', label: 'HPP', align: 'right' },
  { key: 'hj1', label: 'HJ1', align: 'right' },
  { key: 'hj2', label: 'HJ2', align: 'right' },
  { key: 'hj3', label: 'HJ3', align: 'right' },
  { key: 'hj4', label: 'HJ4', align: 'right' },
  { key: 'status', label: 'Status' },
  { key: 'actions', label: 'Aksi', align: 'right', width: '5rem' },
]
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="Daftar Barang"
      description="Kelola master produk, barcode, satuan, qty per karton, HPP, dan harga jual HJ1–HJ4."
    >
      <template #actions>
        <button
          v-can="'master.barang.write'"
          type="button"
          class="btn btn-primary"
          @click="openCreate"
        >
          <Plus class="h-4 w-4" />
          Tambah Barang
        </button>
      </template>
    </PageHeader>

    <div class="card overflow-hidden">
      <div class="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center">
        <div class="lg:max-w-sm lg:flex-1">
          <SearchField v-model="search" placeholder="Cari nama atau barcode…" />
        </div>

        <div class="flex items-center gap-2">
          <select
            v-model="activeFilter"
            class="input w-full sm:w-40"
            aria-label="Filter status barang"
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

        <p class="text-xs text-slate-400 lg:ml-auto">{{ meta.total }} barang</p>
      </div>

      <DataTable
        :columns="columns"
        :items="items"
        :loading="loading"
        :error="error"
        empty-title="Belum ada barang"
        empty-description="Tambahkan barang pertama atau ubah kata kunci/filter pencarian."
        @retry="load"
      >
        <template #row="{ item }">
          <td class="px-4 py-3">
            <p class="font-medium text-slate-800">{{ item.name }}</p>
            <p class="font-mono text-xs text-slate-400">{{ item.barcode }}</p>
          </td>
          <td class="px-4 py-3 text-slate-600">{{ item.unit }}</td>
          <td class="px-4 py-3 text-right tabular-nums text-slate-600">
            {{ formatNumber(item.qty_per_carton) }}
          </td>
          <td class="px-4 py-3 text-right tabular-nums text-slate-600">
            {{ formatRupiah(item.master_hpp) }}
          </td>
          <td class="px-4 py-3 text-right tabular-nums text-slate-600">
            {{ formatRupiah(item.hj1) }}
          </td>
          <td class="px-4 py-3 text-right tabular-nums text-slate-600">
            {{ formatRupiah(item.hj2) }}
          </td>
          <td class="px-4 py-3 text-right tabular-nums text-slate-600">
            {{ formatRupiah(item.hj3) }}
          </td>
          <td class="px-4 py-3 text-right tabular-nums text-slate-600">
            {{ formatRupiah(item.hj4) }}
          </td>
          <td class="px-4 py-3">
            <StatusBadge :active="item.is_active" />
          </td>
          <td class="px-4 py-3 text-right">
            <button
              v-can="'master.barang.write'"
              type="button"
              class="btn btn-secondary px-2.5 py-1.5"
              :title="`Ubah ${item.name}`"
              @click="openEdit(item)"
            >
              <Pencil class="h-3.5 w-3.5" />
              <span class="sr-only">Ubah {{ item.name }}</span>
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

    <ItemFormModal
      :open="formOpen"
      :item="editing"
      @close="formOpen = false"
      @saved="handleSaved"
    />
  </div>
</template>
