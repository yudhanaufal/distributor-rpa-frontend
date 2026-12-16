<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { Ban, Eye, Plus, Printer, RefreshCw } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import SearchField from '@/components/common/SearchField.vue'
import DataTable from '@/components/common/DataTable.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import TransactionStatusBadge from '@/components/common/TransactionStatusBadge.vue'
import CancelReasonModal from '@/components/common/CancelReasonModal.vue'
import type { DataTableColumn } from '@/components/common/table'
import BarangMasukDetailModal from '@/components/transaksi/BarangMasukDetailModal.vue'
import { ApiError } from '@/api/errors'
import { listSuppliers } from '@/api/endpoints/master'
import { cancelGoodsIn, listGoodsIn } from '@/api/endpoints/transactions'
import type { Supplier } from '@/api/types/master'
import type {
  GoodsInDetail,
  GoodsInStatus,
  GoodsInSummary,
  GoodsInTotals,
} from '@/api/types/transactions'
import { usePaginatedList } from '@/composables/usePaginatedList'
import { useToastStore } from '@/stores/toast'
import { formatDate, formatRupiah } from '@/utils/format'

const toast = useToastStore()

const suppliers = ref<Supplier[]>([])
const startDate = ref('')
const endDate = ref('')
const supplierFilter = ref('')
const statusFilter = ref<'' | GoodsInStatus>('')

const summary = ref<GoodsInTotals | null>(null)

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
  search,
  loading,
  error,
  load,
  resetAndLoad,
  changePage,
  changeLimit,
} = usePaginatedList<GoodsInSummary>(async (params) => {
  summary.value = null
  const response = await listGoodsIn({
    page: params.page,
    limit: params.limit,
    search: params.search || undefined,
    start_date: startDate.value || undefined,
    end_date: endDate.value || undefined,
    supplier_id: supplierFilter.value || undefined,
    status: statusFilter.value || undefined,
  })
  summary.value = response.summary ?? null
  return response
})

watch([startDate, endDate, supplierFilter, statusFilter], () => resetAndLoad())

const detailOpen = ref(false)
const detailId = ref<string | null>(null)

function openDetail(note: GoodsInSummary): void {
  detailId.value = note.id
  detailOpen.value = true
}

const cancelOpen = ref(false)
const cancelTarget = ref<GoodsInSummary | GoodsInDetail | null>(null)
const cancelSubmitting = ref(false)
const cancelError = ref<string | null>(null)

function openCancel(note: GoodsInSummary | GoodsInDetail): void {
  cancelTarget.value = note
  cancelError.value = null
  cancelOpen.value = true
}

function handleCancelFromDetail(note: GoodsInDetail): void {
  detailOpen.value = false
  openCancel(note)
}

async function confirmCancel(reason: string): Promise<void> {
  if (!cancelTarget.value) return
  cancelSubmitting.value = true
  cancelError.value = null

  try {
    const updated = await cancelGoodsIn(cancelTarget.value.id, {
      cancel_reason: reason,
    })
    toast.success('Nota dibatalkan', `${updated.note_number} berhasil dibatalkan.`)
    cancelOpen.value = false
    cancelTarget.value = null
    await load()
  } catch (caught) {
    cancelError.value =
      caught instanceof ApiError ? caught.message : 'Gagal membatalkan nota.'
  } finally {
    cancelSubmitting.value = false
  }
}

const summaryTax = computed(
  () =>
    summary.value?.total_tax_amount ??
    items.value.reduce((sum, item) => sum + Number(item.total_tax_amount ?? 0), 0),
)

const summaryCards = computed(() => [
  {
    label: 'Subtotal Kotor',
    value: formatRupiah(summary.value?.gross_total ?? 0),
    tone: 'text-slate-800',
  },
  {
    label: 'Total Diskon',
    value: formatRupiah(summary.value?.total_discount_amount ?? 0),
    tone: 'text-rose-600',
  },
  {
    label: 'Total PPN',
    value: formatRupiah(summaryTax.value),
    tone: 'text-slate-800',
  },
  {
    label: 'Total Nota',
    value: formatRupiah(summary.value?.total_amount ?? 0),
    tone: 'text-brand-800',
  },
])

