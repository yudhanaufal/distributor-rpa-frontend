<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Eye, Plus, RefreshCw } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import SearchField from '@/components/common/SearchField.vue'
import DataTable from '@/components/common/DataTable.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import type { DataTableColumn } from '@/components/common/table'
import InventarisCreateModal from '@/components/keuangan/InventarisCreateModal.vue'
import { listInventoryItems } from '@/api/endpoints/inventaris'
import type { InventoryItemData, InventoryStatus } from '@/api/types/asset'
import { inventoryStatusLabels, inventoryStatusTones } from '@/utils/inventaris'
import { usePaginatedList } from '@/composables/usePaginatedList'
import { formatRupiah } from '@/utils/format'

const router = useRouter()

const statusFilter = ref<'' | InventoryStatus>('')
const lokasiFilter = ref('')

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
} = usePaginatedList<InventoryItemData>((params) =>
  listInventoryItems({
    page: params.page,
    limit: params.limit,
    search: params.search || undefined,
    status: statusFilter.value || undefined,
    lokasi: lokasiFilter.value.trim() || undefined,
  }),
)

watch([statusFilter, lokasiFilter], () => resetAndLoad())

const createOpen = ref(false)

function openDetail(item: InventoryItemData): void {
  void router.push({ name: 'keuangan-inventaris-detail', params: { id: item.id } })
}

function handleCreated(): void {
  createOpen.value = false
  resetAndLoad()
}

const columns: DataTableColumn[] = [
  { key: 'nama', label: 'Nama Barang', width: '15rem' },
  { key: 'diterima', label: 'Diterima Dari' },
  { key: 'lokasi', label: 'Lokasi' },
  { key: 'nominal', label: 'Nominal', align: 'right' },
  { key: 'dibayar', label: 'Total Dibayar', align: 'right' },
  { key: 'sisa', label: 'Sisa Kurang Bayar', align: 'right' },
  { key: 'status', label: 'Status' },
  { key: 'actions', label: 'Aksi', align: 'right', width: '5rem' },
]
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="Inventaris"
      description="Daftar barang inventaris perusahaan beserta nominal, lokasi, status angsuran/lunas, total dibayar, dan sisa kurang bayar."
    >
      <template #actions>
        <button
          v-can="'keuangan.inventaris.create'"
          type="button"
          class="btn btn-primary"
          @click="createOpen = true"
        >
          <Plus class="h-4 w-4" />
          Tambah Barang
        </button>
      </template>
    </PageHeader>

    <div class="card overflow-hidden">
      <div class="border-b border-slate-100 p-4">
        <div class="grid gap-3 lg:grid-cols-12">
          <div class="lg:col-span-4">
            <SearchField v-model="search" placeholder="Cari nama barang…" />
          </div>
          <div class="lg:col-span-3">
            <input
              v-model="lokasiFilter"
              type="text"
              class="input"
              placeholder="Filter lokasi…"
              aria-label="Filter lokasi"
            />
          </div>
          <div class="lg:col-span-2">
            <select v-model="statusFilter" class="input" aria-label="Filter status inventaris">
              <option value="">Semua status</option>
              <option value="ANGSURAN">{{ inventoryStatusLabels.ANGSURAN }}</option>
              <option value="LUNAS">{{ inventoryStatusLabels.LUNAS }}</option>
            </select>
          </div>
          <div class="flex items-center gap-2 lg:col-span-3">
            <button
              type="button"
              class="btn btn-secondary px-3"
              title="Muat ulang"
              :disabled="loading"
              @click="load"
            >
              <RefreshCw class="h-4 w-4" :class="loading ? 'animate-spin' : ''" />
            </button>
            <p class="ml-auto text-xs text-slate-400">{{ meta.total }} barang</p>
          </div>
        </div>
      </div>

      <DataTable
        :columns="columns"
        :items="items"
        :loading="loading"
        :error="error"
        empty-title="Belum ada barang inventaris"
        empty-description="Tambahkan barang inventaris pertama atau ubah filter pencarian."
        @retry="load"
      >
        <template #row="{ item }">
          <td class="px-4 py-3">
            <button
              type="button"
              class="text-left font-medium text-brand-700 hover:text-brand-800 hover:underline"
              @click="openDetail(item)"
            >
              {{ item.nama_barang }}
            </button>
            <p class="mt-0.5 text-[11px] text-slate-400">
              Diterima: {{ item.diterima_dari || '—' }}
            </p>
          </td>
          <td class="px-4 py-3 text-slate-600">{{ item.diterima_dari || '—' }}</td>
          <td class="px-4 py-3 text-slate-600">{{ item.lokasi || '—' }}</td>
          <td class="px-4 py-3 text-right tabular-nums text-slate-700">
            {{ formatRupiah(item.nominal_barang) }}
          </td>
          <td class="px-4 py-3 text-right tabular-nums text-emerald-700">
            {{ formatRupiah(item.total_dibayar) }}
          </td>
          <td class="px-4 py-3 text-right tabular-nums">
            <span
              class="font-semibold"
              :class="Number(item.sisa_kurang_bayar) > 0 ? 'text-amber-700' : 'text-slate-500'"
            >
              {{ formatRupiah(item.sisa_kurang_bayar) }}
            </span>
          </td>
          <td class="px-4 py-3">
            <span
              class="badge ring-1 ring-inset"
              :class="inventoryStatusTones[item.status] ?? 'bg-slate-100 text-slate-600 ring-slate-200'"
            >
              {{ inventoryStatusLabels[item.status] ?? item.status }}
            </span>
          </td>
          <td class="px-4 py-3 text-right">
            <button
              type="button"
              class="btn btn-secondary px-2.5 py-1.5"
              :title="`Detail ${item.nama_barang}`"
              @click="openDetail(item)"
            >
              <Eye class="h-3.5 w-3.5" />
              <span class="sr-only">Detail {{ item.nama_barang }}</span>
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

    <InventarisCreateModal :open="createOpen" @close="createOpen = false" @saved="handleCreated" />
  </div>
</template>
