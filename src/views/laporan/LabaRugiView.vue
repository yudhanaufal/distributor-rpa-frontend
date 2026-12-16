<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { ArrowLeft, RefreshCw } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import ExportExcelButton from '@/components/common/ExportExcelButton.vue'
import ReportTable, { type ReportColumn } from '@/components/reports/ReportTable.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import { ApiError } from '@/api/errors'
import {
  getLabaRugiNota,
  getLabaRugiPelanggan,
  getLabaRugiPemasar,
  getLabaRugiProduk,
  getLabaRugiProdukTerlaris,
} from '@/api/endpoints/reports'
import type {
  LabaRugiNotaResponse,
  LabaRugiPelangganRow,
  LabaRugiPemasarResponse,
  LabaRugiPemasarRow,
  LabaRugiProdukResponse,
  ProductMarginResponse,
  ProductMarginRow,
} from '@/api/types/reports'
import { excelFileName, type ExcelColumn } from '@/utils/excel'
import { startOfMonthString, todayDateString } from '@/utils/date'
import { formatDate, formatNumber, formatPercent, formatRupiah } from '@/utils/format'

type TabKey = 'nota' | 'produk' | 'pemasar' | 'margin'

const tab = ref<TabKey>('nota')
const startDate = ref(startOfMonthString())
const endDate = ref(todayDateString())

const notaData = ref<LabaRugiNotaResponse | null>(null)
const produkData = ref<LabaRugiProdukResponse | null>(null)
const pemasarData = ref<LabaRugiPemasarResponse | null>(null)
const marginData = ref<ProductMarginResponse | null>(null)

const loading = ref(false)
const error = ref<string | null>(null)
const filterError = ref<string | null>(null)

const selectedPemasar = ref<LabaRugiPemasarRow | null>(null)
const pelangganRows = ref<LabaRugiPelangganRow[]>([])
const pelangganLoading = ref(false)
const pelangganError = ref<string | null>(null)

const tabs: { key: TabKey; label: string }[] = [
  { key: 'nota', label: 'Nota' },
  { key: 'produk', label: 'Rincian Produk' },
  { key: 'pemasar', label: 'Laba Rugi per Pemasar' },
  { key: 'margin', label: 'Produk Terlaris (Laba)' },
]

onMounted(load)

watch(tab, () => {
  selectedPemasar.value = null
  pelangganRows.value = []
  void load()
})

async function load(): Promise<void> {
  filterError.value = null
  selectedPemasar.value = null
  pelangganRows.value = []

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
  const range = { tanggal_awal: startDate.value, tanggal_akhir: endDate.value }

  try {
    if (tab.value === 'nota') notaData.value = await getLabaRugiNota(range)
    else if (tab.value === 'produk') produkData.value = await getLabaRugiProduk(range)
    else if (tab.value === 'pemasar') pemasarData.value = await getLabaRugiPemasar(range)
    else marginData.value = await getLabaRugiProdukTerlaris(range)
  } catch (caught) {
    error.value = caught instanceof ApiError ? caught.message : 'Gagal memuat laba rugi.'
  } finally {
    loading.value = false
  }
}

async function openPemasar(row: LabaRugiPemasarRow): Promise<void> {
  selectedPemasar.value = row
  pelangganLoading.value = true
  pelangganError.value = null
  try {
    const response = await getLabaRugiPelanggan(row.pemasar_id, {
      tanggal_awal: startDate.value,
      tanggal_akhir: endDate.value,
    })
    pelangganRows.value = response.data ?? []
  } catch (caught) {
    pelangganRows.value = []
    pelangganError.value =
      caught instanceof ApiError ? caught.message : 'Gagal memuat pelanggan pemasar.'
  } finally {
    pelangganLoading.value = false
  }
}

function closePemasar(): void {
  selectedPemasar.value = null
  pelangganRows.value = []
  pelangganError.value = null
}

const notaRows = computed(() => notaData.value?.data ?? [])
const produkRows = computed(() => produkData.value?.data ?? [])
const pemasarRows = computed(() => pemasarData.value?.data ?? [])
const marginRows = computed(() => marginData.value?.data ?? [])

