<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { ArrowLeft, Eye, RefreshCw } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import ExportExcelButton from '@/components/common/ExportExcelButton.vue'
import ReportTable, { type ReportColumn } from '@/components/reports/ReportTable.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import AppModal from '@/components/common/AppModal.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import BarangKeluarDetailModal from '@/components/transaksi/BarangKeluarDetailModal.vue'
import { ApiError } from '@/api/errors'
import { listCustomers, listMarketers } from '@/api/endpoints/master'
import { listSales } from '@/api/endpoints/transactions'
import {
  getBarangKeluarDetail,
  getBarangKeluarDrillDown,
  getBarangKeluarRekapBarang,
  getBarangKeluarSementara,
} from '@/api/endpoints/reports'
import type { Customer, Marketer, PageMeta } from '@/api/types/master'
import type { SaleListItem, SaleStatus } from '@/api/types/transactions'
import type {
  BarangKeluarDetailResponse,
  BarangKeluarDetailRow,
  DrillDownRow,
  RekapBarangResponse,
  RekapBarangRow,
  SementaraResponse,
  SementaraRow,
} from '@/api/types/reports'
import { excelFileName, type ExcelColumn } from '@/utils/excel'
import { startOfMonthString, todayDateString } from '@/utils/date'
import { formatDate, formatDateTime, formatNumber, formatRupiah } from '@/utils/format'

type TabKey = 'detail' | 'sementara' | 'barang' | 'nota'

const tab = ref<TabKey>('detail')
const startDate = ref(startOfMonthString())
const endDate = ref(todayDateString())
const customerId = ref('')
const marketerId = ref('')
const notaStatus = ref<'' | SaleStatus>('')

const customers = ref<Customer[]>([])
const marketers = ref<Marketer[]>([])

const detailReport = ref<BarangKeluarDetailResponse | null>(null)
const sementaraReport = ref<SementaraResponse | null>(null)
const barangReport = ref<RekapBarangResponse | null>(null)

const loading = ref(false)
const error = ref<string | null>(null)
const filterError = ref<string | null>(null)

const selectedSementara = ref<SementaraRow | null>(null)

const notaRows = ref<SaleListItem[]>([])
const notaMeta = ref<PageMeta>({ page: 1, limit: 20, total: 0, total_pages: 0 })
const notaPage = ref(1)
const notaLimit = ref(20)
const selectedSaleId = ref<string | null>(null)

const selectedBarang = ref<RekapBarangRow | null>(null)
const drillRows = ref<DrillDownRow[]>([])
const drillLoading = ref(false)
const drillError = ref<string | null>(null)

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
  await load()
})

watch(tab, () => {
  selectedBarang.value = null
  void load()
})

const detailRows = computed(() => detailReport.value?.data ?? [])
const sementaraRows = computed(() => sementaraReport.value?.data ?? [])
const barangRows = computed(() => barangReport.value?.data ?? [])

async function load(): Promise<void> {
  filterError.value = null
  selectedBarang.value = null
  drilledRowsReset()

  if (!startDate.value || !endDate.value) {
    filterError.value = 'Tanggal awal dan akhir wajib diisi.'
    return
  }
  if (startDate.value > endDate.value) {
    filterError.value = 'Tanggal awal tidak boleh melebihi tanggal akhir.'
    return
  }

  loading.value = true
  error.value = null

  if (tab.value === 'nota') {
    notaPage.value = 1
    await loadNota()
    return
  }

  try {
    if (tab.value === 'detail') {
      detailReport.value = await getBarangKeluarDetail({
        tanggal_awal: startDate.value,
        tanggal_akhir: endDate.value,
        pelanggan_id: customerId.value || undefined,
        pemasar_id: marketerId.value || undefined,
      })
    } else if (tab.value === 'sementara') {
      sementaraReport.value = await getBarangKeluarSementara({
        tanggal_awal: startDate.value,
        tanggal_akhir: endDate.value,
        pelanggan_id: customerId.value || undefined,
      })
    } else {
      barangReport.value = await getBarangKeluarRekapBarang({
        tanggal_awal: startDate.value,
        tanggal_akhir: endDate.value,
        pelanggan_id: customerId.value || undefined,
      })
    }
  } catch (caught) {
    error.value = caught instanceof ApiError ? caught.message : 'Gagal memuat laporan.'
  } finally {
    loading.value = false
  }
}

