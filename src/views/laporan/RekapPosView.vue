<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ArrowLeft, RefreshCw } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import ExportExcelButton from '@/components/common/ExportExcelButton.vue'
import ReportTable, { type ReportColumn } from '@/components/reports/ReportTable.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import { ApiError } from '@/api/errors'
import { getRekapPos, getRekapPosDetail } from '@/api/endpoints/reports'
import type { PosDetailRow, PosRecapRow, RekapPosJenis } from '@/api/types/reports'
import { excelFileName, type ExcelColumn } from '@/utils/excel'
import { startOfMonthString, todayDateString } from '@/utils/date'
import { formatDate, formatNumber, formatRupiah } from '@/utils/format'

const labels: Record<RekapPosJenis, string> = {
  OPERASIONAL_RPA: 'Rekap Operasional (RPA)',
  OPERASIONAL_LAIN: 'Rekap Operasional Lain-lain',
  PENDAPATAN_LAIN: 'Rekap Pendapatan Lain-lain',
}

const route = useRoute()
const jenis = computed<RekapPosJenis>(() => route.meta.financeKind ?? 'OPERASIONAL_RPA')
const title = computed(() => labels[jenis.value])

const startDate = ref(startOfMonthString())
const endDate = ref(todayDateString())
const rows = ref<PosRecapRow[]>([])
const total = ref(0)
const loading = ref(false)
const error = ref<string | null>(null)
const filterError = ref<string | null>(null)

const selected = ref<PosRecapRow | null>(null)
const detailRows = ref<PosDetailRow[]>([])
const detailLoading = ref(false)
const detailError = ref<string | null>(null)

onMounted(load)

watch(jenis, () => {
  selected.value = null
  detailRows.value = []
  void load()
})

async function load(): Promise<void> {
  filterError.value = null
  selected.value = null
  detailRows.value = []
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
    const response = await getRekapPos({
      jenis: jenis.value,
      tanggal_awal: startDate.value,
      tanggal_akhir: endDate.value,
    })
    rows.value = response.data ?? []
    total.value = Number(response.total_keseluruhan ?? 0)
  } catch (caught) {
    rows.value = []
    total.value = 0
    error.value = caught instanceof ApiError ? caught.message : 'Gagal memuat rekap pos.'
  } finally {
    loading.value = false
  }
}

async function openDetail(row: PosRecapRow): Promise<void> {
  selected.value = row
  detailLoading.value = true
  detailError.value = null
  try {
    const response = await getRekapPosDetail(row.pos_id, {
      jenis: jenis.value,
      tanggal_awal: startDate.value,
      tanggal_akhir: endDate.value,
    })
    detailRows.value = response.data ?? []
  } catch (caught) {
    detailRows.value = []
    detailError.value = caught instanceof ApiError ? caught.message : 'Gagal memuat rincian pos.'
  } finally {
    detailLoading.value = false
  }
}

function closeDetail(): void {
  selected.value = null
  detailRows.value = []
  detailError.value = null
}

const summaryColumns: ReportColumn[] = [
  { key: 'nama_pos', label: 'Pos', width: '20rem' },
  { key: 'jumlah_transaksi', label: 'Jumlah Transaksi', align: 'right' },
  { key: 'total_nominal', label: 'Total Nominal', align: 'right' },
]

const detailColumns: ReportColumn[] = [
  { key: 'tanggal', label: 'Tanggal', width: '10rem' },
  { key: 'jam', label: 'Jam', width: '6rem' },
  { key: 'keterangan', label: 'Keterangan' },
  { key: 'nominal', label: 'Nominal', align: 'right' },
]

const exportColumns = computed<ExcelColumn[]>(() =>
  (selected.value ? detailColumns : summaryColumns).map((column) => ({
    key: column.key,
    header: column.label,
    width: column.key === 'nama_pos' || column.key === 'keterangan' ? 28 : 18,
    format:
      column.key === 'jumlah_transaksi'
        ? '#,##0'
        : column.align === 'right'
          ? '#,##0.00'
          : undefined,
  })),
)

const exportRows = computed<Record<string, unknown>[]>(() => {
  if (selected.value) {
    return detailRows.value.map((row) => ({
      tanggal: formatDate(row.tanggal),
      jam: row.jam ?? '',
      keterangan: row.keterangan ?? '',
      nominal: Number(row.nominal ?? 0),
    }))
  }

  return rows.value.map((row) => ({
    nama_pos: row.nama_pos ?? '',
    jumlah_transaksi: Number(row.jumlah_transaksi ?? 0),
    total_nominal: Number(row.total_nominal ?? 0),
  }))
})

