<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ArrowLeft, RefreshCw } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import ExportExcelButton from '@/components/common/ExportExcelButton.vue'
import ReportTable, { type ReportColumn } from '@/components/reports/ReportTable.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import { ApiError } from '@/api/errors'
import { listSuppliers } from '@/api/endpoints/master'
import { getKartuHutang, getKartuHutangDetail } from '@/api/endpoints/reports'
import type { Supplier } from '@/api/types/master'
import type {
  KartuHutangDetailRow,
  KartuHutangSummary,
  KartuHutangTotal,
} from '@/api/types/reports'
import { excelFileName, type ExcelColumn } from '@/utils/excel'
import { todayDateString } from '@/utils/date'
import { formatDate, formatNumber, formatRupiah } from '@/utils/format'

const sampaiTanggal = ref(todayDateString())
const supplierId = ref('')
const suppliers = ref<Supplier[]>([])
const summaryRows = ref<KartuHutangSummary[]>([])
const summary = ref<KartuHutangTotal | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)
const filterError = ref<string | null>(null)

const selected = ref<KartuHutangSummary | null>(null)
const detailRows = ref<KartuHutangDetailRow[]>([])
const detailLoading = ref(false)
const detailError = ref<string | null>(null)

onMounted(async () => {
  try {
    const response = await listSuppliers({ page: 1, limit: 100 })
    suppliers.value = response.data
  } catch {
    suppliers.value = []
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
    const response = await getKartuHutang(sampaiTanggal.value, supplierId.value || undefined)
    summaryRows.value = response.data ?? []
    summary.value = response.summary ?? null
  } catch (caught) {
    summaryRows.value = []
    summary.value = null
    error.value = caught instanceof ApiError ? caught.message : 'Gagal memuat kartu hutang.'
  } finally {
    loading.value = false
  }
}

async function openDetail(row: KartuHutangSummary): Promise<void> {
  selected.value = row
  detailLoading.value = true
  detailError.value = null
  try {
    const response = await getKartuHutangDetail(row.supplier_id, sampaiTanggal.value)
    detailRows.value = response.data ?? []
  } catch (caught) {
    detailRows.value = []
    detailError.value = caught instanceof ApiError ? caught.message : 'Gagal memuat detail hutang.'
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
  { key: 'nama_supplier', label: 'Supplier', width: '18rem' },
  { key: 'hutang_sebelumnya', label: 'Hutang Sebelumnya', align: 'right' },
  { key: 'pembelian_hutang', label: 'Pembelian', align: 'right' },
  { key: 'pembayaran', label: 'Pembayaran', align: 'right' },
  { key: 'sisa', label: 'Sisa Hutang', align: 'right' },
]

const detailColumns: ReportColumn[] = [
  { key: 'tanggal', label: 'Tanggal', width: '10rem' },
  { key: 'keterangan', label: 'Keterangan', width: '16rem' },
  { key: 'hutang', label: 'Hutang', align: 'right' },
  { key: 'pembayaran', label: 'Pembayaran', align: 'right' },
  { key: 'sisa', label: 'Saldo', align: 'right' },
]

const exportColumns = computed<ExcelColumn[]>(() =>
  (selected.value ? detailColumns : summaryColumns).map((column) => ({
    key: column.key,
    header: column.label,
    width: column.key === 'nama_supplier' || column.key === 'keterangan' ? 28 : 18,
    format: column.align === 'right' ? '#,##0.00' : undefined,
  })),
)

const exportRows = computed<Record<string, unknown>[]>(() => {
  if (selected.value) {
    return detailRows.value.map((row) => ({
      tanggal: formatDate(row.tanggal),
      keterangan: row.keterangan ?? '',
      hutang: Number(row.hutang ?? 0),
      pembayaran: Number(row.pembayaran ?? 0),
      sisa: Number(row.sisa ?? 0),
    }))
  }

  return summaryRows.value.map((row) => ({
    nama_supplier: row.nama_supplier ?? '',
    hutang_sebelumnya: Number(row.hutang_sebelumnya ?? 0),
    pembelian_hutang: Number(row.pembelian_hutang ?? 0),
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
      title="Kartu Hutang"
      description="Ringkasan hutang per supplier sampai tanggal batas. Detail kronologis tidak menampilkan sumber uang."
    >
      <template #actions>
        <ExportExcelButton
          :file-name="excelFileName('kartu-hutang', selected ? selected.nama_supplier : undefined)"
          :sheet-name="selected ? 'Detail Hutang' : 'Kartu Hutang'"
          :title="selected ? `Kartu Hutang — ${selected.nama_supplier}` : 'Kartu Hutang'"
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
          <label for="kh-date" class="label">Sampai Tanggal</label>
          <input id="kh-date" v-model="sampaiTanggal" type="date" class="input" />
        </div>
        <div class="w-full sm:w-64">
          <label for="kh-supplier" class="label">Supplier (opsional)</label>
          <select id="kh-supplier" v-model="supplierId" class="input">
            <option value="">Semua supplier</option>
            <option v-for="supplier in suppliers" :key="supplier.id" :value="supplier.id">
              {{ supplier.name }}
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
        Total Hitungan Hutang
      </p>
      <div class="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Jumlah Supplier</p>
          <p class="mt-0.5 text-base font-semibold tabular-nums text-slate-800">
            {{ formatNumber(summary.jumlah_supplier ?? 0) }}
          </p>
        </div>
        <div class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Hutang Sebelumnya</p>
          <p class="mt-0.5 text-base font-semibold tabular-nums text-slate-800">
            {{ formatRupiah(summary.total_hutang_sebelumnya ?? 0) }}
          </p>
        </div>
        <div class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Pembelian Hutang</p>
          <p class="mt-0.5 text-base font-semibold tabular-nums text-slate-800">
            {{ formatRupiah(summary.total_pembelian_hutang ?? 0) }}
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
          <p class="text-sm font-semibold text-slate-800">Detail: {{ selected.nama_supplier }}</p>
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
        empty-title="Belum ada mutasi hutang"
        @retry="selected && openDetail(selected)"
      >
        <template #cell="{ row, column }">
          <template v-if="column.key === 'tanggal'">{{ formatDate(row.tanggal) }}</template>
          <template v-else-if="column.key === 'hutang' || column.key === 'pembayaran' || column.key === 'sisa'">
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
        empty-title="Belum ada data hutang"
        @retry="loadSummary"
      >
        <template #cell="{ row, column }">
          <template v-if="column.key === 'nama_supplier'">
            <button
              type="button"
              class="text-left font-medium text-brand-700 hover:underline"
              @click="openDetail(row)"
            >
              {{ row.nama_supplier }}
            </button>
          </template>
          <template v-else-if="column.key === 'sisa'">
            <span class="font-semibold tabular-nums" :class="Number(row.sisa) < 0 ? 'text-emerald-700' : 'text-rose-700'">
              {{ formatRupiah(row.sisa) }}
            </span>
          </template>
          <template v-else-if="column.key !== 'sisa'">
            {{ formatRupiah(rowValue(row as unknown as Record<string, unknown>, column.key) as number) }}
          </template>
        </template>
      </ReportTable>
    </div>
  </div>
</template>
