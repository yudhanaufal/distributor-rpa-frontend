<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ArrowLeft, RefreshCw } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import ExportExcelButton from '@/components/common/ExportExcelButton.vue'
import ReportTable, { type ReportColumn } from '@/components/reports/ReportTable.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import { ApiError } from '@/api/errors'
import { listCustomers } from '@/api/endpoints/master'
import { getKartuPiutang, getKartuPiutangDetail } from '@/api/endpoints/reports'
import type { Customer } from '@/api/types/master'
import type {
  KartuPiutangDetailRow,
  KartuPiutangSummary,
  KartuPiutangTotal,
} from '@/api/types/reports'
import { excelFileName, type ExcelColumn } from '@/utils/excel'
import { todayDateString } from '@/utils/date'
import { formatDate, formatNumber, formatRupiah } from '@/utils/format'

const sampaiTanggal = ref(todayDateString())
const pelangganId = ref('')
const customers = ref<Customer[]>([])
const summaryRows = ref<KartuPiutangSummary[]>([])
const summary = ref<KartuPiutangTotal | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)
const filterError = ref<string | null>(null)

const selected = ref<KartuPiutangSummary | null>(null)
const detailRows = ref<KartuPiutangDetailRow[]>([])
const detailLoading = ref(false)
const detailError = ref<string | null>(null)

onMounted(async () => {
  try {
    const response = await listCustomers({ page: 1, limit: 100 })
    customers.value = response.data
  } catch {
    customers.value = []
  }
  await loadSummary()
})

async function loadSummary(): Promise<void> {
  filterError.value = null
  selected.value = null
  detailRows.value = []
  if (!sampaiTanggal.value) {
    filterError.value = 'Tanggal batas wajib diisi.'
    return
  }

  loading.value = true
  error.value = null
  try {
    const response = await getKartuPiutang(sampaiTanggal.value, pelangganId.value || undefined)
    summaryRows.value = response.data ?? []
    summary.value = response.summary ?? null
  } catch (caught) {
    summaryRows.value = []
    summary.value = null
    error.value = caught instanceof ApiError ? caught.message : 'Gagal memuat kartu piutang.'
  } finally {
    loading.value = false
  }
}

