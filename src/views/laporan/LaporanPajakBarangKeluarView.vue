<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ArrowLeft, Eye, RefreshCw } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import ExportExcelButton from '@/components/common/ExportExcelButton.vue'
import ReportTable, { type ReportColumn } from '@/components/reports/ReportTable.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import { ApiError } from '@/api/errors'
import { listCustomers, listSuppliers } from '@/api/endpoints/master'
import {
  getPajakBarangKeluar,
  getPajakBarangKeluarDetail,
} from '@/api/endpoints/reports'
import type { Customer, Supplier } from '@/api/types/master'
import type {
  PajakBarangKeluarDetailData,
  PajakBarangKeluarItem,
  PajakBarangKeluarResponse,
  PajakBarangKeluarRow,
} from '@/api/types/reports'
import { excelFileName, type ExcelColumn } from '@/utils/excel'
import { startOfMonthString, todayDateString } from '@/utils/date'
import { formatDate, formatNumber, formatPercent, formatRupiah } from '@/utils/format'

const startDate = ref(startOfMonthString())
const endDate = ref(todayDateString())
const supplierId = ref('')
const pelangganId = ref('')
const taxStatus = ref<'' | 'PAJAK' | 'NON_PAJAK'>('')

const suppliers = ref<Supplier[]>([])
const customers = ref<Customer[]>([])

const report = ref<PajakBarangKeluarResponse | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)
const filterError = ref<string | null>(null)

const selected = ref<PajakBarangKeluarRow | null>(null)
const detail = ref<PajakBarangKeluarDetailData | null>(null)
const detailLoading = ref(false)
const detailError = ref<string | null>(null)

const rows = computed<PajakBarangKeluarRow[]>(() => report.value?.data ?? [])
const summary = computed(() => report.value?.summary ?? {})
const detailItems = computed<PajakBarangKeluarItem[]>(() => detail.value?.items ?? [])

onMounted(async () => {
  try {
    const [supplierResponse, customerResponse] = await Promise.all([
      listSuppliers({ page: 1, limit: 100 }),
      listCustomers({ page: 1, limit: 100 }),
    ])
    suppliers.value = supplierResponse.data
    customers.value = customerResponse.data
  } catch {
    suppliers.value = []
    customers.value = []
  }
  await load()
})

async function load(): Promise<void> {
  filterError.value = null
  closeDetail()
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
  try {
    report.value = await getPajakBarangKeluar({
      tanggal_awal: startDate.value,
      tanggal_akhir: endDate.value,
      supplier_id: supplierId.value || undefined,
      pelanggan_id: pelangganId.value || undefined,
      tax_status: taxStatus.value || undefined,
    })
  } catch (caught) {
    report.value = null
    error.value = caught instanceof ApiError ? caught.message : 'Gagal memuat laporan pajak.'
  } finally {
    loading.value = false
  }
}

async function openDetail(row: PajakBarangKeluarRow): Promise<void> {
  selected.value = row
  detail.value = null
  detailError.value = null
  detailLoading.value = true
  try {
    const response = await getPajakBarangKeluarDetail(row.nota_id)
    detail.value = {
      nota_id: response.data?.nota_id ?? row.nota_id,
      nomor_invoice: response.data?.nomor_invoice ?? row.nomor_invoice,
      tanggal: response.data?.tanggal ?? row.tanggal,
      pelanggan_id: response.data?.pelanggan_id ?? row.pelanggan_id,
      nama_pelanggan: response.data?.nama_pelanggan ?? row.nama_pelanggan,
      jumlah_item: response.data?.jumlah_item ?? row.jumlah_item,
      total_dpp: response.data?.total_dpp ?? row.total_dpp,
      total_ppn: response.data?.total_ppn ?? row.total_ppn,
      total_nilai_transaksi:
        response.data?.total_nilai_transaksi ?? row.total_nilai_transaksi,
      items: response.data?.items ?? [],
    }
  } catch (caught) {
    detailError.value =
      caught instanceof ApiError ? caught.message : 'Gagal memuat detail item pajak.'
  } finally {
    detailLoading.value = false
  }
}

function closeDetail(): void {
  selected.value = null
  detail.value = null
  detailError.value = null
}

const listColumns: ReportColumn[] = [
  { key: 'nomor_invoice', label: 'Nomor Invoice', width: '12rem' },
  { key: 'tanggal', label: 'Tanggal', width: '8rem' },
  { key: 'nama_pelanggan', label: 'Pelanggan', width: '16rem' },
  { key: 'jumlah_item', label: 'Jumlah Item', align: 'right' },
  { key: 'total_dpp', label: 'Total DPP', align: 'right' },
  { key: 'total_ppn', label: 'Total PPN', align: 'right' },
  { key: 'total_nilai_transaksi', label: 'Total Nilai Transaksi', align: 'right' },
  { key: 'aksi', label: 'Aksi', align: 'center', width: '6rem' },
]

