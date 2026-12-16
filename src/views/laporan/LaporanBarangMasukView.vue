<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { ArrowLeft, RefreshCw, X } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import ExportExcelButton from '@/components/common/ExportExcelButton.vue'
import ReportTable, { type ReportColumn } from '@/components/reports/ReportTable.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import ProductPicker from '@/components/common/ProductPicker.vue'
import AppModal from '@/components/common/AppModal.vue'
import { ApiError } from '@/api/errors'
import { listSuppliers } from '@/api/endpoints/master'
import {
  getBarangMasukProdukMutasi,
  getBarangMasukReport,
} from '@/api/endpoints/reports'
import type { Item, Supplier } from '@/api/types/master'
import type {
  BarangMasukMode,
  BarangMasukNotaRow,
  BarangMasukRekapBarangRow,
  BarangMasukReportResponse,
  BarangMasukRow,
  BarangMasukSummary,
} from '@/api/types/reports'
import type { ExcelColumn } from '@/utils/excel'
import { excelFileName } from '@/utils/excel'
import { startOfMonthString, todayDateString } from '@/utils/date'
import { formatDate, formatNumber, formatRupiah } from '@/utils/format'

const mode = ref<BarangMasukMode>('detail')
const startDate = ref(startOfMonthString())
const endDate = ref(todayDateString())
const supplierId = ref('')
const suppliers = ref<Supplier[]>([])
const itemFilter = ref<Item | null>(null)

const report = ref<BarangMasukReportResponse | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)
const filterError = ref<string | null>(null)

const drillItem = ref<BarangMasukRekapBarangRow | null>(null)
const drillRows = ref<BarangMasukRow[]>([])
const drillSummary = ref<BarangMasukSummary | null>(null)
const drillLoading = ref(false)
const drillError = ref<string | null>(null)

const selectedNota = ref<BarangMasukNotaRow | null>(null)

const isRekapMode = computed(() => mode.value === 'barang' || mode.value === 'produk')
const isNotaMode = computed(() => mode.value === 'nota')

const detailRows = computed<BarangMasukRow[]>(() =>
  drillItem.value ? drillRows.value : ((report.value?.data ?? []) as BarangMasukRow[]),
)
const rekapRows = computed<BarangMasukRekapBarangRow[]>(() =>
  isRekapMode.value ? ((report.value?.data ?? []) as BarangMasukRekapBarangRow[]) : [],
)
const notaRows = computed<BarangMasukNotaRow[]>(() =>
  isNotaMode.value ? ((report.value?.data ?? []) as BarangMasukNotaRow[]) : [],
)
const summary = computed<BarangMasukSummary>(() =>
  drillItem.value ? (drillSummary.value ?? {}) : (report.value?.summary ?? {}),
)

const reportRowsForTable = computed<Record<string, unknown>[]>(() => {
  if (isRekapMode.value) {
    return rekapRows.value as unknown as Record<string, unknown>[]
  }
  if (isNotaMode.value) {
    return notaRows.value as unknown as Record<string, unknown>[]
  }
  return detailRows.value as unknown as Record<string, unknown>[]
})

onMounted(async () => {
  try {
    const response = await listSuppliers({ page: 1, limit: 100 })
    suppliers.value = response.data
  } catch {
    suppliers.value = []
  }
  await load()
})

watch(mode, () => {
  drillItem.value = null
  drillRows.value = []
  drillError.value = null
  selectedNota.value = null
  void load()
})

function onFilterItem(item: Item): void {
  itemFilter.value = item
}

function clearFilterItem(): void {
  itemFilter.value = null
}

async function load(): Promise<void> {
  filterError.value = null
  drillItem.value = null
  drillRows.value = []
  drillError.value = null
  selectedNota.value = null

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
    report.value = await getBarangMasukReport({
      mode: mode.value,
      tanggal_awal: startDate.value,
      tanggal_akhir: endDate.value,
      supplier_id: supplierId.value || undefined,
      item_id: itemFilter.value?.id || undefined,
    })
  } catch (caught) {
    report.value = null
    error.value = caught instanceof ApiError ? caught.message : 'Gagal memuat laporan.'
  } finally {
    loading.value = false
  }
}