const summary = computed(() => {
  if (tab.value === 'nota') {
    return {
      omzet: Number(notaData.value?.summary?.total_omzet ?? 0),
      hpp: Number(notaData.value?.summary?.total_hpp ?? 0),
      laba: Number(notaData.value?.summary?.total_laba_rugi ?? 0),
    }
  }
  if (tab.value === 'produk') {
    return {
      omzet: Number(produkData.value?.summary?.total_omzet ?? 0),
      hpp: Number(produkData.value?.summary?.total_hpp ?? 0),
      laba: Number(produkData.value?.summary?.total_laba_rugi ?? 0),
    }
  }
  if (tab.value === 'pemasar') {
    const omzet = pemasarRows.value.reduce((sum, row) => sum + Number(row.omzet ?? 0), 0)
    const hpp = pemasarRows.value.reduce((sum, row) => sum + Number(row.hpp ?? 0), 0)
    return {
      omzet,
      hpp,
      laba: pemasarRows.value.reduce((sum, row) => sum + Number(row.laba_rugi ?? 0), 0),
    }
  }
  return {
    omzet: 0,
    hpp: 0,
    laba: marginRows.value.reduce((sum, row) => sum + Number(row.laba_rugi ?? 0), 0),
  }
})

const notaColumns: ReportColumn[] = [
  { key: 'tanggal', label: 'Tanggal', width: '8rem' },
  { key: 'nomor_invoice', label: 'Invoice', width: '10rem' },
  { key: 'pelanggan', label: 'Pelanggan' },
  { key: 'pemasar', label: 'Pemasar' },
  { key: 'nominal_nota', label: 'Nominal Nota', align: 'right' },
  { key: 'hpp', label: 'HPP', align: 'right' },
  { key: 'laba_rugi', label: 'Laba/Rugi', align: 'right' },
]

const produkColumns: ReportColumn[] = [
  { key: 'tanggal', label: 'Tanggal', width: '8rem' },
  { key: 'nama_barang', label: 'Barang' },
  { key: 'pelanggan', label: 'Pelanggan' },
  { key: 'pemasar', label: 'Pemasar' },
  { key: 'jumlah', label: 'Qty', align: 'right' },
  { key: 'harga_jual', label: 'Harga Jual', align: 'right' },
  { key: 'nilai', label: 'Nilai', align: 'right' },
  { key: 'hpp', label: 'HPP', align: 'right' },
  { key: 'laba_rugi', label: 'Laba/Rugi', align: 'right' },
]

const pemasarColumns: ReportColumn[] = [
  { key: 'nama_pemasar', label: 'Pemasar', width: '18rem' },
  { key: 'omzet', label: 'Omzet', align: 'right' },
  { key: 'hpp', label: 'HPP', align: 'right' },
  { key: 'laba_rugi', label: 'Laba/Rugi', align: 'right' },
  { key: 'persentase', label: 'Margin', align: 'right' },
]

const pelangganColumns: ReportColumn[] = [
  { key: 'nomor', label: 'No', align: 'center', width: '4rem' },
  { key: 'nama_pelanggan', label: 'Pelanggan' },
  { key: 'total_pengambilan', label: 'Pengambilan', align: 'right' },
  { key: 'omzet', label: 'Omzet', align: 'right' },
  { key: 'laba_rugi', label: 'Laba/Rugi', align: 'right' },
  { key: 'persentase', label: 'Margin', align: 'right' },
]

const marginColumns: ReportColumn[] = [
  { key: 'nama_barang', label: 'Barang', width: '20rem' },
  { key: 'harga_jual', label: 'Rata-rata Harga Jual', align: 'right' },
  { key: 'harga_beli', label: 'Rata-rata HPP', align: 'right' },
  { key: 'laba_rugi', label: 'Total Laba', align: 'right' },
  { key: 'persentase_laba', label: 'Margin', align: 'right' },
]

