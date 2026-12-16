<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RefreshCw } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import ExportExcelButton from '@/components/common/ExportExcelButton.vue'
import ReportTable, { type ReportColumn } from '@/components/reports/ReportTable.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import { ApiError } from '@/api/errors'
import { listCashSources } from '@/api/endpoints/master'
import { getMutasiBank } from '@/api/endpoints/reports'
import type { CashSource } from '@/api/types/master'
import type { BankRow } from '@/api/types/reports'
import { excelFileName, type ExcelColumn } from '@/utils/excel'
import { formatDate, formatDateTime, formatRupiah } from '@/utils/format'

const startDate = ref('')
const endDate = ref('')
const cashSourceId = ref('')
const cashSources = ref<CashSource[]>([])

const rows = ref<BankRow[]>([])
const saldoSebelumnya = ref(0)
const totalDebit = ref(0)
const totalKredit = ref(0)
const saldoAkhir = ref(0)

const loading = ref(false)
const error = ref<string | null>(null)
const filterError = ref<string | null>(null)
const hasLoaded = ref(false)

onMounted(async () => {
  try {
    const response = await listCashSources({ page: 1, limit: 100 })
    cashSources.value = response.data
  } catch {
    cashSources.value = []
  }
})

async function load(): Promise<void> {
  filterError.value = null

  if (!startDate.value || !endDate.value) {
    filterError.value = 'Tanggal awal dan tanggal akhir wajib dipilih sebelum menampilkan.'
    return
  }
  if (startDate.value > endDate.value) {
    filterError.value = 'Tanggal awal tidak boleh melebihi tanggal akhir.'
    return
  }

  loading.value = true
  error.value = null
  try {
    const response = await getMutasiBank({
      tanggal_awal: startDate.value,
      tanggal_akhir: endDate.value,
      sumber_uang_id: cashSourceId.value || undefined,
    })
    rows.value = response.data ?? []
    saldoSebelumnya.value = Number(response.saldo_sebelumnya ?? 0)
    totalDebit.value = Number(response.total_debit ?? 0)
    totalKredit.value = Number(response.total_kredit ?? 0)
    saldoAkhir.value = Number(response.saldo_akhir ?? 0)
    hasLoaded.value = true
  } catch (caught) {
    rows.value = []
    error.value = caught instanceof ApiError ? caught.message : 'Gagal memuat mutasi bank.'
  } finally {
    loading.value = false
  }
}

const columns: ReportColumn[] = [
  { key: 'tanggal', label: 'Tanggal', width: '11rem' },
  { key: 'keterangan', label: 'Keterangan' },
  { key: 'sumber_uang', label: 'Sumber Uang' },
  { key: 'debit', label: 'Debit', align: 'right' },
  { key: 'kredit', label: 'Kredit', align: 'right' },
  { key: 'saldo_berjalan', label: 'Saldo Berjalan', align: 'right' },
]

const exportColumns: ExcelColumn[] = [
  { key: 'tanggal', header: 'Tanggal', width: 20 },
  { key: 'keterangan', header: 'Keterangan', width: 32 },
  { key: 'sumber_uang', header: 'Sumber Uang', width: 20 },
  { key: 'debit', header: 'Debit', width: 16, format: '#,##0.00' },
  { key: 'kredit', header: 'Kredit', width: 16, format: '#,##0.00' },
  { key: 'saldo_berjalan', header: 'Saldo Berjalan', width: 18, format: '#,##0.00' },
]

const exportRows = computed(() =>
  rows.value.map((row) => ({
    tanggal: formatDateTime(row.tanggal),
    keterangan: row.keterangan ?? '',
    sumber_uang: row.sumber_uang ?? '',
    debit: Number(row.debit ?? 0),
    kredit: Number(row.kredit ?? 0),
    saldo_berjalan: Number(row.saldo_berjalan ?? 0),
  })),
)

