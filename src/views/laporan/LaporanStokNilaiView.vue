<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RefreshCw } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import ExportExcelButton from '@/components/common/ExportExcelButton.vue'
import ReportTable, { type ReportColumn } from '@/components/reports/ReportTable.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import { ApiError } from '@/api/errors'
import { getStokNilai } from '@/api/endpoints/reports'
import type { StokNilaiRow } from '@/api/types/reports'
import { excelFileName, type ExcelColumn } from '@/utils/excel'
import { todayDateString } from '@/utils/date'
import { formatDate, formatNumber, formatRupiah } from '@/utils/format'

const sampaiTanggal = ref(todayDateString())
const rows = ref<StokNilaiRow[]>([])
const totalNilai = ref(0)
const loading = ref(false)
const error = ref<string | null>(null)
const filterError = ref<string | null>(null)

onMounted(load)

async function load(): Promise<void> {
  filterError.value = null
  if (!sampaiTanggal.value) {
    filterError.value = 'Tanggal batas valuasi wajib diisi.'
    return
  }

  loading.value = true
  error.value = null
  try {
    const response = await getStokNilai(sampaiTanggal.value)
    rows.value = response.data ?? []
    totalNilai.value = Number(response.summary?.total_nilai_persediaan ?? 0)
  } catch (caught) {
    rows.value = []
    totalNilai.value = 0
    error.value = caught instanceof ApiError ? caught.message : 'Gagal memuat stok nilai.'
  } finally {
    loading.value = false
  }
}

const columns: ReportColumn[] = [
  { key: 'kode_barang', label: 'Kode/Barcode', width: '10rem' },
  { key: 'nama_barang', label: 'Barang', width: '18rem' },
  { key: 'satuan', label: 'Satuan' },
  { key: 'sisa_stok', label: 'Sisa Stok', align: 'right' },
  { key: 'nilai_persediaan', label: 'Nilai Persediaan', align: 'right' },
]

const exportColumns: ExcelColumn[] = [
  { key: 'kode_barang', header: 'Kode/Barcode', width: 18 },
  { key: 'nama_barang', header: 'Barang', width: 30 },
  { key: 'satuan', header: 'Satuan', width: 12 },
  { key: 'sisa_stok', header: 'Sisa Stok', width: 14, format: '#,##0.00' },
  { key: 'nilai_persediaan', header: 'Nilai Persediaan', width: 20, format: '#,##0.00' },
]

const exportRows = computed(() =>
  rows.value.map((row) => ({
    kode_barang: row.kode_barang ?? row.barcode ?? '',
    nama_barang: row.nama_barang ?? '',
    satuan: row.satuan ?? '',
    sisa_stok: Number(row.sisa_stok ?? 0),
    nilai_persediaan: Number(row.nilai_persediaan ?? 0),
  })),
)

function rowValue(row: Record<string, unknown>, key: string): unknown {
  return row[key]
}
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="Stok Nilai"
      description="Valuasi persediaan per barang berdasarkan sisa batch FIFO × HPP. Rincian batch tidak ditampilkan."
    >
      <template #actions>
        <ExportExcelButton
          :file-name="excelFileName('laporan-stok-nilai')"
          sheet-name="Stok Nilai"
          title="Laporan Stok Nilai"
          :subtitle="`Sampai ${formatDate(sampaiTanggal)}`"
          :columns="exportColumns"
          :rows="exportRows"
          :disabled="loading"
        />
      </template>
    </PageHeader>

    <div class="card p-4">
      <div class="flex flex-wrap items-end gap-3">
        <div class="w-full sm:w-56">
          <label for="sn-date" class="label">Sampai Tanggal</label>
          <input id="sn-date" v-model="sampaiTanggal" type="date" class="input" />
        </div>
        <button type="button" class="btn btn-primary" :disabled="loading" @click="load">
          <RefreshCw class="h-4 w-4" :class="loading ? 'animate-spin' : ''" />
          Tampilkan
        </button>
      </div>
      <InlineAlert v-if="filterError" class="mt-3" :message="filterError" />
    </div>

    <div class="card border-brand-200 bg-brand-50/60 px-4 py-3">
      <p class="text-[11px] font-semibold uppercase tracking-wide text-brand-700">Total Nilai Persediaan</p>
      <p class="mt-1 text-xl font-bold tabular-nums text-brand-900">{{ formatRupiah(totalNilai) }}</p>
    </div>

    <div class="card overflow-hidden">
      <InlineAlert v-if="error" class="m-4" :message="error" />
      <ReportTable
        v-else
        :columns="columns"
        :rows="rows"
        :loading="loading"
        empty-title="Belum ada data nilai persediaan"
        @retry="load"
      >
        <template #cell="{ row, column }">
          <template v-if="column.key === 'sisa_stok'">{{ formatNumber(row.sisa_stok) }}</template>
          <template v-else-if="column.key === 'nilai_persediaan'">{{ formatRupiah(row.nilai_persediaan) }}</template>
          <template v-else>{{ rowValue(row as unknown as Record<string, unknown>, column.key) ?? '—' }}</template>
        </template>
      </ReportTable>
    </div>
  </div>
</template>
