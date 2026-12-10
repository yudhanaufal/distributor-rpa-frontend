<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ArrowLeft, RefreshCw } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import ExportExcelButton from '@/components/common/ExportExcelButton.vue'
import ReportTable, { type ReportColumn } from '@/components/reports/ReportTable.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import { ApiError } from '@/api/errors'
import { getStokMutasi, getStokReport } from '@/api/endpoints/reports'
import type { MutasiJenis, MutasiRow, StokRow } from '@/api/types/reports'
import { excelFileName, type ExcelColumn } from '@/utils/excel'
import { startOfMonthString, todayDateString } from '@/utils/date'
import { formatDate, formatNumber } from '@/utils/format'

const stokDate = ref(todayDateString())
const periodStart = ref(startOfMonthString())
const periodEnd = ref(todayDateString())

const rows = ref<StokRow[]>([])
const loading = ref(false)
const error = ref<string | null>(null)
const filterError = ref<string | null>(null)

const selected = ref<StokRow | null>(null)
const mutasiRows = ref<MutasiRow[]>([])
const stokAwal = ref(0)
const saldoAkhir = ref(0)
const mutasiJenis = ref<MutasiJenis>('ALL')
const mutasiLoading = ref(false)
const mutasiError = ref<string | null>(null)

onMounted(load)

async function load(): Promise<void> {
  filterError.value = null
  selected.value = null
  mutasiRows.value = []

  if (!stokDate.value || !periodStart.value || !periodEnd.value) {
    filterError.value = 'Tanggal stok dan periode mutasi wajib diisi.'
    return
  }
  if (periodStart.value > periodEnd.value) {
    filterError.value = 'Tanggal awal periode tidak boleh melebihi tanggal akhir.'
    return
  }

  loading.value = true
  error.value = null
  try {
    const response = await getStokReport({
      stok_sampai_tanggal: stokDate.value,
      tanggal_awal: periodStart.value,
      tanggal_akhir: periodEnd.value,
    })
    rows.value = response.data ?? []
  } catch (caught) {
    rows.value = []
    error.value = caught instanceof ApiError ? caught.message : 'Gagal memuat laporan stok.'
  } finally {
    loading.value = false
  }
}

async function openMutasi(row: StokRow): Promise<void> {
  selected.value = row
  mutasiJenis.value = 'ALL'
  await loadMutasi()
}

async function loadMutasi(): Promise<void> {
  if (!selected.value) return
  mutasiLoading.value = true
  mutasiError.value = null
  try {
    const response = await getStokMutasi(selected.value.barang_id, {
      stok_sampai_tanggal: stokDate.value,
      jenis_mutasi: mutasiJenis.value,
    })
    mutasiRows.value = response.data ?? []
    stokAwal.value = Number(response.stok_awal ?? 0)
    saldoAkhir.value = Number(response.saldo_akhir ?? 0)
  } catch (caught) {
    mutasiRows.value = []
    mutasiError.value = caught instanceof ApiError ? caught.message : 'Gagal memuat mutasi stok.'
  } finally {
    mutasiLoading.value = false
  }
}

function closeMutasi(): void {
  selected.value = null
  mutasiRows.value = []
  mutasiError.value = null
}

const mutationTypeLabels: Record<MutasiJenis, string> = {
  ALL: 'Semua jenis mutasi',
  BARANG_MASUK: 'Barang Masuk',
  BARANG_KELUAR: 'Barang Keluar',
  RETUR_PELANGGAN: 'Retur Pelanggan',
  RETUR_SUPPLIER: 'Retur Supplier',
}

const stokColumns: ReportColumn[] = [
  { key: 'nama_barang', label: 'Barang', width: '16rem' },
  { key: 'satuan', label: 'Satuan' },
  { key: 'stok_fisik', label: 'Stok Fisik', align: 'right' },
  { key: 'stok_direservasi', label: 'Direservasi', align: 'right' },
  { key: 'stok_tersedia', label: 'Tersedia', align: 'right' },
  { key: 'stok_akhir', label: 'Stok Akhir', align: 'right' },
  { key: 'stok_karton', label: 'Konversi Karton', align: 'right' },
  { key: 'qty_masuk', label: 'Masuk (Periode)', align: 'right' },
  { key: 'qty_keluar', label: 'Keluar (Periode)', align: 'right' },
]