function rowValue(row: Record<string, unknown>, key: string): unknown {
  return row[key]
}
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      :title="title"
      description="Rekap transaksi keuangan per pos sesuai kategori dan rentang tanggal. Klik pos untuk melihat rincian."
    >
      <template #actions>
        <ExportExcelButton
          :file-name="excelFileName('rekap-pos', jenis.toLowerCase())"
          :sheet-name="selected ? 'Rincian Pos' : 'Rekap Pos'"
          :title="title"
          :subtitle="`${formatDate(startDate)} s/d ${formatDate(endDate)}`"
          :columns="exportColumns"
          :rows="exportRows"
          :disabled="loading || detailLoading"
        />
      </template>
    </PageHeader>

    <div class="card p-4">
      <div class="flex flex-wrap items-end gap-3">
        <div class="w-44">
          <label for="rp-start" class="label">Tanggal Awal</label>
          <input id="rp-start" v-model="startDate" type="date" class="input" />
        </div>
        <div class="w-44">
          <label for="rp-end" class="label">Tanggal Akhir</label>
          <input id="rp-end" v-model="endDate" type="date" class="input" />
        </div>
        <button type="button" class="btn btn-primary" :disabled="loading" @click="load">
          <RefreshCw class="h-4 w-4" :class="loading ? 'animate-spin' : ''" />
          Tampilkan
        </button>
      </div>
      <InlineAlert v-if="filterError" class="mt-3" :message="filterError" />
    </div>

    <div v-if="!selected" class="card border-brand-200 bg-brand-50/60 px-4 py-3">
      <p class="text-[11px] font-semibold uppercase tracking-wide text-brand-700">Total Keseluruhan</p>
      <p class="mt-1 text-xl font-bold tabular-nums text-brand-900">{{ formatRupiah(total) }}</p>
    </div>

    <div class="card overflow-hidden">
      <InlineAlert v-if="error" class="m-4" :message="error" />

      <div v-if="selected" class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50 px-4 py-3">
        <div>
          <p class="text-sm font-semibold text-slate-800">Rincian: {{ selected.nama_pos }}</p>
          <p class="text-xs text-slate-500">{{ formatNumber(selected.jumlah_transaksi) }} transaksi · {{ formatRupiah(selected.total_nominal) }}</p>
        </div>
        <button type="button" class="btn btn-secondary" @click="closeDetail">
          <ArrowLeft class="h-4 w-4" />
          Kembali
        </button>
      </div>

      <InlineAlert v-if="detailError" class="m-4" :message="detailError" />

      <ReportTable
        v-if="selected"
        :columns="detailColumns"
        :rows="detailRows"
        :loading="detailLoading"
        empty-title="Belum ada transaksi pada pos ini"
        @retry="selected && openDetail(selected)"
      >
        <template #cell="{ row, column }">
          <template v-if="column.key === 'tanggal'">{{ formatDate(row.tanggal) }}</template>
          <template v-else-if="column.key === 'nominal'">{{ formatRupiah(row.nominal) }}</template>
          <template v-else>{{ rowValue(row as unknown as Record<string, unknown>, column.key) ?? '—' }}</template>
        </template>
      </ReportTable>

      <ReportTable
        v-else
        :columns="summaryColumns"
        :rows="rows"
        :loading="loading"
        empty-title="Belum ada rekap pos"
        @retry="load"
      >
        <template #cell="{ row, column }">
          <template v-if="column.key === 'nama_pos'">
            <button type="button" class="text-left font-medium text-brand-700 hover:underline" @click="openDetail(row)">
              {{ row.nama_pos }}
            </button>
          </template>
          <template v-else-if="column.key === 'jumlah_transaksi'">
            {{ formatNumber(row.jumlah_transaksi) }}
          </template>
          <template v-else-if="column.key === 'total_nominal'">
            {{ formatRupiah(row.total_nominal) }}
          </template>
          <template v-else>{{ rowValue(row as unknown as Record<string, unknown>, column.key) ?? '—' }}</template>
        </template>
      </ReportTable>
    </div>
  </div>
</template>