const exportColumns = computed<ExcelColumn[]>(() => {
  if (tab.value === 'nota') {
    return [
      { key: 'tanggal', header: 'Tanggal', width: 14 },
      { key: 'nomor_invoice', header: 'Invoice', width: 18 },
      { key: 'pelanggan', header: 'Pelanggan', width: 24 },
      { key: 'pemasar', header: 'Pemasar', width: 20 },
      { key: 'nominal_nota', header: 'Nominal Nota', width: 16, format: '#,##0.00' },
      { key: 'hpp', header: 'HPP', width: 16, format: '#,##0.00' },
      { key: 'laba_rugi', header: 'Laba/Rugi', width: 16, format: '#,##0.00' },
    ]
  }
  if (tab.value === 'produk') {
    return [
      { key: 'tanggal', header: 'Tanggal', width: 14 },
      { key: 'nama_barang', header: 'Barang', width: 26 },
      { key: 'pelanggan', header: 'Pelanggan', width: 24 },
      { key: 'pemasar', header: 'Pemasar', width: 20 },
      { key: 'jumlah', header: 'Qty', width: 12, format: '#,##0.00' },
      { key: 'harga_jual', header: 'Harga Jual', width: 14, format: '#,##0.00' },
      { key: 'nilai', header: 'Nilai', width: 16, format: '#,##0.00' },
      { key: 'hpp', header: 'HPP', width: 16, format: '#,##0.00' },
      { key: 'laba_rugi', header: 'Laba/Rugi', width: 16, format: '#,##0.00' },
    ]
  }
  if (tab.value === 'pemasar') {
    if (selectedPemasar.value) {
      return [
        { key: 'nomor', header: 'No', width: 8 },
        { key: 'nama_pelanggan', header: 'Pelanggan', width: 26 },
        { key: 'total_pengambilan', header: 'Pengambilan', width: 14, format: '#,##0' },
        { key: 'omzet', header: 'Omzet', width: 16, format: '#,##0.00' },
        { key: 'laba_rugi', header: 'Laba/Rugi', width: 16, format: '#,##0.00' },
        { key: 'persentase', header: 'Margin (%)', width: 12, format: '#,##0.00' },
      ]
    }
    return [
      { key: 'nama_pemasar', header: 'Pemasar', width: 26 },
      { key: 'omzet', header: 'Omzet', width: 16, format: '#,##0.00' },
      { key: 'hpp', header: 'HPP', width: 16, format: '#,##0.00' },
      { key: 'laba_rugi', header: 'Laba/Rugi', width: 16, format: '#,##0.00' },
      { key: 'persentase', header: 'Margin (%)', width: 12, format: '#,##0.00' },
    ]
  }
  return [
    { key: 'nama_barang', header: 'Barang', width: 28 },
    { key: 'harga_jual', header: 'Rata-rata Harga Jual', width: 20, format: '#,##0.00' },
    { key: 'harga_beli', header: 'Rata-rata HPP', width: 20, format: '#,##0.00' },
    { key: 'laba_rugi', header: 'Total Laba', width: 18, format: '#,##0.00' },
    { key: 'persentase_laba', header: 'Margin (%)', width: 14, format: '#,##0.00' },
  ]
})

const exportRows = computed<Record<string, unknown>[]>(() => {
  if (tab.value === 'nota') {
    return notaRows.value.map((row) => ({
      tanggal: formatDate(row.tanggal),
      nomor_invoice: row.nomor_invoice ?? '',
      pelanggan: row.pelanggan ?? '',
      pemasar: row.pemasar ?? '',
      nominal_nota: Number(row.nominal_nota ?? 0),
      hpp: Number(row.hpp ?? 0),
      laba_rugi: Number(row.laba_rugi ?? 0),
    }))
  }
  if (tab.value === 'produk') {
    return produkRows.value.map((row) => ({
      tanggal: formatDate(row.tanggal),
      nama_barang: row.nama_barang ?? '',
      pelanggan: row.pelanggan ?? '',
      pemasar: row.pemasar ?? '',
      jumlah: Number(row.jumlah ?? 0),
      harga_jual: Number(row.harga_jual ?? 0),
      nilai: Number(row.nilai ?? 0),
      hpp: Number(row.hpp ?? 0),
      laba_rugi: Number(row.laba_rugi ?? 0),
    }))
  }
  if (tab.value === 'pemasar') {
    if (selectedPemasar.value) {
      return pelangganRows.value.map((row) => ({
        nomor: Number(row.nomor ?? 0),
        nama_pelanggan: row.nama_pelanggan ?? '',
        total_pengambilan: Number(row.total_pengambilan ?? 0),
        omzet: Number(row.omzet ?? 0),
        laba_rugi: Number(row.laba_rugi ?? 0),
        persentase: Number(row.persentase ?? 0),
      }))
    }
    return pemasarRows.value.map((row) => ({
      nama_pemasar: row.nama_pemasar ?? '',
      omzet: Number(row.omzet ?? 0),
      hpp: Number(row.hpp ?? 0),
      laba_rugi: Number(row.laba_rugi ?? 0),
      persentase: Number(row.persentase ?? 0),
    }))
  }
  return marginRows.value.map((row) => ({
    nama_barang: row.nama_barang ?? '',
    harga_jual: Number(row.harga_jual ?? 0),
    harga_beli: Number(row.harga_beli ?? 0),
    laba_rugi: Number(row.laba_rugi ?? 0),
    persentase_laba: Number(row.persentase_laba ?? 0),
  }))
})