const detailColumns: ReportColumn[] = [
  { key: 'barang', label: 'Barang', width: '16rem' },
  { key: 'supplier_name', label: 'Supplier', width: '13rem' },
  { key: 'tax_status', label: 'Status Pajak', width: '7rem' },
  { key: 'satuan', label: 'Satuan' },
  { key: 'jumlah', label: 'Jumlah', align: 'right' },
  { key: 'harga_jual', label: 'Harga Jual', align: 'right' },
  { key: 'dpp', label: 'DPP', align: 'right' },
  { key: 'tax_rate', label: 'Tarif PPN', align: 'right' },
  { key: 'nilai_ppn', label: 'Nilai PPN', align: 'right' },
  { key: 'total_nilai', label: 'Total Nilai', align: 'right' },
]

const listExportColumns: ExcelColumn[] = [
  { key: 'nomor_invoice', header: 'Nomor Invoice', width: 22 },
  { key: 'tanggal', header: 'Tanggal', width: 14 },
  { key: 'nama_pelanggan', header: 'Pelanggan', width: 28 },
  { key: 'jumlah_item', header: 'Jumlah Item', width: 12, format: '#,##0' },
  { key: 'total_dpp', header: 'Total DPP', width: 16, format: '#,##0.00' },
  { key: 'total_ppn', header: 'Total PPN', width: 16, format: '#,##0.00' },
  { key: 'total_nilai_transaksi', header: 'Total Nilai Transaksi', width: 18, format: '#,##0.00' },
]

const detailExportColumns: ExcelColumn[] = [
  { key: 'barcode', header: 'Kode Barang', width: 16 },
  { key: 'nama_barang', header: 'Nama Barang', width: 28 },
  { key: 'supplier_name', header: 'Supplier', width: 24 },
  { key: 'tax_status', header: 'Status Pajak', width: 12 },
  { key: 'satuan', header: 'Satuan', width: 10 },
  { key: 'jumlah', header: 'Jumlah', width: 10, format: '#,##0' },
  { key: 'harga_jual', header: 'Harga Jual', width: 14, format: '#,##0.00' },
  { key: 'dpp', header: 'DPP', width: 16, format: '#,##0.00' },
  { key: 'tax_rate', header: 'Tarif PPN (%)', width: 12, format: '#,##0' },
  { key: 'nilai_ppn', header: 'Nilai PPN', width: 16, format: '#,##0.00' },
  { key: 'total_nilai', header: 'Total Nilai', width: 16, format: '#,##0.00' },
]

const exportColumns = computed<ExcelColumn[]>(() =>
  selected.value ? detailExportColumns : listExportColumns,
)

const exportRows = computed<Record<string, unknown>[]>(() => {
  if (selected.value) {
    return detailItems.value.map((item) => ({
      barcode: item.barcode ?? '',
      nama_barang: item.nama_barang ?? '',
      supplier_name: item.supplier_name ?? '',
      tax_status: item.tax_status ?? '',
      satuan: item.satuan ?? '',
      jumlah: Number(item.jumlah ?? 0),
      harga_jual: Number(item.harga_jual ?? 0),
      dpp: Number(item.dpp ?? 0),
      tax_rate: Number(item.tax_rate ?? 0),
      nilai_ppn: Number(item.nilai_ppn ?? 0),
      total_nilai: Number(item.total_nilai ?? 0),
    }))
  }

  return rows.value.map((row) => ({
    nomor_invoice: row.nomor_invoice ?? '',
    tanggal: formatDate(row.tanggal),
    nama_pelanggan: row.nama_pelanggan ?? '',
    jumlah_item: Number(row.jumlah_item ?? 0),
    total_dpp: Number(row.total_dpp ?? 0),
    total_ppn: Number(row.total_ppn ?? 0),
    total_nilai_transaksi: Number(row.total_nilai_transaksi ?? 0),
  }))
})

const tableRows = computed<Record<string, unknown>[]>(() =>
  rows.value as unknown as Record<string, unknown>[],
)

const detailTableRows = computed<Record<string, unknown>[]>(() =>
  detailItems.value as unknown as Record<string, unknown>[],
)

