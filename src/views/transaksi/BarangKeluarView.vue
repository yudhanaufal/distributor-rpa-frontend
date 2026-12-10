<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import {
  Ban,
  CheckCircle2,
  Eye,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
} from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import DataTable from '@/components/common/DataTable.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import TransactionStatusBadge from '@/components/common/TransactionStatusBadge.vue'
import ConfirmActionModal from '@/components/common/ConfirmActionModal.vue'
import CancelReasonModal from '@/components/common/CancelReasonModal.vue'
import type { DataTableColumn } from '@/components/common/table'
import BarangKeluarDetailModal from '@/components/transaksi/BarangKeluarDetailModal.vue'
import { ApiError } from '@/api/errors'
import { listCustomers, listMarketers } from '@/api/endpoints/master'
import { cancelSale, finishSale, listSales } from '@/api/endpoints/transactions'
import type { Customer, Marketer } from '@/api/types/master'
import type { SaleListItem, SaleStatus } from '@/api/types/transactions'
import { usePaginatedList } from '@/composables/usePaginatedList'
import { useToastStore } from '@/stores/toast'
import { formatDateTime, formatRupiah } from '@/utils/format'

const toast = useToastStore()

const customers = ref<Customer[]>([])
const marketers = ref<Marketer[]>([])
const statusFilter = ref<'' | SaleStatus>('')
const dateStart = ref('')
const dateEnd = ref('')
const customerFilter = ref('')
const marketerFilter = ref('')

