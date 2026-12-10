<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ArrowDownLeft, ArrowUpRight, RefreshCw, Wallet } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import DataTable from '@/components/common/DataTable.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import type { DataTableColumn } from '@/components/common/table'
import { listCashSources } from '@/api/endpoints/master'
import { getCashFlow } from '@/api/endpoints/finance'
import type { CashSource } from '@/api/types/master'
import type {
  CashFlowRow,
  CashFlowSummary,
  CashFlowType,
} from '@/api/types/finance'
import { usePaginatedList } from '@/composables/usePaginatedList'
import { formatDateTime, formatRupiah } from '@/utils/format'

const typeLabels: Record<CashFlowType, string> = {
  PENERIMAAN_PIUTANG: 'Penerimaan Piutang',
  PEMBAYARAN_HUTANG: 'Pembayaran Hutang',
  OPERASIONAL_RPA: 'Operasional (RPA)',
  OPERASIONAL_LAIN: 'Operasional Lain-lain',
  PENDAPATAN_LAIN: 'Pendapatan Lain-lain',
  MUTASI_ANTAR_SUMBER_UANG: 'Mutasi Antar Sumber Uang',
}

const flowTypes = Object.keys(typeLabels) as CashFlowType[]

const route = useRoute()

function queryString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function initialType(): '' | CashFlowType {
  const value = queryString(route.query.jenis_transaksi)
  return flowTypes.includes(value as CashFlowType) ? (value as CashFlowType) : ''
}

const cashSources = ref<CashSource[]>([])
const dateStart = ref(queryString(route.query.tanggal_awal))
const dateEnd = ref(queryString(route.query.tanggal_akhir))
const sourceFilter = ref(queryString(route.query.sumber_uang_id))
const typeFilter = ref<'' | CashFlowType>(initialType())

const summary = ref<CashFlowSummary | null>(null)

onMounted(async () => {
  try {
    const response = await listCashSources({ page: 1, limit: 100 })
    cashSources.value = response.data
  } catch {
    cashSources.value = []
  }
})

const {
  items,
  meta,
  page,
  limit,
  loading,
  error,
  load,
  resetAndLoad,
  changePage,
  changeLimit,
} = usePaginatedList<CashFlowRow>(async (params) => {
  summary.value = null
  const response = await getCashFlow({
    page: params.page,
    limit: params.limit,
    tanggal_awal: dateStart.value || undefined,
    tanggal_akhir: dateEnd.value || undefined,
    sumber_uang_id: sourceFilter.value || undefined,
    jenis_transaksi: typeFilter.value || undefined,
  })
  summary.value = response.summary ?? null
  return response
})

watch([dateStart, dateEnd, sourceFilter, typeFilter], () => resetAndLoad())

type CashFlowTableRow = CashFlowRow & { id: string }

/** Baris Arus Kas tidak memiliki id dari API; id sintetis untuk key tabel. */
const tableRows = computed<CashFlowTableRow[]>(() =>
  items.value.map((row, index) => ({
    ...row,
    id: `${row.nomor_transaksi}-${row.tanggal}-${row.sumber_uang?.id ?? 'x'}-${index}`,
  })),
)

watch(
  () => route.query.jenis_transaksi,
  (value) => {
    const next = queryString(value)
    const valid = flowTypes.includes(next as CashFlowType)
      ? (next as CashFlowType)
      : ''
    // Watcher filter sudah memicu resetAndLoad; hindari request ganda.
    if (typeFilter.value !== valid) typeFilter.value = valid
  },
)

function isIncoming(type: CashFlowType): boolean {
  return type === 'PENERIMAAN_PIUTANG' || type === 'PENDAPATAN_LAIN'
}

function typeTone(type: CashFlowType): string {
  if (isIncoming(type)) return 'bg-emerald-50 text-emerald-700 ring-emerald-200'
  if (type === 'MUTASI_ANTAR_SUMBER_UANG') {
    return 'bg-brand-50 text-brand-700 ring-brand-200'
  }
  return 'bg-rose-50 text-rose-700 ring-rose-200'
}

const summaryCards = [
  {
    key: 'previous',
    label: 'Saldo Sebelumnya',
    icon: Wallet,
    value: () => formatRupiah(summary.value?.saldo_sebelumnya ?? 0),
    tone: 'text-slate-800',
    iconTone: 'bg-slate-100 text-slate-500',
  },
  {
    key: 'in',
    label: 'Total Uang Masuk',
    icon: ArrowDownLeft,
    value: () => formatRupiah(summary.value?.total_uang_masuk ?? 0),
    tone: 'text-emerald-700',
    iconTone: 'bg-emerald-50 text-emerald-600',
  },
  {
    key: 'out',
    label: 'Total Uang Keluar',
    icon: ArrowUpRight,
    value: () => formatRupiah(summary.value?.total_uang_keluar ?? 0),
    tone: 'text-rose-700',
    iconTone: 'bg-rose-50 text-rose-600',
  },
  {
    key: 'end',
    label: 'Saldo Akhir',
    icon: Wallet,
    value: () => formatRupiah(summary.value?.saldo_akhir ?? 0),
    tone: 'text-brand-900',
    iconTone: 'bg-brand-50 text-brand-600',
  },
]