const summaryCards = computed(() => [
  { label: 'Saldo Sebelumnya', value: saldoSebelumnya.value, tone: 'text-slate-800' },
  { label: 'Total Debit', value: totalDebit.value, tone: 'text-rose-700' },
  { label: 'Total Kredit', value: totalKredit.value, tone: 'text-emerald-700' },
  { label: 'Saldo Akhir', value: saldoAkhir.value, tone: 'text-brand-900' },
])

function rowValue(row: Record<string, unknown>, key: string): unknown {
  return row[key]
}
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="Mutasi Bank"
      description="Buku besar kas/bank per sumber uang atau gabungan, urut kronologis, dengan saldo berjalan per baris."
    >
      <template #actions>
        <ExportExcelButton
          :file-name="excelFileName('laporan-mutasi-bank')"
          sheet-name="Mutasi Bank"
          title="Laporan Mutasi Bank"
          :subtitle="`${formatDate(startDate)} s/d ${formatDate(endDate)}`"
          :columns="exportColumns"
          :rows="exportRows"
          :disabled="!hasLoaded || loading"
        />
      </template>
    </PageHeader>

    <div class="card p-4">
      <div class="grid gap-3 lg:grid-cols-12">
        <div class="lg:col-span-2">
          <label for="mb-start" class="label">Tanggal Awal <span class="text-rose-500">*</span></label>
          <input id="mb-start" v-model="startDate" type="date" class="input" />
        </div>
        <div class="lg:col-span-2">
          <label for="mb-end" class="label">Tanggal Akhir <span class="text-rose-500">*</span></label>
          <input id="mb-end" v-model="endDate" type="date" class="input" />
        </div>
        <div class="lg:col-span-4">
          <label for="mb-source" class="label">Sumber Uang</label>
          <select id="mb-source" v-model="cashSourceId" class="input">
            <option value="">Seluruh sumber uang</option>
            <option v-for="source in cashSources" :key="source.id" :value="source.id">
              {{ source.name }}
            </option>
          </select>
        </div>
        <div class="flex items-end lg:col-span-4">
          <button type="button" class="btn btn-primary" :disabled="loading" @click="load">
            <RefreshCw class="h-4 w-4" :class="loading ? 'animate-spin' : ''" />
            Tampilkan
          </button>
        </div>
      </div>
      <InlineAlert v-if="filterError" class="mt-3" :message="filterError" />
    </div>

    <div v-if="hasLoaded" class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <div v-for="card in summaryCards" :key="card.label" class="card px-4 py-3">
        <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{{ card.label }}</p>
        <p class="mt-1 text-lg font-semibold tabular-nums" :class="card.tone">
          {{ formatRupiah(card.value) }}
        </p>
      </div>
    </div>

    <div class="card overflow-hidden">
      <div v-if="!hasLoaded" class="p-4">
        <EmptyState
          title="Pilih rentang tanggal"
          description="Laporan Mutasi Bank hanya dimuat setelah Tanggal Awal dan Tanggal Akhir dipilih."
        />
      </div>

      <template v-else>
        <InlineAlert v-if="error" class="m-4" :message="error" />
        <ReportTable
          v-else
          :columns="columns"
          :rows="rows"
          :loading="loading"
          empty-title="Belum ada mutasi bank"
          empty-description="Ubah rentang tanggal atau sumber uang."
          @retry="load"
        >
          <template #cell="{ row, column }">
            <template v-if="column.key === 'tanggal'">{{ formatDateTime(row.tanggal) }}</template>
            <template v-else-if="column.key === 'debit'">
              {{ Number(row.debit) > 0 ? formatRupiah(row.debit) : '—' }}
            </template>
            <template v-else-if="column.key === 'kredit'">
              {{ Number(row.kredit) > 0 ? formatRupiah(row.kredit) : '—' }}
            </template>
            <template v-else-if="column.key === 'saldo_berjalan'">
              <span class="font-semibold tabular-nums text-slate-800">{{ formatRupiah(row.saldo_berjalan) }}</span>
            </template>
            <template v-else>{{ rowValue(row as unknown as Record<string, unknown>, column.key) ?? '—' }}</template>
          </template>
        </ReportTable>
      </template>
    </div>
  </div>
</template>