const mutasiColumns: ReportColumn[] = [
  { key: 'tanggal', label: 'Tanggal', width: '10rem' },
  { key: 'jenis', label: 'Jenis' },
  { key: 'nomor_nota', label: 'Nomor Nota', width: '10rem' },
  { key: 'pihak', label: 'Pihak' },
  { key: 'masuk', label: 'Masuk', align: 'right' },
  { key: 'keluar', label: 'Keluar', align: 'right' },
  { key: 'saldo', label: 'Saldo', align: 'right' },
]

const exportColumns = computed<ExcelColumn[]>(() =>
  (selected.value ? mutasiColumns : stokColumns).map((column) => ({
    key: column.key,
    header: column.label,
    width: column.key === 'nama_barang' || column.key === 'pihak' ? 28 : 18,
    format: column.align === 'right' ? '#,##0.00' : undefined,
  })),
)

const exportRows = computed<Record<string, unknown>[]>(() => {
  if (selected.value) {
    return mutasiRows.value.map((row) => ({
      tanggal: formatDate(row.tanggal),
      jenis: row.jenis ?? '',
      nomor_nota: row.nomor_nota ?? '',
      pihak: row.pihak ?? '',
      masuk: Number(row.masuk ?? 0),
      keluar: Number(row.keluar ?? 0),
      saldo: Number(row.saldo ?? 0),
    }))
  }

  return rows.value.map((row) => ({
    nama_barang: row.nama_barang ?? '',
    satuan: row.satuan ?? '',
    stok_fisik: Number(row.stok_fisik ?? 0),
    stok_direservasi: Number(row.stok_direservasi ?? 0),
    stok_tersedia: Number(row.stok_tersedia ?? 0),
    stok_akhir: Number(row.stok_akhir ?? 0),
    stok_karton: Number(row.stok_karton ?? 0),
    qty_masuk: Number(row.qty_masuk ?? 0),
    qty_keluar: Number(row.qty_keluar ?? 0),
  }))
})