async function loadNota(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    const response = await listSales({
      page: notaPage.value,
      limit: notaLimit.value,
      status: notaStatus.value || undefined,
      tanggal_awal: startDate.value,
      tanggal_akhir: endDate.value,
      pelanggan_id: customerId.value || undefined,
      pemasar_id: marketerId.value || undefined,
    })
    notaRows.value = response.data ?? []
    notaMeta.value = response.meta ?? {
      page: notaPage.value,
      limit: notaLimit.value,
      total: notaRows.value.length,
      total_pages: 1,
    }
  } catch (caught) {
    notaRows.value = []
    error.value = caught instanceof ApiError ? caught.message : 'Gagal memuat daftar nota.'
  } finally {
    loading.value = false
  }
}

function changeNotaPage(nextPage: number): void {
  const maxPage = Math.max(notaMeta.value.total_pages, 1)
  const target = Math.min(Math.max(nextPage, 1), maxPage)
  if (target === notaPage.value) return
  notaPage.value = target
  void loadNota()
}

function changeNotaLimit(nextLimit: number): void {
  if (nextLimit === notaLimit.value) return
  notaLimit.value = nextLimit
  notaPage.value = 1
  void loadNota()
}

function drilledRowsReset(): void {
  drillRows.value = []
  drillError.value = null
  drillLoading.value = false
}

async function openDrillDown(item: RekapBarangRow): Promise<void> {
  selectedBarang.value = item
  drillLoading.value = true
  drillError.value = null

  try {
    const response = await getBarangKeluarDrillDown(item.barang_id, {
      tanggal_awal: startDate.value,
      tanggal_akhir: endDate.value,
      pelanggan_id: customerId.value || undefined,
    })
    drillRows.value = response.data ?? []
  } catch (caught) {
    drillRows.value = []
    drillError.value = caught instanceof ApiError ? caught.message : 'Gagal memuat rincian barang.'
  } finally {
    drillLoading.value = false
  }
}

function closeDrillDown(): void {
  selectedBarang.value = null
  drilledRowsReset()
}

function statusClass(status?: string): string {
  const normalized = (status ?? '').toUpperCase()
  if (normalized === 'DIBATALKAN' || normalized === 'CANCELLED') {
    return 'bg-rose-50 text-rose-700 ring-rose-200'
  }
  if (normalized === 'SEMENTARA') return 'bg-amber-50 text-amber-700 ring-amber-200'
  return 'bg-emerald-50 text-emerald-700 ring-emerald-200'
}

const detailColumns: ReportColumn[] = [
  { key: 'tanggal', label: 'Tanggal', width: '8rem' },
  { key: 'nomor_invoice', label: 'Invoice', width: '10rem' },
  { key: 'pelanggan', label: 'Pelanggan' },
  { key: 'pemasar', label: 'Pemasar' },
  { key: 'barang', label: 'Barang' },
  { key: 'jumlah', label: 'Jumlah', align: 'right' },
  { key: 'harga_jual', label: 'Harga Jual', align: 'right' },
  { key: 'nilai', label: 'Nilai', align: 'right' },
  { key: 'status', label: 'Status' },
]

const sementaraColumns: ReportColumn[] = [
  { key: 'tanggal', label: 'Tanggal', width: '10rem' },
  { key: 'nomor_invoice', label: 'Invoice', width: '10rem' },
  { key: 'pelanggan', label: 'Pelanggan' },
  { key: 'total', label: 'Total', align: 'right' },
  { key: 'status', label: 'Status' },
  { key: 'actions', label: 'Aksi', align: 'right', width: '7rem' },
]

const barangColumns: ReportColumn[] = [
  { key: 'nama_barang', label: 'Barang', width: '16rem' },
  { key: 'barcode', label: 'Barcode' },
  { key: 'satuan', label: 'Satuan' },
  { key: 'total_keluar', label: 'Total Keluar', align: 'right' },
  { key: 'karton', label: 'Karton', align: 'right' },
  { key: 'rata_rata_harga_jual', label: 'Rata-rata Harga', align: 'right' },
  { key: 'total_nilai', label: 'Total Nilai', align: 'right' },
]

const drillColumns: ReportColumn[] = [
  { key: 'tanggal', label: 'Tanggal', width: '10rem' },
  { key: 'nomor_invoice', label: 'Invoice', width: '10rem' },
  { key: 'jumlah', label: 'Jumlah', align: 'right' },
  { key: 'harga_jual', label: 'Harga Jual', align: 'right' },
  { key: 'pelanggan', label: 'Pelanggan' },
  { key: 'pemasar', label: 'Pemasar' },
]

