<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { Eye, Info, Plus, RefreshCw } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import DataTable from '@/components/common/DataTable.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import AppModal from '@/components/common/AppModal.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import type { DataTableColumn } from '@/components/common/table'
import SupplierReturnFormModal from '@/components/transaksi/SupplierReturnFormModal.vue'
import { ApiError } from '@/api/errors'
import { listSuppliers } from '@/api/endpoints/master'
import {
  getSupplierReturn,
  listSupplierReturns,
} from '@/api/endpoints/transactions'
import type { Supplier } from '@/api/types/master'
import type { SupplierReturn } from '@/api/types/transactions'
import { usePaginatedList } from '@/composables/usePaginatedList'
import { formatDate, formatDateTime } from '@/utils/format'

const suppliers = ref<Supplier[]>([])
const dateStart = ref('')
const dateEnd = ref('')
const supplierFilter = ref('')

onMounted(async () => {
  try {
    const response = await listSuppliers({ page: 1, limit: 100 })
    suppliers.value = response.data
  } catch {
    suppliers.value = []
  }
})

const {
  items,
  meta,
  page,
  limit,
  loading,
  error,
  load,
  resetAndLoad,
  changePage,
  changeLimit,
} = usePaginatedList<SupplierReturn>((params) =>
  listSupplierReturns({
    page: params.page,
    limit: params.limit,
    tanggal_awal: dateStart.value || undefined,
    tanggal_akhir: dateEnd.value || undefined,
    supplier_id: supplierFilter.value || undefined,
  }),
)

watch([dateStart, dateEnd, supplierFilter], () => resetAndLoad())

const formOpen = ref(false)

function handleSaved(): void {
  formOpen.value = false
  resetAndLoad()
}

const detailOpen = ref(false)
const detailLoading = ref(false)
const detailError = ref<string | null>(null)
const detail = ref<SupplierReturn | null>(null)

async function openDetail(record: SupplierReturn): Promise<void> {
  detail.value = null
  detailError.value = null
  detailOpen.value = true
  detailLoading.value = true
  try {
    detail.value = await getSupplierReturn(record.id)
  } catch (caught) {
    detailError.value =
      caught instanceof ApiError ? caught.message : 'Gagal memuat detail retur.'
  } finally {
    detailLoading.value = false
  }
}

const columns: DataTableColumn[] = [
  { key: 'date', label: 'Tanggal' },
  { key: 'supplier', label: 'Supplier' },
  { key: 'items', label: 'Item', align: 'right' },
  { key: 'notes', label: 'Keterangan' },
  { key: 'created', label: 'Dibuat' },
  { key: 'actions', label: 'Aksi', align: 'right', width: '5rem' },
]
</script>

