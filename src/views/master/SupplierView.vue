<script setup lang="ts">
import { ref, watch } from 'vue'
import { Pencil, Plus, RefreshCw } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import SearchField from '@/components/common/SearchField.vue'
import DataTable from '@/components/common/DataTable.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import StatusBadge from '@/components/common/StatusBadge.vue'
import type { DataTableColumn } from '@/components/common/table'
import SupplierFormModal from '@/components/master/SupplierFormModal.vue'
import { listSuppliers } from '@/api/endpoints/master'
import type { Supplier, TaxCategory } from '@/api/types/master'
import { usePaginatedList } from '@/composables/usePaginatedList'

const activeFilter = ref<'' | 'true' | 'false'>('')
const taxFilter = ref<'' | TaxCategory>('')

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
} = usePaginatedList<Supplier>((params) =>
  listSuppliers({
    page: params.page,
    limit: params.limit,
    search: params.search || undefined,
    tax_category: taxFilter.value || undefined,
    is_active: activeFilter.value === '' ? undefined : activeFilter.value === 'true',
  }),
)

watch([activeFilter, taxFilter], () => resetAndLoad())

const formOpen = ref(false)
const editing = ref<Supplier | null>(null)

function openCreate(): void {
  editing.value = null
  formOpen.value = true
}

function openEdit(supplier: Supplier): void {
  editing.value = supplier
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
  { key: 'name', label: 'Supplier', width: '16rem' },
  { key: 'tax', label: 'Kategori Pajak' },
  { key: 'address', label: 'Alamat' },
  { key: 'status', label: 'Status' },
  { key: 'actions', label: 'Aksi', align: 'right', width: '5rem' },
]
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="Supplier"
      description="Kelola data supplier dan kategori pajaknya. Perubahan kategori pajak berlaku untuk batch pembelian berikutnya."
    >
      <template #actions>
        <button
          v-can="'master.supplier.write'"
          type="button"
          class="btn btn-primary"
          @click="openCreate"
        >
          <Plus class="h-4 w-4" />
          Tambah Supplier
        </button>
      </template>
    </PageHeader>

    <div class="card overflow-hidden">
      <div class="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center">
        <div class="lg:max-w-sm lg:flex-1">
          <SearchField v-model="search" placeholder="Cari nama supplier…" />
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <select
            v-model="taxFilter"
            class="input w-full sm:w-40"
            aria-label="Filter kategori pajak"
          >
            <option value="">Semua pajak</option>
            <option value="PAJAK">PAJAK</option>
            <option value="NON_PAJAK">NON PAJAK</option>
          </select>

          <select
            v-model="activeFilter"
            class="input w-full sm:w-36"
            aria-label="Filter status supplier"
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

        <p class="text-xs text-slate-400 lg:ml-auto">{{ meta.total }} supplier</p>
      </div>

      <DataTable
        :columns="columns"
        :items="items"
        :loading="loading"
        :error="error"
        empty-title="Belum ada supplier"
        empty-description="Tambahkan supplier pertama atau ubah kata kunci/filter pencarian."
        @retry="load"
      >
        <template #row="{ item }">
          <td class="px-4 py-3 font-medium text-slate-800">{{ item.name }}</td>
          <td class="px-4 py-3">
            <span
              class="badge ring-1 ring-inset"
              :class="
                item.tax_category === 'PAJAK'
                  ? 'bg-amber-50 text-amber-700 ring-amber-200'
                  : 'bg-slate-100 text-slate-600 ring-slate-200'
              "
            >
              {{ item.tax_category === 'PAJAK' ? 'PAJAK' : 'NON PAJAK' }}
            </span>
          </td>
          <td class="max-w-xs px-4 py-3">
            <p class="truncate text-slate-600" :title="item.address">
              {{ item.address || '—' }}
            </p>
          </td>
          <td class="px-4 py-3">
            <StatusBadge :active="item.is_active" />
          </td>
          <td class="px-4 py-3 text-right">
            <button
              v-can="'master.supplier.write'"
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

    <SupplierFormModal
      :open="formOpen"
      :supplier="editing"
      @close="formOpen = false"
      @saved="handleSaved"
    />
  </div>
</template>