const notaColumns: ReportColumn[] = [
  { key: 'nomor_invoice', label: 'Nomor Invoice', width: '11rem' },
  { key: 'tanggal', label: 'Tanggal', width: '10rem' },
  { key: 'nama_pelanggan', label: 'Pelanggan' },
  { key: 'nama_pemasar', label: 'Pemasar' },
  { key: 'jumlah_item', label: 'Item', align: 'right' },
  { key: 'total_nominal', label: 'Total', align: 'right' },
  { key: 'status', label: 'Status' },
  { key: 'actions', label: 'Aksi', align: 'right', width: '6rem' },
]

const columns = computed<ReportColumn[]>(() => {
  if (tab.value === 'detail') return detailColumns
  if (tab.value === 'sementara') return sementaraColumns
  if (tab.value === 'nota') return notaColumns
  return selectedBarang.value ? drillColumns : barangColumns
})

const exportColumns = computed<ExcelColumn[]>(() =>
  columns.value
    .filter((column) => column.key !== 'actions')
    .map((column) => ({
      key: column.key,
      header: column.label,
      width: column.key === 'barang' || column.key === 'nama_barang' ? 28 : 18,
      format:
        ['harga_jual', 'nilai', 'total', 'total_nominal', 'rata_rata_harga_jual', 'total_nilai'].includes(
          column.key,
        )
          ? '#,##0.00'
          : column.key === 'karton'
            ? '#,##0.00'
            : ['jumlah', 'total_keluar', 'jumlah_item'].includes(column.key)
              ? '#,##0'
              : undefined,
    })),
)

const exportRows = computed<Record<string, unknown>[]>(() => {
  if (tab.value === 'detail') {
    return detailRows.value.map((row) => ({
      tanggal: formatDate(row.tanggal),
      nomor_invoice: row.nomor_invoice ?? '',
      pelanggan: row.pelanggan ?? '',
      pemasar: row.pemasar ?? '',
      barang: row.barang ?? '',
      jumlah: Number(row.jumlah ?? 0),
      harga_jual: Number(row.harga_jual ?? 0),
      nilai: Number(row.nilai ?? 0),
      status: row.status ?? '',
    }))
  }

  if (tab.value === 'sementara') {
    return sementaraRows.value.map((row) => ({
      tanggal: formatDate(row.tanggal),
      nomor_invoice: row.nomor_invoice ?? '',
      pelanggan: row.pelanggan ?? '',
      total: Number(row.total ?? 0),
      status: row.status ?? 'Sementara',
    }))
  }

  if (tab.value === 'nota') {
    return notaRows.value.map((row) => ({
      nomor_invoice: row.nomor_invoice ?? '',
      tanggal: formatDateTime(row.tanggal),
      nama_pelanggan: row.nama_pelanggan ?? '',
      nama_pemasar: row.nama_pemasar ?? '',
      jumlah_item: Number(row.jumlah_item ?? 0),
      total_nominal: Number(row.total_nominal ?? 0),
      status: row.status ?? '',
    }))
  }

  if (selectedBarang.value) {
    return drillRows.value.map((row) => ({
      tanggal: formatDate(row.tanggal),
      nomor_invoice: row.nomor_invoice ?? '',
      jumlah: Number(row.jumlah ?? 0),
      harga_jual: Number(row.harga_jual ?? 0),
      pelanggan: row.pelanggan ?? '',
      pemasar: row.pemasar ?? '',
    }))
  }

  return barangRows.value.map((row) => ({
    nama_barang: row.nama_barang ?? '',
    barcode: row.barcode ?? '',
    satuan: row.satuan ?? '',
    total_keluar: Number(row.total_keluar ?? 0),
    karton: Number(row.karton ?? 0),
    rata_rata_harga_jual: Number(row.rata_rata_harga_jual ?? 0),
    total_nilai: Number(row.total_nilai ?? 0),
  }))
})

const exportFileSuffix = computed(() =>
  selectedBarang.value ? `barang-${selectedBarang.value.barcode ?? selectedBarang.value.barang_id}` : tab.value,
)