async function openDetail(row: KartuPiutangSummary): Promise<void> {
  selected.value = row
  detailLoading.value = true
  detailError.value = null
  try {
    const response = await getKartuPiutangDetail(row.pelanggan_id, sampaiTanggal.value)
    detailRows.value = response.data ?? []
  } catch (caught) {
    detailRows.value = []
    detailError.value = caught instanceof ApiError ? caught.message : 'Gagal memuat detail piutang.'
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
  { key: 'nama_pelanggan', label: 'Pelanggan', width: '18rem' },
  { key: 'piutang_sebelumnya', label: 'Piutang Sebelumnya', align: 'right' },
  { key: 'penjualan_piutang', label: 'Penjualan', align: 'right' },
  { key: 'pembayaran', label: 'Pembayaran', align: 'right' },
  { key: 'sisa', label: 'Sisa Piutang', align: 'right' },
]

const detailColumns: ReportColumn[] = [
  { key: 'tanggal', label: 'Tanggal', width: '10rem' },
  { key: 'keterangan', label: 'Keterangan', width: '16rem' },
  { key: 'piutang', label: 'Piutang', align: 'right' },
  { key: 'pembayaran', label: 'Pembayaran', align: 'right' },
  { key: 'sisa', label: 'Saldo', align: 'right' },
]

const exportColumns = computed<ExcelColumn[]>(() =>
  (selected.value ? detailColumns : summaryColumns).map((column) => ({
    key: column.key,
    header: column.label,
    width: column.key === 'nama_pelanggan' || column.key === 'keterangan' ? 28 : 18,
    format: column.align === 'right' ? '#,##0.00' : undefined,
  })),
)

const exportRows = computed<Record<string, unknown>[]>(() => {
  if (selected.value) {
    return detailRows.value.map((row) => ({
      tanggal: formatDate(row.tanggal),
      keterangan: row.keterangan ?? '',
      piutang: Number(row.piutang ?? 0),
      pembayaran: Number(row.pembayaran ?? 0),
      sisa: Number(row.sisa ?? 0),
    }))
  }

  return summaryRows.value.map((row) => ({
    nama_pelanggan: row.nama_pelanggan ?? '',
    piutang_sebelumnya: Number(row.piutang_sebelumnya ?? 0),
    penjualan_piutang: Number(row.penjualan_piutang ?? 0),
    pembayaran: Number(row.pembayaran ?? 0),
    sisa: Number(row.sisa ?? 0),
  }))
})

function rowValue(row: Record<string, unknown>, key: string): unknown {
  return row[key]
}
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="Kartu Piutang"
      description="Ringkasan piutang per pelanggan sampai tanggal batas. Sisa negatif berarti saldo kredit pelanggan. Detail tanpa sumber uang."
    >
      <template #actions>
        <ExportExcelButton
          :file-name="excelFileName('kartu-piutang', selected ? selected.nama_pelanggan : undefined)"
          :sheet-name="selected ? 'Detail Piutang' : 'Kartu Piutang'"
          :title="selected ? `Kartu Piutang — ${selected.nama_pelanggan}` : 'Kartu Piutang'"
          :subtitle="`Sampai ${formatDate(sampaiTanggal)}`"
          :columns="exportColumns"
          :rows="exportRows"
          :disabled="loading || detailLoading"
        />
      </template>
    </PageHeader>

    <div class="card p-4">
      <div class="flex flex-wrap items-end gap-3">
        <div class="w-full sm:w-56">
          <label for="kp-date" class="label">Sampai Tanggal</label>
          <input id="kp-date" v-model="sampaiTanggal" type="date" class="input" />
        </div>
        <div class="w-full sm:w-64">
          <label for="kp-customer" class="label">Pelanggan (opsional)</label>
          <select id="kp-customer" v-model="pelangganId" class="input">
            <option value="">Semua pelanggan</option>
            <option v-for="customer in customers" :key="customer.id" :value="customer.id">
              {{ customer.name }}
            </option>
          </select>
        </div>
        <button type="button" class="btn btn-primary" :disabled="loading" @click="loadSummary">
          <RefreshCw class="h-4 w-4" :class="loading ? 'animate-spin' : ''" />
          Tampilkan
        </button>
        <p class="text-xs text-slate-400">
          Periode berjalan dihitung sejak awal bulan tanggal batas.
        </p>
      </div>
      <InlineAlert v-if="filterError" class="mt-3" :message="filterError" />
    </div>

    <section v-if="summary" class="card p-4">
      <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
        Total Hitungan Piutang
      </p>
      <div class="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Jumlah Pelanggan</p>
          <p class="mt-0.5 text-base font-semibold tabular-nums text-slate-800">
            {{ formatNumber(summary.jumlah_pelanggan ?? 0) }}
          </p>
        </div>
        <div class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Piutang Sebelumnya</p>
          <p class="mt-0.5 text-base font-semibold tabular-nums text-slate-800">
            {{ formatRupiah(summary.total_piutang_sebelumnya ?? 0) }}
          </p>
        </div>
        <div class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Penjualan Piutang</p>
          <p class="mt-0.5 text-base font-semibold tabular-nums text-slate-800">
            {{ formatRupiah(summary.total_penjualan_piutang ?? 0) }}
          </p>
        </div>
        <div class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Total Pembayaran</p>
          <p class="mt-0.5 text-base font-semibold tabular-nums text-slate-800">
            {{ formatRupiah(summary.total_pembayaran ?? 0) }}
          </p>
        </div>
        <div class="rounded-lg border px-3 py-2.5" :class="Number(summary.total_sisa ?? 0) < 0 ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'">
          <p class="text-[11px] font-semibold uppercase tracking-wide" :class="Number(summary.total_sisa ?? 0) < 0 ? 'text-emerald-700' : 'text-amber-700'">Total Sisa</p>
          <p class="mt-0.5 text-base font-bold tabular-nums" :class="Number(summary.total_sisa ?? 0) < 0 ? 'text-emerald-900' : 'text-amber-900'">
            {{ formatRupiah(summary.total_sisa ?? 0) }}
          </p>
        </div>
      </div>
    </section>

    <div class="card overflow-hidden">
      <InlineAlert v-if="error" class="m-4" :message="error" />

      <div v-if="selected" class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50 px-4 py-3">
        <div>
          <p class="text-sm font-semibold text-slate-800">Detail: {{ selected.nama_pelanggan }}</p>
          <p class="text-xs text-slate-500">Sampai {{ formatDate(sampaiTanggal) }} · tanpa kolom sumber uang</p>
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
        empty-title="Belum ada mutasi piutang"
        @retry="selected && openDetail(selected)"
      >
        <template #cell="{ row, column }">
          <template v-if="column.key === 'tanggal'">{{ formatDate(row.tanggal) }}</template>
          <template v-else-if="column.key === 'piutang' || column.key === 'pembayaran' || column.key === 'sisa'">
            {{ formatRupiah(rowValue(row as unknown as Record<string, unknown>, column.key) as number) }}
          </template>
          <template v-else>{{ rowValue(row as unknown as Record<string, unknown>, column.key) ?? '—' }}</template>
        </template>
      </ReportTable>

      <ReportTable
        v-else
        :columns="summaryColumns"
        :rows="summaryRows"
        :loading="loading"
        empty-title="Belum ada data piutang"
        @retry="loadSummary"
      >
        <template #cell="{ row, column }">
          <template v-if="column.key === 'nama_pelanggan'">
            <button
              type="button"
              class="text-left font-medium text-brand-700 hover:underline"
              @click="openDetail(row)"
            >
              {{ row.nama_pelanggan }}
            </button>
          </template>
          <template v-else-if="column.key === 'sisa'">
            <span class="font-semibold tabular-nums" :class="Number(row.sisa) < 0 ? 'text-emerald-700' : 'text-rose-700'">
              {{ formatRupiah(row.sisa) }}
            </span>
          </template>
          <template v-else>
            {{ formatRupiah(rowValue(row as unknown as Record<string, unknown>, column.key) as number) }}
          </template>
        </template>
      </ReportTable>
    </div>
  </div>
</template>