const columns: DataTableColumn[] = [
  { key: 'note', label: 'Nomor Nota', width: '11rem' },
  { key: 'date', label: 'Tanggal' },
  { key: 'supplier', label: 'Supplier' },
  { key: 'items', label: 'Item', align: 'right' },
  { key: 'status', label: 'Status' },
  { key: 'gross', label: 'Kotor', align: 'right' },
  { key: 'discount', label: 'Diskon', align: 'right' },
  { key: 'tax', label: 'PPN', align: 'right' },
  { key: 'total', label: 'Total', align: 'right' },
  { key: 'actions', label: 'Aksi', align: 'right', width: '8.5rem' },
]
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="Barang Masuk"
      description="Nota pembelian supplier dengan diskon bertingkat. Nota tersimpan bersifat read-only."
    >
      <template #actions>
        <RouterLink
          v-can="'transaksi.barang_masuk.create'"
          :to="{ name: 'transaksi-barang-masuk-baru' }"
          class="btn btn-primary"
        >
          <Plus class="h-4 w-4" />
          Buat Nota
        </RouterLink>
      </template>
    </PageHeader>

    <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div v-for="card in summaryCards" :key="card.label" class="card px-4 py-3">
        <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          {{ card.label }}
        </p>
        <p class="mt-1 text-lg font-semibold tabular-nums" :class="card.tone">
          {{ card.value }}
        </p>
      </div>
    </div>

    <div class="card overflow-hidden">
      <div class="border-b border-slate-100 p-4">
        <div class="grid gap-3 lg:grid-cols-12">
          <div class="lg:col-span-4">
            <SearchField v-model="search" placeholder="Cari nomor nota…" />
          </div>
          <div class="lg:col-span-2">
            <label class="sr-only" for="gi-start">Tanggal awal</label>
            <input
              id="gi-start"
              v-model="startDate"
              type="date"
              class="input"
              aria-label="Tanggal awal"
            />
          </div>
          <div class="lg:col-span-2">
            <label class="sr-only" for="gi-end">Tanggal akhir</label>
            <input
              id="gi-end"
              v-model="endDate"
              type="date"
              class="input"
              aria-label="Tanggal akhir"
            />
          </div>
          <div class="lg:col-span-2">
            <select
              v-model="supplierFilter"
              class="input"
              aria-label="Filter supplier"
            >
              <option value="">Semua supplier</option>
              <option v-for="supplier in suppliers" :key="supplier.id" :value="supplier.id">
                {{ supplier.name }}
              </option>
            </select>
          </div>
          <div class="flex gap-2 lg:col-span-2">
            <select v-model="statusFilter" class="input" aria-label="Filter status nota">
              <option value="">Semua status</option>
              <option value="ACTIVE">Aktif</option>
              <option value="CANCELLED">Dibatalkan</option>
            </select>
            <button
              type="button"
              class="btn btn-secondary shrink-0 px-3"
              title="Muat ulang"
              :disabled="loading"
              @click="load"
            >
              <RefreshCw class="h-4 w-4" :class="loading ? 'animate-spin' : ''" />
            </button>
          </div>
        </div>
      </div>

      <DataTable
        :columns="columns"
        :items="items"
        :loading="loading"
        :error="error"
        empty-title="Belum ada nota barang masuk"
        empty-description="Buat nota baru atau ubah rentang tanggal/filter pencarian."
        @retry="load"
      >
        <template #row="{ item }">
          <td class="px-4 py-3">
            <button
              type="button"
              class="font-mono text-xs font-semibold text-brand-700 hover:text-brand-800 hover:underline"
              @click="openDetail(item)"
            >
              {{ item.note_number }}
            </button>
          </td>
          <td class="px-4 py-3 text-slate-600">{{ formatDate(item.note_date) }}</td>
          <td class="px-4 py-3 text-slate-700">{{ item.supplier_name }}</td>
          <td class="px-4 py-3 text-right tabular-nums text-slate-600">{{ item.item_count }}</td>
          <td class="px-4 py-3">
            <TransactionStatusBadge :status="item.status" />
          </td>
          <td class="px-4 py-3 text-right tabular-nums text-slate-600">
            {{ formatRupiah(item.gross_total) }}
          </td>
          <td class="px-4 py-3 text-right tabular-nums text-rose-600">
            {{ formatRupiah(item.total_discount_amount) }}
          </td>
          <td class="px-4 py-3 text-right tabular-nums text-slate-600">
            {{ formatRupiah(item.total_tax_amount ?? 0) }}
          </td>
          <td class="px-4 py-3 text-right font-semibold tabular-nums text-slate-800">
            {{ formatRupiah(item.total_amount) }}
          </td>
          <td class="px-4 py-3">
            <div class="flex items-center justify-end gap-1">
              <button
                type="button"
                class="btn btn-secondary px-2 py-1.5"
                title="Lihat detail"
                @click="openDetail(item)"
              >
                <Eye class="h-3.5 w-3.5" />
                <span class="sr-only">Detail {{ item.note_number }}</span>
              </button>
              <RouterLink
                :to="{ name: 'print-barang-masuk', params: { id: item.id } }"
                class="btn btn-secondary px-2 py-1.5"
                title="Cetak nota"
              >
                <Printer class="h-3.5 w-3.5" />
                <span class="sr-only">Cetak {{ item.note_number }}</span>
              </RouterLink>
              <button
                v-if="item.status === 'ACTIVE'"
                v-can="'transaksi.barang_masuk.cancel'"
                type="button"
                class="btn btn-secondary px-2 py-1.5 text-rose-600 hover:bg-rose-50"
                title="Batalkan nota"
                @click="openCancel(item)"
              >
                <Ban class="h-3.5 w-3.5" />
                <span class="sr-only">Batalkan {{ item.note_number }}</span>
              </button>
            </div>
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

    <BarangMasukDetailModal
      :open="detailOpen"
      :note-id="detailId"
      @close="detailOpen = false"
      @cancel="handleCancelFromDetail"
    />

    <CancelReasonModal
      :open="cancelOpen"
      title="Batalkan Nota Barang Masuk"
      description="Stok batch yang belum terpakai akan dikembalikan dan hutang supplier dibatalkan."
      :require-reason="true"
      :submitting="cancelSubmitting"
      :error-message="cancelError"
      confirm-label="Batalkan Nota"
      @close="cancelOpen = false"
      @confirm="confirmCancel"
    />
  </div>
</template>