function rowValue(row: Record<string, unknown>, key: string): unknown {
  return row[key]
}
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="Laporan Barang Keluar"
      description="Rekap detail nota FINAL/DIBATALKAN, rekap sementara read-only, rekap barang dengan drill-down in-place, dan daftar per nota read-only."
    >
      <template #actions>
        <ExportExcelButton
          :file-name="excelFileName('laporan-barang-keluar', exportFileSuffix)"
          :sheet-name="tab === 'barang' ? 'Rekap Barang' : tab === 'sementara' ? 'Sementara' : tab === 'nota' ? 'Per Nota' : 'Rekap Detail'"
          :title="selectedBarang ? `Rincian Barang — ${selectedBarang.nama_barang}` : 'Laporan Barang Keluar'"
          :subtitle="`${formatDate(startDate)} s/d ${formatDate(endDate)}`"
          :columns="exportColumns"
          :rows="exportRows"
          :disabled="loading || drillLoading"
        />
      </template>
    </PageHeader>

    <div class="card p-4">
      <div class="grid gap-3 lg:grid-cols-12">
        <div class="lg:col-span-2">
          <label for="bk-start" class="label">Tanggal Awal</label>
          <input id="bk-start" v-model="startDate" type="date" class="input" />
        </div>
        <div class="lg:col-span-2">
          <label for="bk-end" class="label">Tanggal Akhir</label>
          <input id="bk-end" v-model="endDate" type="date" class="input" />
        </div>
        <div :class="tab === 'nota' ? 'lg:col-span-2' : 'lg:col-span-3'">
          <label for="bk-customer" class="label">Pelanggan</label>
          <select id="bk-customer" v-model="customerId" class="input">
            <option value="">Semua pelanggan</option>
            <option v-for="customer in customers" :key="customer.id" :value="customer.id">
              {{ customer.name }}
            </option>
          </select>
        </div>
        <div
          v-if="tab === 'detail' || tab === 'nota'"
          :class="tab === 'nota' ? 'lg:col-span-2' : 'lg:col-span-3'"
        >
          <label for="bk-marketer" class="label">Pemasar</label>
          <select id="bk-marketer" v-model="marketerId" class="input">
            <option value="">Semua pemasar</option>
            <option v-for="marketer in marketers" :key="marketer.id" :value="marketer.id">
              {{ marketer.area_name }}
            </option>
          </select>
        </div>
        <div v-if="tab === 'nota'" class="lg:col-span-2">
          <label for="bk-status" class="label">Status</label>
          <select id="bk-status" v-model="notaStatus" class="input">
            <option value="">Semua status</option>
            <option value="SEMENTARA">Sementara</option>
            <option value="FINAL">Final</option>
            <option value="DIBATALKAN">Dibatalkan</option>
          </select>
        </div>
        <div
          class="flex items-end gap-2"
          :class="
            tab === 'detail'
              ? 'lg:col-span-2'
              : tab === 'nota'
                ? 'lg:col-span-2'
                : 'lg:col-span-5'
          "
        >
          <button type="button" class="btn btn-primary w-full" :disabled="loading" @click="load">
            <RefreshCw class="h-4 w-4" :class="loading ? 'animate-spin' : ''" />
            Tampilkan
          </button>
        </div>
      </div>
      <InlineAlert v-if="filterError" class="mt-3" :message="filterError" />
    </div>

    <div class="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1">
      <button
        type="button"
        class="rounded-lg px-4 py-2 text-sm font-medium transition"
        :class="tab === 'detail' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-50'"
        @click="tab = 'detail'"
      >
        Rekap Detail
      </button>
      <button
        type="button"
        class="rounded-lg px-4 py-2 text-sm font-medium transition"
        :class="tab === 'sementara' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-50'"
        @click="tab = 'sementara'"
      >
        Rekap Sementara
      </button>
      <button
        type="button"
        class="rounded-lg px-4 py-2 text-sm font-medium transition"
        :class="tab === 'barang' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-50'"
        @click="tab = 'barang'"
      >
        Rekap Barang
      </button>
      <button
        type="button"
        class="rounded-lg px-4 py-2 text-sm font-medium transition"
        :class="tab === 'nota' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-50'"
        @click="tab = 'nota'"
      >
        Per Nota
      </button>
    </div>

    <div v-if="tab === 'detail'" class="grid gap-3 sm:grid-cols-3">
      <div class="card px-4 py-3">
        <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Nota Final</p>
        <p class="mt-1 text-lg font-semibold tabular-nums text-emerald-700">
          {{ formatNumber(detailReport?.summary?.jumlah_nota_finish ?? 0) }}
        </p>
      </div>
      <div class="card px-4 py-3">
        <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Nota Dibatalkan</p>
        <p class="mt-1 text-lg font-semibold tabular-nums text-rose-600">
          {{ formatNumber(detailReport?.summary?.jumlah_nota_batal ?? 0) }}
        </p>
      </div>
      <div class="card border-brand-200 bg-brand-50/60 px-4 py-3">
        <p class="text-[11px] font-semibold uppercase tracking-wide text-brand-700">Total Omzet (Final)</p>
        <p class="mt-1 text-lg font-bold tabular-nums text-brand-900">
          {{ formatRupiah(detailReport?.summary?.total_omzet ?? 0) }}
        </p>
      </div>
    </div>

    <div v-else-if="tab === 'sementara'" class="grid gap-3 sm:grid-cols-2">
      <div class="card px-4 py-3">
        <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Jumlah Nota Sementara</p>
        <p class="mt-1 text-lg font-semibold tabular-nums text-amber-700">
          {{ formatNumber(sementaraReport?.summary?.jumlah_nota_sementara ?? 0) }}
        </p>
      </div>
      <div class="card px-4 py-3">
        <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Total Nominal</p>
        <p class="mt-1 text-lg font-semibold tabular-nums text-slate-800">
          {{ formatRupiah(sementaraReport?.summary?.total_nominal ?? 0) }}
        </p>
      </div>
    </div>

    <div v-else-if="tab === 'nota'" class="grid gap-3 sm:grid-cols-2">
      <div class="card px-4 py-3">
        <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Jumlah Nota</p>
        <p class="mt-1 text-lg font-semibold tabular-nums text-slate-800">
          {{ formatNumber(notaMeta.total ?? 0) }}
        </p>
      </div>
    </div>

    <div v-else class="grid gap-3 sm:grid-cols-2">
      <div class="card px-4 py-3">
        <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Total Qty Keluar</p>
        <p class="mt-1 text-lg font-semibold tabular-nums text-slate-800">
          {{ formatNumber(barangReport?.summary?.total_qty_keluar ?? 0) }}
        </p>
      </div>
      <div class="card border-brand-200 bg-brand-50/60 px-4 py-3">
        <p class="text-[11px] font-semibold uppercase tracking-wide text-brand-700">Total Omzet</p>
        <p class="mt-1 text-lg font-bold tabular-nums text-brand-900">
          {{ formatRupiah(barangReport?.summary?.total_omzet ?? 0) }}
        </p>
      </div>
    </div>

    <div class="card overflow-hidden">
      <InlineAlert v-if="error" class="m-4" :message="error" />

      <div v-else-if="tab === 'detail'">
        <ReportTable
          :columns="detailColumns"
          :rows="detailRows"
          :loading="loading"
          empty-title="Belum ada nota FINAL/DIBATALKAN"
          @retry="load"
        >
          <template #cell="{ row, column }">
            <template v-if="column.key === 'tanggal'">{{ formatDate(row.tanggal) }}</template>
            <template v-else-if="column.key === 'nomor_invoice'">
              <span class="font-mono text-xs font-semibold text-slate-800">{{ row.nomor_invoice }}</span>
            </template>
            <template v-else-if="column.key === 'jumlah'">{{ formatNumber(row.jumlah) }}</template>
            <template v-else-if="column.key === 'harga_jual' || column.key === 'nilai'">
              {{ formatRupiah(rowValue(row as unknown as Record<string, unknown>, column.key) as number) }}
            </template>
            <template v-else-if="column.key === 'status'">
              <span class="badge ring-1 ring-inset" :class="statusClass(row.status)">
                {{ row.status }}
              </span>
            </template>
            <template v-else>{{ rowValue(row as unknown as Record<string, unknown>, column.key) ?? '—' }}</template>
          </template>
        </ReportTable>
      </div>

      <div v-else-if="tab === 'sementara'">
        <ReportTable
          :columns="sementaraColumns"
          :rows="sementaraRows"
          :loading="loading"
          empty-title="Belum ada nota sementara"
          @retry="load"
        >
          <template #cell="{ row, column }">
            <template v-if="column.key === 'tanggal'">{{ formatDate(row.tanggal) }}</template>
            <template v-else-if="column.key === 'nomor_invoice'">
              <button
                type="button"
                class="font-mono text-xs font-semibold text-brand-700 hover:underline"
                @click="selectedSementara = row"
              >
                {{ row.nomor_invoice }}
              </button>
            </template>
            <template v-else-if="column.key === 'total'">{{ formatRupiah(row.total) }}</template>
            <template v-else-if="column.key === 'status'">
              <span class="badge ring-1 ring-inset" :class="statusClass(row.status ?? 'SEMENTARA')">
                {{ row.status ?? 'Sementara' }}
              </span>
            </template>
            <template v-else-if="column.key === 'actions'">
              <button
                type="button"
                class="btn btn-secondary px-2.5 py-1.5"
                title="Preview item (read-only)"
                @click="selectedSementara = row"
              >
                <Eye class="h-3.5 w-3.5" />
                <span class="sr-only">Lihat item {{ row.nomor_invoice }}</span>
              </button>
            </template>
            <template v-else>{{ rowValue(row as unknown as Record<string, unknown>, column.key) ?? '—' }}</template>
          </template>
        </ReportTable>
      </div>

      <div v-else-if="tab === 'nota'">
        <ReportTable
          :columns="notaColumns"
          :rows="notaRows"
          :loading="loading"
          empty-title="Belum ada nota penjualan"
          empty-description="Ubah rentang tanggal, pelanggan, pemasar, atau status nota."
          @retry="load"
        >
          <template #cell="{ row, column }">
            <template v-if="column.key === 'nomor_invoice'">
              <button
                type="button"
                class="font-mono text-xs font-semibold text-brand-700 hover:underline"
                @click="selectedSaleId = row.id"
              >
                {{ row.nomor_invoice }}
              </button>
            </template>
            <template v-else-if="column.key === 'tanggal'">
              {{ formatDateTime(row.tanggal) }}
            </template>
            <template v-else-if="column.key === 'nama_pelanggan'">
              {{ row.nama_pelanggan || '—' }}
            </template>
            <template v-else-if="column.key === 'nama_pemasar'">
              {{ row.nama_pemasar || '—' }}
            </template>
            <template v-else-if="column.key === 'jumlah_item'">
              {{ formatNumber(row.jumlah_item) }}
            </template>
            <template v-else-if="column.key === 'total_nominal'">
              {{ formatRupiah(row.total_nominal) }}
            </template>
            <template v-else-if="column.key === 'status'">
              <span class="badge ring-1 ring-inset" :class="statusClass(row.status)">
                {{ row.status }}
              </span>
            </template>
            <template v-else-if="column.key === 'actions'">
              <button
                type="button"
                class="btn btn-secondary px-2.5 py-1.5"
                title="Lihat detail (read-only)"
                @click="selectedSaleId = row.id"
              >
                <Eye class="h-3.5 w-3.5" />
                <span class="sr-only">Lihat detail {{ row.nomor_invoice }}</span>
              </button>
            </template>
            <template v-else>
              {{ rowValue(row as unknown as Record<string, unknown>, column.key) ?? '—' }}
            </template>
          </template>
        </ReportTable>

        <PaginationBar
          :page="notaPage"
          :limit="notaLimit"
          :total="notaMeta.total"
          :total-pages="notaMeta.total_pages"
          :loading="loading"
          @update:page="changeNotaPage"
          @update:limit="changeNotaLimit"
        />
      </div>

      <div v-else>
        <div
          v-if="selectedBarang"
          class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50 px-4 py-3"
        >
          <div>
            <p class="text-sm font-semibold text-slate-800">
              Rincian: {{ selectedBarang.nama_barang }}
            </p>
            <p class="text-xs text-slate-500">
              {{ selectedBarang.barcode }} · filter tanggal/pelanggan tetap dipertahankan
            </p>
          </div>
          <button type="button" class="btn btn-secondary" @click="closeDrillDown">
            <ArrowLeft class="h-4 w-4" />
            Kembali
          </button>
        </div>

        <InlineAlert v-if="drillError && selectedBarang" class="m-4" :message="drillError" />
        <ReportTable
          v-if="selectedBarang"
          :columns="drillColumns"
          :rows="drillRows"
          :loading="drillLoading"
          empty-title="Belum ada rincian transaksi barang"
          @retry="selectedBarang && openDrillDown(selectedBarang)"
        >
          <template #cell="{ row, column }">
            <template v-if="column.key === 'tanggal'">{{ formatDate(row.tanggal) }}</template>
            <template v-else-if="column.key === 'nomor_invoice'">
              <span class="font-mono text-xs text-slate-700">{{ row.nomor_invoice }}</span>
            </template>
            <template v-else-if="column.key === 'jumlah'">{{ formatNumber(row.jumlah) }}</template>
            <template v-else-if="column.key === 'harga_jual'">{{ formatRupiah(row.harga_jual) }}</template>
            <template v-else>{{ rowValue(row as unknown as Record<string, unknown>, column.key) ?? '—' }}</template>
          </template>
        </ReportTable>

        <ReportTable
          v-else
          :columns="barangColumns"
          :rows="barangRows"
          :loading="loading"
          empty-title="Belum ada rekap barang"
          @retry="load"
        >
          <template #cell="{ row, column }">
            <template v-if="column.key === 'nama_barang'">
              <button
                type="button"
                class="text-left font-medium text-brand-700 hover:underline"
                @click="openDrillDown(row)"
              >
                {{ row.nama_barang }}
              </button>
            </template>
            <template v-else-if="column.key === 'barcode'">
              <span class="font-mono text-xs text-slate-500">{{ row.barcode }}</span>
            </template>
            <template v-else-if="column.key === 'total_keluar'">
              {{ formatNumber(row.total_keluar) }}
            </template>
            <template v-else-if="column.key === 'karton'">
              {{ formatNumber(row.karton) }} karton
            </template>
            <template v-else-if="column.key === 'rata_rata_harga_jual' || column.key === 'total_nilai'">
              {{ formatRupiah(rowValue(row as unknown as Record<string, unknown>, column.key) as number) }}
            </template>
            <template v-else>{{ rowValue(row as unknown as Record<string, unknown>, column.key) ?? '—' }}</template>
          </template>
        </ReportTable>
      </div>
    </div>

    <AppModal
      :open="Boolean(selectedSementara)"
      title="Preview Nota Sementara"
      description="Read-only. Tidak tersedia aksi Edit atau Finish dari halaman laporan."
      size="lg"
      @close="selectedSementara = null"
    >
      <div v-if="selectedSementara" class="space-y-4">
        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Invoice</p>
            <p class="mt-0.5 font-mono text-sm font-semibold text-slate-900">
              {{ selectedSementara.nomor_invoice }}
            </p>
          </div>
          <div>
            <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Tanggal</p>
            <p class="mt-0.5 text-sm text-slate-700">{{ formatDate(selectedSementara.tanggal) }}</p>
          </div>
          <div>
            <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Pelanggan</p>
            <p class="mt-0.5 text-sm text-slate-700">{{ selectedSementara.pelanggan }}</p>
          </div>
          <div>
            <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Total</p>
            <p class="mt-0.5 text-sm font-semibold text-slate-800">{{ formatRupiah(selectedSementara.total) }}</p>
          </div>
        </div>

        <div class="overflow-x-auto rounded-lg border border-slate-200">
          <table class="min-w-full divide-y divide-slate-200 text-sm">
            <thead class="bg-slate-50">
              <tr>
                <th class="px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Barang</th>
                <th class="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Qty</th>
                <th class="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Harga Jual</th>
                <th class="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Subtotal</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <tr v-for="(item, index) in selectedSementara.items ?? []" :key="index">
                <td class="px-3 py-2.5 font-medium text-slate-800">{{ item.nama_barang }}</td>
                <td class="px-3 py-2.5 text-right tabular-nums text-slate-600">{{ item.jumlah }} {{ item.satuan }}</td>
                <td class="px-3 py-2.5 text-right tabular-nums text-slate-600">{{ formatRupiah(item.harga_jual) }}</td>
                <td class="px-3 py-2.5 text-right tabular-nums text-slate-800">{{ formatRupiah(item.subtotal) }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <EmptyState v-if="!selectedSementara.items?.length" title="Tidak ada item" />
      </div>

      <template #footer>
        <button type="button" class="btn btn-primary" @click="selectedSementara = null">Tutup</button>
      </template>
    </AppModal>

    <BarangKeluarDetailModal
      :open="Boolean(selectedSaleId)"
      :sale-id="selectedSaleId"
      readonly
      @close="selectedSaleId = null"
    />
  </div>
</template>