function rowValue(row: Record<string, unknown>, key: string): unknown {
  return row[key]
}
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="Laporan Stok"
      description="Posisi stok per tanggal batas dan mutasi periode. Detail mutasi gabungan tanpa rincian batch FIFO."
    >
      <template #actions>
        <ExportExcelButton
          :file-name="excelFileName('laporan-stok', selected ? selected.barcode ?? selected.barang_id : undefined)"
          :sheet-name="selected ? 'Mutasi Stok' : 'Stok'"
          :title="selected ? `Mutasi Stok — ${selected.nama_barang}` : 'Laporan Stok'"
          :subtitle="`Stok s/d ${formatDate(stokDate)} · Mutasi ${formatDate(periodStart)}–${formatDate(periodEnd)}`"
          :columns="exportColumns"
          :rows="exportRows"
          :disabled="loading || mutasiLoading"
        />
      </template>
    </PageHeader>

    <div class="card p-4">
      <div class="grid gap-4 lg:grid-cols-3">
        <div class="rounded-lg border border-brand-200 bg-brand-50/50 p-3">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-brand-700">Stok Sampai Tanggal</p>
          <input v-model="stokDate" type="date" class="input mt-2" aria-label="Stok sampai tanggal" />
        </div>
        <div class="rounded-lg border border-slate-200 p-3">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Periode Mutasi — Awal</p>
          <input v-model="periodStart" type="date" class="input mt-2" aria-label="Tanggal awal periode mutasi" />
        </div>
        <div class="rounded-lg border border-slate-200 p-3">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Periode Mutasi — Akhir</p>
          <div class="mt-2 flex gap-2">
            <input v-model="periodEnd" type="date" class="input" aria-label="Tanggal akhir periode mutasi" />
            <button type="button" class="btn btn-primary shrink-0" :disabled="loading" @click="load">
              <RefreshCw class="h-4 w-4" :class="loading ? 'animate-spin' : ''" />
              Tampilkan
            </button>
          </div>
        </div>
      </div>
      <InlineAlert v-if="filterError" class="mt-3" :message="filterError" />
    </div>

    <div class="card overflow-hidden">
      <InlineAlert v-if="error" class="m-4" :message="error" />

      <div v-if="selected" class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50 px-4 py-3">
        <div>
          <p class="text-sm font-semibold text-slate-800">
            Mutasi: {{ selected.nama_barang }}
          </p>
          <p class="text-xs text-slate-500">
            {{ selected.barcode }} · stok s/d {{ formatDate(stokDate) }} · filter jenis tidak mengubah kolom Saldo
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <select v-model="mutasiJenis" class="input w-48" aria-label="Filter jenis mutasi" @change="loadMutasi">
            <option v-for="(label, value) in mutationTypeLabels" :key="value" :value="value">
              {{ label }}
            </option>
          </select>
          <button type="button" class="btn btn-secondary" @click="closeMutasi">
            <ArrowLeft class="h-4 w-4" />
            Kembali
          </button>
        </div>
      </div>

      <div v-if="selected" class="grid gap-3 border-b border-slate-100 px-4 py-3 sm:grid-cols-2">
        <div class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Stok Awal</p>
          <p class="mt-0.5 text-sm font-semibold tabular-nums text-slate-800">{{ formatNumber(stokAwal) }}</p>
        </div>
        <div class="rounded-lg border border-brand-200 bg-brand-50 px-3 py-2">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-brand-700">Saldo Akhir</p>
          <p class="mt-0.5 text-sm font-semibold tabular-nums text-brand-900">{{ formatNumber(saldoAkhir) }}</p>
        </div>
      </div>

      <InlineAlert v-if="mutasiError" class="m-4" :message="mutasiError" />

      <ReportTable
        v-if="selected"
        :columns="mutasiColumns"
        :rows="mutasiRows"
        :loading="mutasiLoading"
        empty-title="Belum ada mutasi"
        empty-description="Ubah filter jenis mutasi atau tanggal batas stok."
        @retry="loadMutasi"
      >
        <template #cell="{ row, column }">
          <template v-if="column.key === 'tanggal'">{{ formatDate(row.tanggal) }}</template>
          <template v-else-if="column.key === 'nomor_nota'">
            <span class="font-mono text-xs text-slate-700">{{ row.nomor_nota ?? '—' }}</span>
          </template>
          <template v-else-if="column.key === 'masuk' || column.key === 'keluar' || column.key === 'saldo'">
            {{ formatNumber(rowValue(row as unknown as Record<string, unknown>, column.key) as number) }}
          </template>
          <template v-else>{{ rowValue(row as unknown as Record<string, unknown>, column.key) ?? '—' }}</template>
        </template>
      </ReportTable>

      <ReportTable
        v-else
        :columns="stokColumns"
        :rows="rows"
        :loading="loading"
        empty-title="Belum ada data stok"
        @retry="load"
      >
        <template #cell="{ row, column }">
          <template v-if="column.key === 'nama_barang'">
            <button type="button" class="text-left font-medium text-brand-700 hover:underline" @click="openMutasi(row)">
              {{ row.nama_barang }}
            </button>
            <p class="font-mono text-xs text-slate-400">{{ row.barcode }}</p>
          </template>
          <template v-else-if="column.key === 'stok_karton'">
            {{ formatNumber(row.stok_karton) }} karton
          </template>
          <template v-else-if="column.align === 'right'">
            {{ formatNumber(rowValue(row as unknown as Record<string, unknown>, column.key) as number) }}
          </template>
          <template v-else>{{ rowValue(row as unknown as Record<string, unknown>, column.key) ?? '—' }}</template>
        </template>
      </ReportTable>
    </div>
  </div>
</template>