const columns: DataTableColumn[] = [
  { key: 'date', label: 'Tanggal', width: '12rem' },
  { key: 'number', label: 'Nomor Transaksi', width: '11rem' },
  { key: 'notes', label: 'Keterangan' },
  { key: 'type', label: 'Jenis' },
  { key: 'source', label: 'Sumber Uang' },
  { key: 'in', label: 'Uang Masuk', align: 'right' },
  { key: 'out', label: 'Uang Keluar', align: 'right' },
]
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="Arus Kas"
      description="Seluruh pergerakan uang non-canceled dalam satu tabel urut kronologis. Tanpa saldo berjalan per baris."
    >
      <template #actions>
        <button type="button" class="btn btn-secondary" :disabled="loading" @click="load">
          <RefreshCw class="h-4 w-4" :class="loading ? 'animate-spin' : ''" />
          Muat Ulang
        </button>
      </template>
    </PageHeader>

    <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <div v-for="card in summaryCards" :key="card.key" class="card flex items-start gap-3 px-4 py-3.5">
        <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg" :class="card.iconTone">
          <component :is="card.icon" class="h-4 w-4" />
        </div>
        <div class="min-w-0">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            {{ card.label }}
          </p>
          <p class="mt-0.5 truncate text-lg font-semibold tabular-nums" :class="card.tone">
            {{ card.value() }}
          </p>
        </div>
      </div>
    </div>

    <div class="card overflow-hidden">
      <div class="border-b border-slate-100 p-4">
        <div class="grid gap-3 lg:grid-cols-12">
          <div class="lg:col-span-2">
            <input v-model="dateStart" type="date" class="input" aria-label="Tanggal awal" />
          </div>
          <div class="lg:col-span-2">
            <input v-model="dateEnd" type="date" class="input" aria-label="Tanggal akhir" />
          </div>
          <div class="lg:col-span-3">
            <select v-model="sourceFilter" class="input" aria-label="Filter sumber uang">
              <option value="">Semua sumber uang</option>
              <option v-for="source in cashSources" :key="source.id" :value="source.id">
                {{ source.name }}
              </option>
            </select>
          </div>
          <div class="lg:col-span-3">
            <select v-model="typeFilter" class="input" aria-label="Filter jenis transaksi">
              <option value="">Semua jenis transaksi</option>
              <option v-for="type in flowTypes" :key="type" :value="type">
                {{ typeLabels[type] }}
              </option>
            </select>
          </div>
          <div class="lg:col-span-2">
            <button type="button" class="btn btn-secondary w-full" :disabled="loading" @click="load">
              <RefreshCw class="h-4 w-4" :class="loading ? 'animate-spin' : ''" />
              Terapkan
            </button>
          </div>
        </div>
        <p class="mt-2 text-[11px] text-slate-400">
          Ringkasan di atas mengikuti filter aktif. Baris ditampilkan urut tanggal ASC oleh backend.
        </p>
      </div>

      <DataTable
        :columns="columns"
        :items="tableRows"
        :loading="loading"
        :error="error"
        empty-title="Belum ada pergerakan kas"
        empty-description="Ubah rentang tanggal/filter atau catat transaksi keuangan terlebih dahulu."
        @retry="load"
      >
        <template #row="{ item }">
          <td class="px-4 py-3 whitespace-nowrap text-slate-600">
            {{ formatDateTime(item.tanggal) }}
          </td>
          <td class="px-4 py-3">
            <p class="font-mono text-xs font-semibold text-slate-800">
              {{ item.nomor_transaksi }}
            </p>
          </td>
          <td class="max-w-xs px-4 py-3">
            <p class="truncate text-slate-600" :title="item.keterangan">
              {{ item.keterangan || '—' }}
            </p>
          </td>
          <td class="px-4 py-3">
            <span class="badge whitespace-nowrap ring-1 ring-inset" :class="typeTone(item.jenis_transaksi)">
              {{ typeLabels[item.jenis_transaksi] }}
            </span>
          </td>
          <td class="px-4 py-3 text-slate-600">{{ item.sumber_uang?.nama || '—' }}</td>
          <td class="px-4 py-3 text-right tabular-nums">
            <span v-if="Number(item.uang_masuk) > 0" class="font-semibold text-emerald-700">
              + {{ formatRupiah(item.uang_masuk) }}
            </span>
            <span v-else class="text-slate-300">—</span>
          </td>
          <td class="px-4 py-3 text-right tabular-nums">
            <span v-if="Number(item.uang_keluar) > 0" class="font-semibold text-rose-700">
              − {{ formatRupiah(item.uang_keluar) }}
            </span>
            <span v-else class="text-slate-300">—</span>
          </td>
        </template>
      </DataTable>

      <PaginationBar
        :page="page"
        :limit="limit"
        :total="meta.total"
        :total-pages="meta.total_pages"
        :loading="loading"
        @update:page="changePage"
        @update:limit="changeLimit"
      />
    </div>
  </div>
</template>