const summaryCards = computed(() => {
  if (tab.value === 'margin') {
    return [
      { label: 'Jumlah Produk', value: formatNumber(marginRows.value.length), tone: 'text-slate-800' },
      { label: 'Total Laba', value: formatRupiah(summary.value.laba), tone: 'text-emerald-700' },
    ]
  }
  return [
    { label: 'Total Omzet', value: formatRupiah(summary.value.omzet), tone: 'text-brand-900' },
    { label: 'Total HPP', value: formatRupiah(summary.value.hpp), tone: 'text-slate-800' },
    { label: 'Laba/Rugi', value: formatRupiah(summary.value.laba), tone: summary.value.laba < 0 ? 'text-rose-700' : 'text-emerald-700' },
  ]
})

function moneyRow(row: Record<string, unknown>, key: string): number {
  return Number(row[key] ?? 0)
}

function marginOf(row: ProductMarginRow): number {
  return Number(row.persentase_laba ?? 0)
}
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="Laba Rugi"
      description="Laba rugi per nota, rincian produk, per pemasar, dan analisis laba per produk berdasarkan HPP FIFO aktual."
    >
      <template #actions>
        <ExportExcelButton
          :file-name="excelFileName('laporan-laba-rugi', selectedPemasar ? `pemasar-${selectedPemasar.nama_pemasar}` : tab)"
          :sheet-name="selectedPemasar ? 'Pelanggan Pemasar' : tab === 'margin' ? 'Laba Produk' : tab"
          :title="selectedPemasar ? `Laba Rugi Pelanggan — ${selectedPemasar.nama_pemasar}` : 'Laporan Laba Rugi'"
          :subtitle="`${formatDate(startDate)} s/d ${formatDate(endDate)}`"
          :columns="exportColumns"
          :rows="exportRows"
          :disabled="loading || pelangganLoading"
        />
      </template>
    </PageHeader>

    <div class="card p-4">
      <div class="flex flex-wrap items-end gap-3">
        <div class="w-44">
          <label for="lr-start" class="label">Tanggal Awal</label>
          <input id="lr-start" v-model="startDate" type="date" class="input" />
        </div>
        <div class="w-44">
          <label for="lr-end" class="label">Tanggal Akhir</label>
          <input id="lr-end" v-model="endDate" type="date" class="input" />
        </div>
        <button type="button" class="btn btn-primary" :disabled="loading" @click="load">
          <RefreshCw class="h-4 w-4" :class="loading ? 'animate-spin' : ''" />
          Tampilkan
        </button>
      </div>
      <InlineAlert v-if="filterError" class="mt-3" :message="filterError" />
    </div>

    <div class="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1">
      <button
        v-for="item in tabs"
        :key="item.key"
        type="button"
        class="rounded-lg px-3.5 py-2 text-sm font-medium transition"
        :class="tab === item.key ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-50'"
        @click="tab = item.key"
      >
        {{ item.label }}
      </button>
    </div>

    <div class="grid gap-3" :class="tab === 'margin' ? 'sm:grid-cols-2' : 'sm:grid-cols-3'">
      <div v-for="card in summaryCards" :key="card.label" class="card px-4 py-3">
        <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{{ card.label }}</p>
        <p class="mt-1 text-lg font-semibold tabular-nums" :class="card.tone">{{ card.value }}</p>
      </div>
    </div>

    <div class="card overflow-hidden">
      <InlineAlert v-if="error" class="m-4" :message="error" />

      <ReportTable
        v-else-if="tab === 'nota'"
        :columns="notaColumns"
        :rows="notaRows"
        :loading="loading"
        empty-title="Belum ada nota final pada periode ini"
        @retry="load"
      >
        <template #cell="{ row, column }">
          <template v-if="column.key === 'tanggal'">{{ formatDate(row.tanggal) }}</template>
          <template v-else-if="column.key === 'nomor_invoice'">
            <span class="font-mono text-xs text-slate-700">{{ row.nomor_invoice }}</span>
          </template>
          <template v-else-if="column.key === 'nominal_nota' || column.key === 'hpp' || column.key === 'laba_rugi'">
            <span :class="column.key === 'laba_rugi' && Number(row.laba_rugi) < 0 ? 'text-rose-700' : ''">
              {{ formatRupiah(moneyRow(row as unknown as Record<string, unknown>, column.key)) }}
            </span>
          </template>
          <template v-else>{{ (row as unknown as Record<string, unknown>)[column.key] ?? '—' }}</template>
        </template>
      </ReportTable>

      <ReportTable
        v-else-if="tab === 'produk'"
        :columns="produkColumns"
        :rows="produkRows"
        :loading="loading"
        empty-title="Belum ada rincian produk"
        @retry="load"
      >
        <template #cell="{ row, column }">
          <template v-if="column.key === 'tanggal'">{{ formatDate(row.tanggal) }}</template>
          <template v-else-if="column.key === 'jumlah'">{{ formatNumber(row.jumlah) }}</template>
          <template v-else-if="['harga_jual', 'nilai', 'hpp', 'laba_rugi'].includes(column.key)">
            {{ formatRupiah(moneyRow(row as unknown as Record<string, unknown>, column.key)) }}
          </template>
          <template v-else>{{ (row as unknown as Record<string, unknown>)[column.key] ?? '—' }}</template>
        </template>
      </ReportTable>

      <template v-else-if="tab === 'pemasar'">
        <div v-if="selectedPemasar" class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50 px-4 py-3">
          <div>
            <p class="text-sm font-semibold text-slate-800">Pelanggan: {{ selectedPemasar.nama_pemasar }}</p>
            <p class="text-xs text-slate-500">Drill-down pelanggan di bawah pemasar ini.</p>
          </div>
          <button type="button" class="btn btn-secondary" @click="closePemasar">
            <ArrowLeft class="h-4 w-4" />
            Kembali ke Pemasar
          </button>
        </div>

        <InlineAlert v-if="pelangganError" class="m-4" :message="pelangganError" />
        <ReportTable
          v-if="selectedPemasar"
          :columns="pelangganColumns"
          :rows="pelangganRows"
          :loading="pelangganLoading"
          empty-title="Belum ada pelanggan pada pemasar ini"
          @retry="selectedPemasar && openPemasar(selectedPemasar)"
        >
          <template #cell="{ row, column }">
            <template v-if="column.key === 'nomor'">{{ row.nomor }}</template>
            <template v-else-if="column.key === 'total_pengambilan'">{{ formatNumber(row.total_pengambilan) }}</template>
            <template v-else-if="column.key === 'omzet' || column.key === 'laba_rugi'">
              {{ formatRupiah(moneyRow(row as unknown as Record<string, unknown>, column.key)) }}
            </template>
            <template v-else-if="column.key === 'persentase'">{{ formatPercent(row.persentase) }}</template>
            <template v-else>{{ (row as unknown as Record<string, unknown>)[column.key] ?? '—' }}</template>
          </template>
        </ReportTable>

        <ReportTable
          v-else
          :columns="pemasarColumns"
          :rows="pemasarRows"
          :loading="loading"
          empty-title="Belum ada data pemasar"
          @retry="load"
        >
          <template #cell="{ row, column }">
            <template v-if="column.key === 'nama_pemasar'">
              <button type="button" class="text-left font-medium text-brand-700 hover:underline" @click="openPemasar(row)">
                {{ row.nama_pemasar }}
              </button>
            </template>
            <template v-else-if="column.key === 'omzet' || column.key === 'hpp' || column.key === 'laba_rugi'">
              {{ formatRupiah(moneyRow(row as unknown as Record<string, unknown>, column.key)) }}
            </template>
            <template v-else-if="column.key === 'persentase'">{{ formatPercent(row.persentase) }}</template>
            <template v-else>{{ (row as unknown as Record<string, unknown>)[column.key] ?? '—' }}</template>
          </template>
        </ReportTable>
      </template>

      <ReportTable
        v-else
        :columns="marginColumns"
        :rows="marginRows"
        :loading="loading"
        empty-title="Belum ada analisis laba produk"
        @retry="load"
      >
        <template #cell="{ row, column }">
          <template v-if="column.key === 'harga_jual' || column.key === 'harga_beli' || column.key === 'laba_rugi'">
            {{ formatRupiah(moneyRow(row as unknown as Record<string, unknown>, column.key)) }}
          </template>
          <template v-else-if="column.key === 'persentase_laba'">{{ formatPercent(marginOf(row)) }}</template>
          <template v-else>{{ (row as unknown as Record<string, unknown>)[column.key] ?? '—' }}</template>
        </template>
      </ReportTable>
    </div>
  </div>
</template>
