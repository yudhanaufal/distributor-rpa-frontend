<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { RefreshCw } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import ExportExcelButton from '@/components/common/ExportExcelButton.vue'
import ReportTable, { type ReportColumn } from '@/components/reports/ReportTable.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import { ApiError } from '@/api/errors'
import { listSuppliers } from '@/api/endpoints/master'
import { getBarangMasukReport } from '@/api/endpoints/reports'
import type { Supplier } from '@/api/types/master'
import type {
  BarangMasukMode,
  BarangMasukResponse,
  BarangMasukRow,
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

const report = ref<BarangMasukResponse | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)
const filterError = ref<string | null>(null)

const rows = computed<BarangMasukRow[]>(() => report.value?.data ?? [])
const summary = computed(() => report.value?.summary ?? {})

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
  void load()
})

async function load(): Promise<void> {
  filterError.value = null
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
    })
  } catch (caught) {
    report.value = null
    error.value = caught instanceof ApiError ? caught.message : 'Gagal memuat laporan.'
  } finally {
    loading.value = false
  }
}

const columns = computed<ReportColumn[]>(() => {
  const base: ReportColumn[] = [
    { key: 'nama_barang', label: 'Barang', width: '16rem' },
    { key: 'satuan', label: 'Satuan' },
    { key: 'jumlah', label: 'Jumlah', align: 'right' },
    { key: 'harga_beli', label: 'Harga Beli (Bersih)', align: 'right' },
    { key: 'total_nota', label: 'Total Nota', align: 'right' },
  ]

  if (mode.value === 'barang') return base

  return [
    { key: 'tanggal', label: 'Tanggal', width: '8rem' },
    { key: 'nomor_nota', label: 'Nomor Nota', width: '10rem' },
    ...base,
    { key: 'pemasok', label: 'Supplier' },
  ]
})

const exportColumns = computed<ExcelColumn[]>(() =>
  columns.value.map((column) => ({
    key: column.key,
    header: column.label,
    width: column.key === 'nama_barang' ? 28 : column.key === 'pemasok' ? 22 : 18,
    format: ['jumlah', 'harga_beli', 'total_nota'].includes(column.key)
      ? '#,##0'
      : undefined,
  })),
)

const exportRows = computed(() =>
  rows.value.map((row) => ({
    tanggal: formatDate(row.tanggal),
    nomor_nota: row.nomor_nota ?? '',
    nama_barang: row.nama_barang ?? '',
    satuan: row.satuan ?? '',
    jumlah: Number(row.jumlah ?? 0),
    harga_beli: Number(row.harga_beli ?? 0),
    total_nota: Number(row.total_nota ?? 0),
    pemasok: row.pemasok ?? '',
  })),
)

function money(key: string): boolean {
  return key === 'harga_beli' || key === 'total_nota'
}

function rowValue(row: BarangMasukRow, key: string): unknown {
  return (row as Record<string, unknown>)[key]
}
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="Laporan Barang Masuk"
      description="Nota pembelian aktif dengan harga beli bersih setelah diskon 1–4. Nota yang dibatalkan dikecualikan."
    >
      <template #actions>
        <ExportExcelButton
          :file-name="excelFileName('laporan-barang-masuk', mode)"
          sheet-name="Barang Masuk"
          title="Laporan Barang Masuk"
          :subtitle="`${formatDate(startDate)} s/d ${formatDate(endDate)} · Mode ${mode}`"
          :columns="exportColumns"
          :rows="exportRows"
          :disabled="loading"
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
      <ReportTable
        v-else
        :columns="columns"
        :rows="rows"
        :loading="loading"
        :empty-title="mode === 'barang' ? 'Belum ada rekap barang' : 'Belum ada nota barang masuk'"
        empty-description="Ubah rentang tanggal atau filter supplier."
        @retry="load"
      >
        <template #cell="{ row, column }">
          <template v-if="column.key === 'tanggal'">{{ formatDate(row.tanggal) }}</template>
          <template v-else-if="money(column.key)">
            {{ formatRupiah(Number(rowValue(row, column.key) ?? 0)) }}
          </template>
          <template v-else-if="column.key === 'jumlah'">{{ formatNumber(row.jumlah) }}</template>
          <template v-else-if="column.key === 'nomor_nota'">
            <span class="font-mono text-xs font-semibold text-slate-800">{{ row.nomor_nota }}</span>
          </template>
          <template v-else>{{ rowValue(row, column.key) ?? '—' }}</template>
        </template>
      </ReportTable>
    </div>
  </div>
</template>