async function openDrill(row: BarangMasukRekapBarangRow): Promise<void> {
  drillItem.value = row
  drillLoading.value = true
  drillError.value = null
  drillRows.value = []
  drillSummary.value = null
  try {
    const response = await getBarangMasukProdukMutasi(row.barang_id, {
      tanggal_awal: startDate.value,
      tanggal_akhir: endDate.value,
      supplier_id: supplierId.value || undefined,
    })
    drillRows.value = response.data ?? []
    drillSummary.value = response.summary ?? null
  } catch (caught) {
    drillRows.value = []
    drillError.value =
      caught instanceof ApiError ? caught.message : 'Gagal memuat mutasi produk.'
  } finally {
    drillLoading.value = false
  }
}

function closeDrill(): void {
  drillItem.value = null
  drillRows.value = []
  drillSummary.value = null
  drillError.value = null
}

function rowValue(row: Record<string, unknown>, key: string): unknown {
  return row[key]
}

function toRekapRow(row: Record<string, unknown>): BarangMasukRekapBarangRow {
  return row as unknown as BarangMasukRekapBarangRow
}

function toNotaRow(row: Record<string, unknown>): BarangMasukNotaRow {
  return row as unknown as BarangMasukNotaRow
}

const drillTableRows = computed<Record<string, unknown>[]>(
  () => drillRows.value as unknown as Record<string, unknown>[],
)

function money(key: string): boolean {
  return key === 'harga_beli' || key === 'total_nota' || key === 'total_nominal'
}

const detailColumns: ReportColumn[] = [
  { key: 'tanggal', label: 'Tanggal', width: '8rem' },
  { key: 'nomor_nota', label: 'Nomor Nota', width: '10rem' },
  { key: 'nama_barang', label: 'Barang', width: '16rem' },
  { key: 'satuan', label: 'Satuan' },
  { key: 'jumlah', label: 'Jumlah', align: 'right' },
  { key: 'harga_beli', label: 'Harga Beli (Bersih)', align: 'right' },
  { key: 'total_nota', label: 'Total Nota', align: 'right' },
  { key: 'pemasok', label: 'Supplier' },
]

const rekapColumns: ReportColumn[] = [
  { key: 'nama_barang', label: 'Barang', width: '18rem' },
  { key: 'satuan', label: 'Satuan' },
  { key: 'jumlah_nota', label: 'Jumlah Nota', align: 'right' },
  { key: 'total_jumlah', label: 'Total Jumlah', align: 'right' },
  { key: 'total_nominal', label: 'Total Nominal', align: 'right' },
]

const notaColumns: ReportColumn[] = [
  { key: 'nomor_nota', label: 'Nomor Nota', width: '11rem' },
  { key: 'tanggal', label: 'Tanggal', width: '9rem' },
  { key: 'supplier', label: 'Supplier', width: '16rem' },
  { key: 'jumlah_item', label: 'Jumlah Item', align: 'right' },
  { key: 'total_nota', label: 'Total Nota', align: 'right' },
]

const columns = computed<ReportColumn[]>(() => {
  if (isRekapMode.value) return rekapColumns
  if (isNotaMode.value) return notaColumns
  return detailColumns
})

const drilColumns = detailColumns

const exportColumns = computed<ExcelColumn[]>(() => {
  if (isRekapMode.value && !drillItem.value) {
    return [
      { key: 'barcode', header: 'Kode Barang', width: 18 },
      { key: 'nama_barang', header: 'Nama Barang', width: 28 },
      { key: 'satuan', header: 'Satuan', width: 12 },
      { key: 'jumlah_nota', header: 'Jumlah Nota', width: 14, format: '#,##0' },
      { key: 'total_jumlah', header: 'Total Jumlah', width: 16, format: '#,##0' },
      { key: 'total_nominal', header: 'Total Nominal', width: 18, format: '#,##0.00' },
    ]
  }
  if (isNotaMode.value) {
    return [
      { key: 'nomor_nota', header: 'Nomor Nota', width: 18 },
      { key: 'tanggal', header: 'Tanggal', width: 14 },
      { key: 'supplier', header: 'Supplier', width: 24 },
      { key: 'nama_barang', header: 'Nama Barang', width: 28 },
      { key: 'satuan', header: 'Satuan', width: 12 },
      { key: 'jumlah', header: 'Jumlah', width: 12, format: '#,##0' },
      { key: 'harga_beli', header: 'Harga Beli', width: 16, format: '#,##0.00' },
      { key: 'total_nota', header: 'Total Nota', width: 16, format: '#,##0.00' },
    ]
  }
  return detailColumns.map((column) => ({
    key: column.key,
    header: column.label,
    width: column.key === 'nama_barang' ? 28 : column.key === 'pemasok' ? 22 : 18,
    format: ['harga_beli', 'total_nota'].includes(column.key)
      ? '#,##0.00'
      : column.key === 'jumlah'
        ? '#,##0'
        : undefined,
  }))
})