<template>
  <div class="space-y-5">
    <div class="flex items-start gap-3 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-800">
      <Info class="mt-0.5 h-4 w-4 shrink-0" />
      <p>
        Transaksi retur hanya memengaruhi stok barang dan tidak mengubah saldo
        piutang/hutang maupun arus kas. Retur ke supplier tidak memiliki nomor nota
        otomatis maupun fitur cetak.
      </p>
    </div>

    <PageHeader
      title="Retur ke Supplier"
      description="Barang dikembalikan ke supplier sebagai mutasi stok keluar tanpa dampak keuangan."
    >
      <template #actions>
        <button
          v-can="'transaksi.retur_supplier.create'"
          type="button"
          class="btn btn-primary"
          @click="formOpen = true"
        >
          <Plus class="h-4 w-4" />
          Input Retur
        </button>
      </template>
    </PageHeader>

    <div class="card overflow-hidden">
      <div class="border-b border-slate-100 p-4">
        <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            v-model="dateStart"
            type="date"
            class="input"
            aria-label="Tanggal awal"
          />
          <input
            v-model="dateEnd"
            type="date"
            class="input"
            aria-label="Tanggal akhir"
          />
          <select v-model="supplierFilter" class="input" aria-label="Filter supplier">
            <option value="">Semua supplier</option>
            <option v-for="supplier in suppliers" :key="supplier.id" :value="supplier.id">
              {{ supplier.name }}
            </option>
          </select>
          <button
            type="button"
            class="btn btn-secondary"
            :disabled="loading"
            @click="load"
          >
            <RefreshCw class="h-4 w-4" :class="loading ? 'animate-spin' : ''" />
            Muat ulang
          </button>
        </div>
      </div>

      <DataTable
        :columns="columns"
        :items="items"
        :loading="loading"
        :error="error"
        empty-title="Belum ada retur ke supplier"
        empty-description="Input retur baru atau ubah filter tanggal/supplier."
        @retry="load"
      >
        <template #row="{ item }">
          <td class="px-4 py-3 text-slate-600">{{ formatDate(item.tanggal) }}</td>
          <td class="px-4 py-3 text-slate-700">{{ item.supplier?.nama }}</td>
          <td class="px-4 py-3 text-right tabular-nums text-slate-600">
            {{ item.jumlah_item ?? item.items?.length ?? 0 }}
          </td>
          <td class="max-w-xs px-4 py-3">
            <p class="truncate text-slate-600" :title="item.keterangan">
              {{ item.keterangan }}
            </p>
          </td>
          <td class="px-4 py-3 text-xs text-slate-500">
            <p>{{ item.dibuat_oleh || '—' }}</p>
            <p>{{ formatDateTime(item.dibuat_pada) }}</p>
          </td>
          <td class="px-4 py-3 text-right">
            <button
              type="button"
              class="btn btn-secondary px-2.5 py-1.5"
              title="Lihat detail retur"
              @click="openDetail(item)"
            >
              <Eye class="h-3.5 w-3.5" />
              <span class="sr-only">Detail retur supplier</span>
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

    <SupplierReturnFormModal
      :open="formOpen"
      @close="formOpen = false"
      @saved="handleSaved"
    />

    <AppModal
      :open="detailOpen"
      title="Detail Retur ke Supplier"
      description="Mutasi stok keluar tanpa dampak hutang supplier atau arus kas."
      size="lg"
      @close="detailOpen = false"
    >
      <div v-if="detailLoading" class="space-y-3 py-4">
        <div v-for="n in 4" :key="n" class="h-9 animate-pulse rounded bg-slate-100" />
      </div>

      <InlineAlert v-else-if="detailError" :message="detailError" />

      <div v-else-if="detail" class="space-y-4">
        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Tanggal</p>
            <p class="mt-0.5 text-sm text-slate-700">{{ formatDate(detail.tanggal) }}</p>
          </div>
          <div>
            <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Supplier</p>
            <p class="mt-0.5 text-sm text-slate-700">{{ detail.supplier?.nama }}</p>
          </div>
          <div>
            <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Dibuat</p>
            <p class="mt-0.5 text-sm text-slate-700">
              {{ detail.dibuat_oleh || '—' }} · {{ formatDateTime(detail.dibuat_pada) }}
            </p>
          </div>
          <div>
            <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Jumlah Item</p>
            <p class="mt-0.5 text-sm text-slate-700">
              {{ detail.jumlah_item ?? detail.items?.length ?? 0 }}
            </p>
          </div>
        </div>

        <p class="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
          <span class="font-medium text-slate-700">Keterangan:</span> {{ detail.keterangan }}
        </p>

        <div class="overflow-x-auto rounded-lg border border-slate-200">
          <table class="min-w-full divide-y divide-slate-200 text-sm">
            <thead class="bg-slate-50">
              <tr>
                <th class="px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Barang</th>
                <th class="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Qty</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <tr v-for="item in detail.items" :key="item.id ?? item.barang_id">
                <td class="px-3 py-2.5">
                  <p class="font-medium text-slate-800">{{ item.nama_barang }}</p>
                  <p class="font-mono text-xs text-slate-400">{{ item.barcode }} · {{ item.satuan }}</p>
                </td>
                <td class="px-3 py-2.5 text-right tabular-nums text-slate-700">{{ item.qty }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <EmptyState
          v-if="!detail.items?.length"
          title="Tidak ada item"
          description="Detail item retur tidak tersedia."
        />
      </div>

      <template #footer>
        <button type="button" class="btn btn-primary" @click="detailOpen = false">Tutup</button>
      </template>
    </AppModal>
  </div>
</template>