const headerInfo = computed(() => ({
  nomor_invoice: detail.value?.nomor_invoice ?? selected.value?.nomor_invoice ?? '—',
  tanggal: detail.value?.tanggal ?? selected.value?.tanggal,
  nama_pelanggan: detail.value?.nama_pelanggan ?? selected.value?.nama_pelanggan ?? '—',
  jumlah_item: detail.value?.jumlah_item ?? selected.value?.jumlah_item ?? 0,
  total_dpp: detail.value?.total_dpp ?? selected.value?.total_dpp ?? 0,
  total_ppn: detail.value?.total_ppn ?? selected.value?.total_ppn ?? 0,
  total_nilai_transaksi:
    detail.value?.total_nilai_transaksi ?? selected.value?.total_nilai_transaksi ?? 0,
}))
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="Laporan Pajak Barang Keluar"
      description="Daftar invoice FINAL yang memiliki minimal satu item barang berpajak. Klik nomor invoice untuk melihat rincian item pajak."
    >
      <template #actions>
        <ExportExcelButton
          :file-name="
            excelFileName(
              'laporan-pajak-barang-keluar',
              selected?.nomor_invoice,
            )
          "
          :sheet-name="selected ? 'Detail Pajak Invoice' : 'Pajak Barang Keluar'"
          :title="
            selected
              ? `Laporan Pajak — ${headerInfo.nomor_invoice}`
              : 'Laporan Pajak Barang Keluar'
          "
          :subtitle="`${formatDate(startDate)} s/d ${formatDate(endDate)}`"
          :columns="exportColumns"
          :rows="exportRows"
          :disabled="loading || detailLoading"
        />
      </template>
    </PageHeader>

    <div class="card p-4">
      <div class="grid gap-3 lg:grid-cols-12">
        <div class="lg:col-span-2">
          <label for="pk-start" class="label">Tanggal Awal</label>
          <input id="pk-start" v-model="startDate" type="date" class="input" />
        </div>
        <div class="lg:col-span-2">
          <label for="pk-end" class="label">Tanggal Akhir</label>
          <input id="pk-end" v-model="endDate" type="date" class="input" />
        </div>
        <div class="lg:col-span-2">
          <label for="pk-supplier" class="label">Supplier</label>
          <select id="pk-supplier" v-model="supplierId" class="input">
            <option value="">Semua supplier</option>
            <option v-for="supplier in suppliers" :key="supplier.id" :value="supplier.id">
              {{ supplier.name }}
            </option>
          </select>
        </div>
        <div class="lg:col-span-2">
          <label for="pk-customer" class="label">Pelanggan</label>
          <select id="pk-customer" v-model="pelangganId" class="input">
            <option value="">Semua pelanggan</option>
            <option v-for="customer in customers" :key="customer.id" :value="customer.id">
              {{ customer.name }}
            </option>
          </select>
        </div>
        <div class="lg:col-span-2">
          <label for="pk-tax" class="label">Status Pajak Barang</label>
          <select id="pk-tax" v-model="taxStatus" class="input">
            <option value="">Default (PAJAK)</option>
            <option value="PAJAK">PAJAK</option>
            <option value="NON_PAJAK">NON_PAJAK</option>
          </select>
        </div>
        <div class="flex items-end lg:col-span-2">
          <button type="button" class="btn btn-primary w-full" :disabled="loading" @click="load">
            <RefreshCw class="h-4 w-4" :class="loading ? 'animate-spin' : ''" />
            Tampilkan
          </button>
        </div>
      </div>
      <InlineAlert v-if="filterError" class="mt-3" :message="filterError" />
    </div>

    <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div class="card px-4 py-3">
        <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Jumlah Invoice</p>
        <p class="mt-1 text-lg font-semibold tabular-nums text-slate-800">
          {{ formatNumber(summary.jumlah_invoice ?? 0) }}
        </p>
      </div>
      <div class="card px-4 py-3">
        <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Total DPP</p>
        <p class="mt-1 text-lg font-semibold tabular-nums text-slate-800">
          {{ formatRupiah(summary.total_dpp ?? 0) }}
        </p>
      </div>
      <div class="card px-4 py-3">
        <p class="text-[11px] font-semibold uppercase tracking-wide text-amber-700">Total PPN</p>
        <p class="mt-1 text-lg font-semibold tabular-nums text-amber-800">
          {{ formatRupiah(summary.total_ppn ?? 0) }}
        </p>
      </div>
      <div class="card border-brand-200 bg-brand-50/60 px-4 py-3">
        <p class="text-[11px] font-semibold uppercase tracking-wide text-brand-700">Total Nilai Transaksi</p>
        <p class="mt-1 text-lg font-bold tabular-nums text-brand-900">
          {{ formatRupiah(summary.total_nilai_transaksi ?? 0) }}
        </p>
      </div>
    </div>

    <div class="card overflow-hidden">
      <InlineAlert v-if="error" class="m-4" :message="error" />

      <div
        v-if="selected"
        class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50 px-4 py-3"
      >
        <div>
          <p class="text-sm font-semibold text-slate-800">
            Invoice: {{ headerInfo.nomor_invoice }}
          </p>
          <p class="text-xs text-slate-500">
            {{ formatDate(headerInfo.tanggal) }} · {{ headerInfo.nama_pelanggan }} ·
            {{ formatNumber(headerInfo.jumlah_item) }} item pajak
          </p>
        </div>
        <button type="button" class="btn btn-secondary" @click="closeDetail">
          <ArrowLeft class="h-4 w-4" />
          Kembali
        </button>
      </div>

      <div
        v-if="selected"
        class="grid gap-3 border-b border-slate-100 px-4 py-3 sm:grid-cols-3"
      >
        <div class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Total DPP</p>
          <p class="mt-0.5 text-sm font-semibold tabular-nums text-slate-800">
            {{ formatRupiah(headerInfo.total_dpp) }}
          </p>
        </div>
        <div class="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-amber-700">Total PPN</p>
          <p class="mt-0.5 text-sm font-semibold tabular-nums text-amber-800">
            {{ formatRupiah(headerInfo.total_ppn) }}
          </p>
        </div>
        <div class="rounded-lg border border-brand-200 bg-brand-50/60 px-3 py-2">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-brand-700">Total Nilai Transaksi</p>
          <p class="mt-0.5 text-sm font-bold tabular-nums text-brand-900">
            {{ formatRupiah(headerInfo.total_nilai_transaksi) }}
          </p>
        </div>
      </div>

      <InlineAlert v-if="detailError" class="m-4" :message="detailError" />

      <ReportTable
        v-if="selected"
        :columns="detailColumns"
        :rows="detailTableRows"
        :loading="detailLoading"
        empty-title="Tidak ada item pajak pada invoice ini"
        @retry="selected && openDetail(selected)"
      >
        <template #cell="{ row, column }">
          <template v-if="column.key === 'barang'">
            <p class="font-medium text-slate-800">{{ row.nama_barang ?? '—' }}</p>
            <p class="font-mono text-xs text-slate-400">{{ row.barcode ?? '—' }}</p>
          </template>
          <template v-else-if="column.key === 'supplier_name'">
            {{ row.supplier_name || '—' }}
          </template>
          <template v-else-if="column.key === 'tax_status'">
            <span
              class="inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold"
              :class="
                row.tax_status === 'PAJAK'
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-slate-100 text-slate-600'
              "
            >
              {{ row.tax_status ?? '—' }}
            </span>
          </template>
          <template v-else-if="column.key === 'jumlah'">
            {{ formatNumber(Number(row.jumlah ?? 0)) }}
          </template>
          <template
            v-else-if="
              column.key === 'harga_jual' ||
              column.key === 'dpp' ||
              column.key === 'nilai_ppn' ||
              column.key === 'total_nilai'
            "
          >
            {{ formatRupiah(Number(row[column.key] ?? 0)) }}
          </template>
          <template v-else-if="column.key === 'tax_rate'">
            {{ formatPercent(Number(row.tax_rate ?? 0)) }}
          </template>
          <template v-else>{{ row[column.key] ?? '—' }}</template>
        </template>
      </ReportTable>

      <ReportTable
        v-else
        :columns="listColumns"
        :rows="tableRows"
        :loading="loading"
        :row-key="(row) => String((row as unknown as PajakBarangKeluarRow).nota_id ?? '')"
        empty-title="Belum ada data pajak barang keluar"
        empty-description="Ubah rentang tanggal atau filter supplier/pelanggan/status pajak."
        @retry="load"
      >
        <template #cell="{ row, column }">
          <template v-if="column.key === 'nomor_invoice'">
            <button
              type="button"
              class="font-mono text-xs font-semibold text-brand-700 hover:underline"
              @click="openDetail(row as unknown as PajakBarangKeluarRow)"
            >
              {{ row.nomor_invoice ?? '—' }}
            </button>
          </template>
          <template v-else-if="column.key === 'tanggal'">
            {{ formatDate(row.tanggal as string) }}
          </template>
          <template v-else-if="column.key === 'jumlah_item'">
            {{ formatNumber(Number(row.jumlah_item ?? 0)) }}
          </template>
          <template
            v-else-if="
              column.key === 'total_dpp' ||
              column.key === 'total_ppn' ||
              column.key === 'total_nilai_transaksi'
            "
          >
            {{ formatRupiah(Number(row[column.key] ?? 0)) }}
          </template>
          <template v-else-if="column.key === 'aksi'">
            <button
              type="button"
              class="btn btn-secondary px-2.5 py-1 text-xs"
              @click="openDetail(row as unknown as PajakBarangKeluarRow)"
            >
              <Eye class="h-3.5 w-3.5" />
              Detail
            </button>
          </template>
          <template v-else>{{ row[column.key] ?? '—' }}</template>
        </template>
      </ReportTable>
    </div>
  </div>
</template>