const exportRows = computed<Record<string, unknown>[]>(() => {
  if (isRekapMode.value && !drillItem.value) {
    return rekapRows.value.map((row) => ({
      barcode: row.barcode ?? '',
      nama_barang: row.nama_barang ?? '',
      satuan: row.satuan ?? '',
      jumlah_nota: Number(row.jumlah_nota ?? 0),
      total_jumlah: Number(row.total_jumlah ?? 0),
      total_nominal: Number(row.total_nominal ?? 0),
    }))
  }
  if (isNotaMode.value) {
    return notaRows.value.flatMap((nota) => {
      const items = nota.items?.length
        ? nota.items
        : [
            {
              nomor_nota: nota.nomor_nota,
              tanggal: nota.tanggal,
              pemasok: nota.supplier,
              nama_barang: '',
              satuan: '',
              jumlah: 0,
              harga_beli: 0,
              total_nota: nota.total_nota ?? 0,
            },
          ]
      return items.map((item) => ({
        nomor_nota: item.nomor_nota ?? nota.nomor_nota ?? '',
        tanggal: formatDate(item.tanggal ?? nota.tanggal),
        supplier: item.pemasok ?? nota.supplier ?? '',
        nama_barang: item.nama_barang ?? '',
        satuan: item.satuan ?? '',
        jumlah: Number(item.jumlah ?? 0),
        harga_beli: Number(item.harga_beli ?? 0),
        total_nota: Number(item.total_nota ?? 0),
      }))
    })
  }
  return detailRows.value.map((row) => ({
    tanggal: formatDate(row.tanggal),
    nomor_nota: row.nomor_nota ?? '',
    nama_barang: row.nama_barang ?? '',
    satuan: row.satuan ?? '',
    jumlah: Number(row.jumlah ?? 0),
    harga_beli: Number(row.harga_beli ?? 0),
    total_nota: Number(row.total_nota ?? 0),
    pemasok: row.pemasok ?? '',
  }))
})
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="Laporan Barang Masuk"
      description="Nota pembelian aktif dengan harga beli bersih setelah diskon 1–4. Nota yang dibatalkan dikecualikan."
    >
      <template #actions>
        <ExportExcelButton
          :file-name="excelFileName('laporan-barang-masuk', drillItem ? drillItem.barcode || 'produk' : mode)"
          sheet-name="Barang Masuk"
          title="Laporan Barang Masuk"
          :subtitle="`${formatDate(startDate)} s/d ${formatDate(endDate)} · Mode ${drillItem ? 'produk' : mode}`"
          :columns="exportColumns"
          :rows="exportRows"
          :disabled="loading || drillLoading"
        />
      </template>
    </PageHeader>

    <div class="card p-4">
      <div class="grid gap-3 lg:grid-cols-12">
        <div class="lg:col-span-2">
          <label for="bm-mode" class="label">Mode</label>
          <select id="bm-mode" v-model="mode" class="input">
            <option value="detail">Detail</option>
            <option value="barang">Rekap Barang</option>
            <option value="produk">Rekap Produk</option>
            <option value="nota">Rekap Nota</option>
          </select>
        </div>
        <div class="lg:col-span-2">
          <label for="bm-start" class="label">Tanggal Awal</label>
          <input id="bm-start" v-model="startDate" type="date" class="input" />
        </div>
        <div class="lg:col-span-2">
          <label for="bm-end" class="label">Tanggal Akhir</label>
          <input id="bm-end" v-model="endDate" type="date" class="input" />
        </div>
        <div class="lg:col-span-3">
          <label for="bm-supplier" class="label">Supplier</label>
          <select id="bm-supplier" v-model="supplierId" class="input">
            <option value="">Semua supplier</option>
            <option v-for="supplier in suppliers" :key="supplier.id" :value="supplier.id">
              {{ supplier.name }}
            </option>
          </select>
        </div>
        <div class="flex items-end gap-2 lg:col-span-3">
          <button type="button" class="btn btn-primary flex-1" :disabled="loading" @click="load">
            <RefreshCw class="h-4 w-4" :class="loading ? 'animate-spin' : ''" />
            Tampilkan
          </button>
        </div>
      </div>

      <div class="mt-3 grid gap-3 lg:grid-cols-12">
        <div class="lg:col-span-6">
          <label class="label">Filter Barang (opsional)</label>
          <div class="flex flex-wrap items-center gap-2">
            <div class="min-w-[16rem] flex-1">
              <ProductPicker
                placeholder="Cari barang untuk filter item_id…"
                :disabled="loading"
                @select="onFilterItem"
              />
            </div>
            <span
              v-if="itemFilter"
              class="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1.5 text-xs font-medium text-brand-800 ring-1 ring-inset ring-brand-200"
            >
              {{ itemFilter.name }}
              <button
                type="button"
                class="rounded-full p-0.5 hover:bg-brand-100"
                :aria-label="`Hapus filter ${itemFilter.name}`"
                @click="clearFilterItem"
              >
                <X class="h-3.5 w-3.5" />
              </button>
            </span>
          </div>
        </div>
      </div>
      <InlineAlert v-if="filterError" class="mt-3" :message="filterError" />
    </div>

    <div class="grid gap-3 sm:grid-cols-2">
      <div class="card px-4 py-3">
        <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Jumlah Nota</p>
        <p class="mt-1 text-lg font-semibold tabular-nums text-slate-800">
          {{ formatNumber(summary.jumlah_nota ?? 0) }}
        </p>
      </div>
      <div class="card border-brand-200 bg-brand-50/60 px-4 py-3">
        <p class="text-[11px] font-semibold uppercase tracking-wide text-brand-700">Total Nominal</p>
        <p class="mt-1 text-lg font-bold tabular-nums text-brand-900">
          {{ formatRupiah(summary.total_nominal ?? 0) }}
        </p>
      </div>
    </div>

    <div class="card overflow-hidden">
      <InlineAlert v-if="error" class="m-4" :message="error" />

      <template v-else-if="isRekapMode">
        <div
          v-if="drillItem"
          class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50 px-4 py-3"
        >
          <div>
            <p class="text-sm font-semibold text-slate-800">
              Mutasi Barang Masuk: {{ drillItem.nama_barang }}
            </p>
            <p class="text-xs text-slate-500">
              {{ drillItem.barcode }} · filter tanggal/supplier tetap dipertahankan
            </p>
          </div>
          <button type="button" class="btn btn-secondary" @click="closeDrill">
            <ArrowLeft class="h-4 w-4" />
            Kembali
          </button>
        </div>

        <InlineAlert v-if="drillError && drillItem" class="m-4" :message="drillError" />

        <ReportTable
          v-if="drillItem"
          :columns="drilColumns"
          :rows="drillTableRows"
          :loading="drillLoading"
          empty-title="Belum ada mutasi barang pada periode ini"
          @retry="openDrill(drillItem)"
        >
          <template #cell="{ row, column }">
            <template v-if="column.key === 'tanggal'">{{ formatDate(row.tanggal as string) }}</template>
            <template v-else-if="money(column.key)">
              {{ formatRupiah(Number(rowValue(row, column.key) ?? 0)) }}
            </template>
            <template v-else-if="column.key === 'jumlah'">{{ formatNumber(row.jumlah as number) }}</template>
            <template v-else-if="column.key === 'nomor_nota'">
              <span class="font-mono text-xs font-semibold text-slate-800">{{ row.nomor_nota }}</span>
            </template>
            <template v-else>{{ rowValue(row, column.key) ?? '—' }}</template>
          </template>
        </ReportTable>

        <ReportTable
          v-else
          :columns="rekapColumns"
          :rows="reportRowsForTable"
          :loading="loading"
          :empty-title="`Belum ada rekap ${mode === 'produk' ? 'produk' : 'barang'}`"
          empty-description="Ubah rentang tanggal atau filter supplier."
          @retry="load"
        >
          <template #cell="{ row, column }">
            <template v-if="column.key === 'nama_barang'">
              <button
                type="button"
                class="text-left font-medium text-brand-700 hover:underline"
                @click="openDrill(toRekapRow(row))"
              >
                {{ row.nama_barang }}
              </button>
              <p class="font-mono text-xs text-slate-400">{{ row.barcode }}</p>
            </template>
            <template v-else-if="column.key === 'total_jumlah'">
              {{ formatNumber(Number(row.total_jumlah ?? 0)) }}
            </template>
            <template v-else-if="column.key === 'jumlah_nota'">
              {{ formatNumber(Number(row.jumlah_nota ?? 0)) }}
            </template>
            <template v-else-if="column.key === 'total_nominal'">
              {{ formatRupiah(Number(row.total_nominal ?? 0)) }}
            </template>
            <template v-else>{{ rowValue(row, column.key) ?? '—' }}</template>
          </template>
        </ReportTable>
      </template>

      <template v-else-if="isNotaMode">
        <ReportTable
          :columns="notaColumns"
          :rows="reportRowsForTable"
          :loading="loading"
          empty-title="Belum ada nota barang masuk"
          empty-description="Ubah rentang tanggal atau filter supplier."
          @retry="load"
        >
          <template #cell="{ row, column }">
            <template v-if="column.key === 'tanggal'">{{ formatDate(row.tanggal as string) }}</template>
            <template v-else-if="column.key === 'nomor_nota'">
              <button
                type="button"
                class="font-mono text-xs font-semibold text-brand-700 hover:underline"
                @click="selectedNota = toNotaRow(row)"
              >
                {{ row.nomor_nota }}
              </button>
            </template>
            <template v-else-if="column.key === 'total_nota'">
              {{ formatRupiah(Number(row.total_nota ?? 0)) }}
            </template>
            <template v-else-if="column.key === 'jumlah_item'">
              {{ formatNumber(Number(row.jumlah_item ?? 0)) }}
            </template>
            <template v-else>{{ rowValue(row, column.key) ?? '—' }}</template>
          </template>
        </ReportTable>
      </template>

      <ReportTable
        v-else
        :columns="columns"
        :rows="reportRowsForTable"
        :loading="loading"
        empty-title="Belum ada nota barang masuk"
        empty-description="Ubah rentang tanggal atau filter supplier."
        @retry="load"
      >
        <template #cell="{ row, column }">
          <template v-if="column.key === 'tanggal'">{{ formatDate(row.tanggal as string) }}</template>
          <template v-else-if="money(column.key)">
            {{ formatRupiah(Number(rowValue(row, column.key) ?? 0)) }}
          </template>
          <template v-else-if="column.key === 'jumlah'">{{ formatNumber(row.jumlah as number) }}</template>
          <template v-else-if="column.key === 'nomor_nota'">
            <span class="font-mono text-xs font-semibold text-slate-800">{{ row.nomor_nota }}</span>
          </template>
          <template v-else>{{ rowValue(row, column.key) ?? '—' }}</template>
        </template>
      </ReportTable>
    </div>

    <AppModal
      :open="Boolean(selectedNota)"
      :title="selectedNota ? `Rekap Nota ${selectedNota.nomor_nota}` : 'Rekap Nota'"
      description="Rincian item pada nota barang masuk."
      size="lg"
      @close="selectedNota = null"
    >
      <div v-if="selectedNota" class="space-y-4">
        <div class="grid gap-4 sm:grid-cols-3">
          <div>
            <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Tanggal</p>
            <p class="mt-0.5 text-sm text-slate-700">{{ formatDate(selectedNota.tanggal) }}</p>
          </div>
          <div>
            <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Supplier</p>
            <p class="mt-0.5 text-sm text-slate-700">{{ selectedNota.supplier || '—' }}</p>
          </div>
          <div>
            <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Total Nota</p>
            <p class="mt-0.5 text-sm font-semibold text-slate-800">
              {{ formatRupiah(selectedNota.total_nota) }}
            </p>
          </div>
        </div>

        <div class="overflow-x-auto rounded-lg border border-slate-200">
          <table class="min-w-full divide-y divide-slate-200 text-sm">
            <thead class="bg-slate-50">
              <tr>
                <th class="px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Barang</th>
                <th class="px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Satuan</th>
                <th class="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Jumlah</th>
                <th class="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Harga Beli</th>
                <th class="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Total Nota</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <tr v-for="(item, index) in selectedNota.items ?? []" :key="index">
                <td class="px-3 py-2.5 font-medium text-slate-800">{{ item.nama_barang }}</td>
                <td class="px-3 py-2.5 text-slate-600">{{ item.satuan }}</td>
                <td class="px-3 py-2.5 text-right tabular-nums text-slate-600">{{ formatNumber(item.jumlah) }}</td>
                <td class="px-3 py-2.5 text-right tabular-nums text-slate-600">{{ formatRupiah(item.harga_beli) }}</td>
                <td class="px-3 py-2.5 text-right tabular-nums text-slate-800">{{ formatRupiah(item.total_nota) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <template #footer>
        <button type="button" class="btn btn-primary" @click="selectedNota = null">Tutup</button>
      </template>
    </AppModal>
  </div>
</template>