onMounted(async () => {
  try {
    const [customerResponse, marketerResponse] = await Promise.all([
      listCustomers({ page: 1, limit: 100 }),
      listMarketers({ page: 1, limit: 100 }),
    ])
    customers.value = customerResponse.data
    marketers.value = marketerResponse.data
  } catch {
    customers.value = []
    marketers.value = []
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
} = usePaginatedList<SaleListItem>((params) =>
  listSales({
    page: params.page,
    limit: params.limit,
    status: statusFilter.value || undefined,
    tanggal_awal: dateStart.value || undefined,
    tanggal_akhir: dateEnd.value || undefined,
    pelanggan_id: customerFilter.value || undefined,
    pemasar_id: marketerFilter.value || undefined,
  }),
)

watch(
  [statusFilter, dateStart, dateEnd, customerFilter, marketerFilter],
  () => resetAndLoad(),
)

const detailOpen = ref(false)
const detailId = ref<string | null>(null)

function openDetail(sale: SaleListItem): void {
  detailId.value = sale.id
  detailOpen.value = true
}

const finishOpen = ref(false)
const finishTarget = ref<SaleListItem | null>(null)
const finishSubmitting = ref(false)
const finishError = ref<string | null>(null)

function openFinish(sale: SaleListItem): void {
  finishTarget.value = sale
  finishError.value = null
  finishOpen.value = true
}

async function confirmFinish(): Promise<void> {
  if (!finishTarget.value) return
  finishSubmitting.value = true
  finishError.value = null

  try {
    const result = await finishSale(finishTarget.value.id)
    toast.success(
      'Nota difinalisasi',
      `${result.nomor_invoice} menjadi FINAL. Stok fisik dipotong FIFO dan piutang dibentuk.`,
    )
    finishOpen.value = false
    finishTarget.value = null
    await load()
  } catch (caught) {
    finishError.value =
      caught instanceof ApiError ? caught.message : 'Gagal memfinalisasi nota.'
  } finally {
    finishSubmitting.value = false
  }
}

const cancelOpen = ref(false)
const cancelTarget = ref<SaleListItem | null>(null)
const cancelSubmitting = ref(false)
const cancelError = ref<string | null>(null)

const cancelDescription = computed(() => {
  if (cancelTarget.value?.status === 'FINAL') {
    return 'Nota FINAL akan dibatalkan: stok dikembalikan ke batch asal, piutang dibatalkan, dan saldo kredit pelanggan dicatat bila sudah ada pembayaran.'
  }
  return 'Nota SEMENTARA akan dibatalkan dan reservasi stok dilepas.'
})

function openCancel(sale: SaleListItem): void {
  cancelTarget.value = sale
  cancelError.value = null
  cancelOpen.value = true
}

async function confirmCancel(reason: string): Promise<void> {
  if (!cancelTarget.value) return
  cancelSubmitting.value = true
  cancelError.value = null

  try {
    const result = await cancelSale(cancelTarget.value.id, {
      reason: reason || undefined,
    })
    toast.success('Nota dibatalkan', `${result.nomor_invoice} berhasil dibatalkan.`)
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

const columns: DataTableColumn[] = [
  { key: 'invoice', label: 'Nomor Invoice', width: '11rem' },
  { key: 'date', label: 'Tanggal' },
  { key: 'customer', label: 'Pelanggan' },
  { key: 'marketer', label: 'Pemasar' },
  { key: 'items', label: 'Item', align: 'right' },
  { key: 'total', label: 'Total', align: 'right' },
  { key: 'status', label: 'Status' },
  { key: 'actions', label: 'Aksi', align: 'right', width: '12rem' },
]
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="Barang Keluar"
      description="Nota penjualan sementara & final. Cetak nota tidak mencantumkan status, pemasar, atau PPN."
    >
      <template #actions>
        <RouterLink
          v-can="'transaksi.barang_keluar.create'"
          :to="{ name: 'transaksi-barang-keluar-baru' }"
          class="btn btn-primary"
        >
          <Plus class="h-4 w-4" />
          Buat Nota
        </RouterLink>
      </template>
    </PageHeader>

    <div class="card overflow-hidden">
      <div class="border-b border-slate-100 p-4">
        <div class="grid gap-3 lg:grid-cols-12">
          <div class="lg:col-span-2">
            <select v-model="statusFilter" class="input" aria-label="Filter status nota">
              <option value="">Semua status</option>
              <option value="SEMENTARA">Sementara</option>
              <option value="FINAL">Final</option>
              <option value="DIBATALKAN">Dibatalkan</option>
            </select>
          </div>
          <div class="lg:col-span-2">
            <input
              v-model="dateStart"
              type="date"
              class="input"
              aria-label="Tanggal awal"
            />
          </div>
          <div class="lg:col-span-2">
            <input
              v-model="dateEnd"
              type="date"
              class="input"
              aria-label="Tanggal akhir"
            />
          </div>
          <div class="lg:col-span-3">
            <select v-model="customerFilter" class="input" aria-label="Filter pelanggan">
              <option value="">Semua pelanggan</option>
              <option v-for="customer in customers" :key="customer.id" :value="customer.id">
                {{ customer.name }}
              </option>
            </select>
          </div>
          <div class="lg:col-span-2">
            <select v-model="marketerFilter" class="input" aria-label="Filter pemasar">
              <option value="">Semua pemasar</option>
              <option v-for="marketer in marketers" :key="marketer.id" :value="marketer.id">
                {{ marketer.area_name }}
              </option>
            </select>
          </div>
          <div class="lg:col-span-1">
            <button
              type="button"
              class="btn btn-secondary w-full px-3"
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
        empty-title="Belum ada nota penjualan"
        empty-description="Buat nota sementara atau ubah filter tanggal/status/pelanggan."
        @retry="load"
      >
        <template #row="{ item }">
          <td class="px-4 py-3">
            <button
              type="button"
              class="font-mono text-xs font-semibold text-brand-700 hover:text-brand-800 hover:underline"
              @click="openDetail(item)"
            >
              {{ item.nomor_invoice }}
            </button>
          </td>
          <td class="px-4 py-3 text-slate-600">{{ formatDateTime(item.tanggal) }}</td>
          <td class="px-4 py-3 text-slate-700">{{ item.nama_pelanggan }}</td>
          <td class="px-4 py-3 text-slate-600">{{ item.nama_pemasar || '—' }}</td>
          <td class="px-4 py-3 text-right tabular-nums text-slate-600">{{ item.jumlah_item }}</td>
          <td class="px-4 py-3 text-right font-semibold tabular-nums text-slate-800">
            {{ formatRupiah(item.total_nominal) }}
          </td>
          <td class="px-4 py-3">
            <TransactionStatusBadge :status="item.status" />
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
                <span class="sr-only">Detail {{ item.nomor_invoice }}</span>
              </button>

              <RouterLink
                v-if="item.status === 'SEMENTARA'"
                v-can="'transaksi.barang_keluar.update'"
                :to="{ name: 'transaksi-barang-keluar-edit', params: { id: item.id } }"
                class="btn btn-secondary px-2 py-1.5"
                title="Ubah nota sementara"
              >
                <Pencil class="h-3.5 w-3.5" />
                <span class="sr-only">Ubah {{ item.nomor_invoice }}</span>
              </RouterLink>

              <RouterLink
                :to="{ name: 'print-penjualan', params: { id: item.id } }"
                class="btn btn-secondary px-2 py-1.5"
                title="Cetak nota"
              >
                <Printer class="h-3.5 w-3.5" />
                <span class="sr-only">Cetak {{ item.nomor_invoice }}</span>
              </RouterLink>

              <button
                v-if="item.status === 'SEMENTARA'"
                v-can="'transaksi.barang_keluar.finish'"
                type="button"
                class="btn btn-secondary px-2 py-1.5 text-emerald-600 hover:bg-emerald-50"
                title="Finalisasi nota"
                @click="openFinish(item)"
              >
                <CheckCircle2 class="h-3.5 w-3.5" />
                <span class="sr-only">Finalisasi {{ item.nomor_invoice }}</span>
              </button>

              <button
                v-if="item.status === 'SEMENTARA' || item.status === 'FINAL'"
                v-can="
                  item.status === 'FINAL'
                    ? 'transaksi.barang_keluar.cancel'
                    : 'transaksi.barang_keluar.delete'
                "
                type="button"
                class="btn btn-secondary px-2 py-1.5 text-rose-600 hover:bg-rose-50"
                title="Batalkan nota"
                @click="openCancel(item)"
              >
                <Ban class="h-3.5 w-3.5" />
                <span class="sr-only">Batalkan {{ item.nomor_invoice }}</span>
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

    <BarangKeluarDetailModal
      :open="detailOpen"
      :sale-id="detailId"
      @close="detailOpen = false"
    />

    <ConfirmActionModal
      :open="finishOpen"
      title="Finalisasi Nota Penjualan"
      description="Nota SEMENTARA akan menjadi FINAL dengan nomor invoice yang sama."
      :confirm-label="finishSubmitting ? 'Memproses…' : 'Finalisasi Nota'"
      :submitting="finishSubmitting"
      :error-message="finishError"
      @close="finishOpen = false"
      @confirm="confirmFinish"
    >
      <p v-if="finishTarget">
        Nota <strong class="font-mono">{{ finishTarget.nomor_invoice }}</strong> akan
        mengonsumsi stok fisik FIFO, merilis reservasi, menyimpan harga terakhir
        pelanggan, dan membentuk piutang. Tindakan ini tidak dapat diubah selain
        melalui pembatalan nota final.
      </p>
    </ConfirmActionModal>

    <CancelReasonModal
      :open="cancelOpen"
      title="Batalkan Nota Penjualan"
      :description="cancelDescription"
      :require-reason="false"
      :submitting="cancelSubmitting"
      :error-message="cancelError"
      confirm-label="Batalkan Nota"
      @close="cancelOpen = false"
      @confirm="confirmCancel"
    />
  </div>
</template>
