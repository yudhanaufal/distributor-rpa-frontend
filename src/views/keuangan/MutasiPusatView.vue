<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowDownLeft,
  ArrowUpRight,
  Eye,
  HandCoins,
  Landmark,
  Plus,
  RefreshCw,
  ShieldAlert,
  Wallet,
} from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import DataTable from '@/components/common/DataTable.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import type { DataTableColumn } from '@/components/common/table'
import MutasiPusatFormModal, {
  type MutasiPusatFormMode,
} from '@/components/keuangan/MutasiPusatFormModal.vue'
import PembalikanMutasiModal from '@/components/keuangan/PembalikanMutasiModal.vue'
import MutasiPusatDetailModal from '@/components/keuangan/MutasiPusatDetailModal.vue'
import {
  getCentralFundSummary,
  listCentralMutations,
  listSubFunds,
} from '@/api/endpoints/centralFund'
import type {
  CentralFundSummaryData,
  CentralMutationData,
  CentralMutationStatus,
  CentralMutationType,
  SubFundData,
} from '@/api/types/centralFund'
import {
  CENTRAL_MUTATION_STATUSES,
  CENTRAL_MUTATION_TYPES,
  mutationFundFlow,
  mutationStatusLabel,
  mutationStatusTone,
  mutationTypeLabel,
  mutationTypeTone,
  subFundJenisLabel,
  subFundJenisTone,
} from '@/utils/centralFund'
import { usePaginatedList } from '@/composables/usePaginatedList'
import { usePermission } from '@/composables/usePermission'
import { formatRupiah } from '@/utils/format'

const route = useRoute()
const router = useRouter()
const { can } = usePermission()

function queryString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

// Arus Kas Pusat tidak menggunakan fitur pinjaman.
const FILTER_TYPES: CentralMutationType[] = CENTRAL_MUTATION_TYPES.filter(
  (type) => type !== 'PINJAM' && type !== 'KEMBALI',
)

function parseType(value: string): '' | CentralMutationType {
  return FILTER_TYPES.includes(value as CentralMutationType)
    ? (value as CentralMutationType)
    : ''
}

function parseStatus(value: string): '' | CentralMutationStatus {
  return CENTRAL_MUTATION_STATUSES.includes(value as CentralMutationStatus)
    ? (value as CentralMutationStatus)
    : ''
}

const typeFilter = ref<'' | CentralMutationType>(
  parseType(queryString(route.query.type)),
)
const sourceFilter = ref(queryString(route.query.source))
const statusFilter = ref<'' | CentralMutationStatus>(
  parseStatus(queryString(route.query.status)),
)
const danaFilter = ref(queryString(route.query.dana_id))
const dateStart = ref(queryString(route.query.tanggal_awal))
const dateEnd = ref(queryString(route.query.tanggal_akhir))

// ---------------------------------------------------------------------------
// Ringkasan Bank Utama
// ---------------------------------------------------------------------------

const summary = ref<CentralFundSummaryData | null>(null)
const loadingSummary = ref(false)
const summaryError = ref<string | null>(null)
const fallbackSubFunds = ref<SubFundData[]>([])

const canReadSummary = computed(() => can('keuangan.bank_utama.read'))
const canCreate = computed(() => can('keuangan.mutasi_pusat.create'))
const canReverse = computed(() => can('keuangan.mutasi_pusat.pembalikan'))
const canReadSubFunds = computed(() => can('keuangan.sub_dana.read'))

const subFundOptions = computed<SubFundData[]>(() => {
  if (summary.value?.sub_dana?.length) return summary.value.sub_dana
  return fallbackSubFunds.value
})

async function loadSummary(): Promise<void> {
  if (!canReadSummary.value) {
    summary.value = null
    if (canReadSubFunds.value) {
      try {
        const response = await listSubFunds({ page: 1, limit: 100 })
        fallbackSubFunds.value = response.data
      } catch {
        fallbackSubFunds.value = []
      }
    }
    return
  }

  loadingSummary.value = true
  summaryError.value = null
  try {
    summary.value = await getCentralFundSummary()
  } catch {
    summary.value = null
    summaryError.value = 'Ringkasan Bank Utama gagal dimuat.'
  } finally {
    loadingSummary.value = false
  }
}

onMounted(loadSummary)

// ---------------------------------------------------------------------------
// Daftar mutasi pusat
// ---------------------------------------------------------------------------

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
} = usePaginatedList<CentralMutationData>((params) =>
  listCentralMutations({
    page: params.page,
    limit: params.limit,
    type: typeFilter.value || undefined,
    source: sourceFilter.value || undefined,
    status: statusFilter.value || undefined,
    dana_id: danaFilter.value || undefined,
    tanggal_awal: dateStart.value || undefined,
    tanggal_akhir: dateEnd.value || undefined,
  }),
)

watch([typeFilter, statusFilter, danaFilter, dateStart, dateEnd], () => resetAndLoad())

let sourceTimer: ReturnType<typeof setTimeout> | undefined
watch(sourceFilter, () => {
  if (sourceTimer) clearTimeout(sourceTimer)
  sourceTimer = setTimeout(() => resetAndLoad(), 350)
})

onBeforeUnmount(() => {
  if (sourceTimer) clearTimeout(sourceTimer)
})

function refreshAll(): void {
  void loadSummary()
  resetAndLoad()
}

// ---------------------------------------------------------------------------
// Aksi
// ---------------------------------------------------------------------------

const formOpen = ref(false)
const formMode = ref<MutasiPusatFormMode>('masuk')

const reverseOpen = ref(false)
const detailOpen = ref(false)
const selectedMutation = ref<CentralMutationData | null>(null)

function openForm(mode: MutasiPusatFormMode): void {
  formMode.value = mode
  formOpen.value = true
}

function openReverse(mutation: CentralMutationData): void {
  selectedMutation.value = mutation
  reverseOpen.value = true
}

function openDetail(mutation: CentralMutationData): void {
  selectedMutation.value = mutation
  detailOpen.value = true
}

function openSubFund(id: string): void {
  if (!canReadSubFunds.value) return
  void router.push({ name: 'keuangan-sub-dana-detail', params: { id } })
}

function handleSaved(): void {
  void loadSummary()
  resetAndLoad()
}

function canBeReversed(mutation: CentralMutationData): boolean {
  return mutation.status === 'AKTIF' && mutation.type !== 'PEMBALIKAN'
}

const columns: DataTableColumn[] = [
  { key: 'date', label: 'Tanggal', width: '8rem' },
  { key: 'number', label: 'Nomor', width: '10rem' },
  { key: 'type', label: 'Tipe', width: '12rem' },
  { key: 'notes', label: 'Keterangan' },
  { key: 'fund', label: 'Alur Dana', width: '14rem' },
  { key: 'amount', label: 'Nominal', align: 'right' },
  { key: 'status', label: 'Status', width: '7rem' },
  { key: 'actions', label: 'Aksi', align: 'right', width: '8.5rem' },
]
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="Arus Kas Pusat"
      description="Saldo Bank Utama, saldo seluruh sub-dana, dan riwayat mutasi pusat (kas masuk, keluar, pemberian, pembalikan, dan kas keluar sub-dana)."
    >
      <template #actions>
        <button
          type="button"
          class="btn btn-secondary"
          :disabled="loading || loadingSummary"
          @click="refreshAll"
        >
          <RefreshCw class="h-4 w-4" :class="loading || loadingSummary ? 'animate-spin' : ''" />
          Muat Ulang
        </button>
        <button
          v-can="'keuangan.mutasi_pusat.create'"
          type="button"
          class="btn btn-primary"
          @click="openForm('masuk')"
        >
          <ArrowDownLeft class="h-4 w-4" />
          Kas Masuk
        </button>
        <button
          v-can="'keuangan.mutasi_pusat.create'"
          type="button"
          class="btn btn-secondary"
          @click="openForm('keluar')"
        >
          <ArrowUpRight class="h-4 w-4" />
          Kas Keluar
        </button>
        <button
          v-can="'keuangan.mutasi_pusat.create'"
          type="button"
          class="btn btn-secondary"
          @click="openForm('pemberian')"
        >
          <Plus class="h-4 w-4" />
          Pemberian
        </button>
      </template>
    </PageHeader>

    <!-- Ringkasan -->
    <div class="space-y-3">
      <InlineAlert v-if="summaryError" :message="summaryError" />
      <InlineAlert
        v-if="!canReadSummary"
        tone="info"
        message="Anda tidak memiliki izin melihat ringkasan Bank Utama (keuangan.bank_utama.read). Daftar mutasi tetap dapat dilihat."
      />

      <div v-if="canReadSummary" class="grid gap-3 sm:grid-cols-3">
        <div class="card flex items-start gap-3 px-4 py-3.5">
          <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
            <Landmark class="h-4 w-4" />
          </div>
          <div class="min-w-0">
            <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Saldo Pusat
            </p>
            <p
              class="mt-0.5 truncate text-lg font-semibold tabular-nums"
              :class="summary?.saldo_pusat_minus ? 'text-rose-700' : 'text-slate-900'"
            >
              {{ summary ? formatRupiah(summary.saldo_pusat) : '—' }}
            </p>
            <p v-if="summary?.saldo_pusat_minus" class="mt-0.5 text-[11px] font-semibold text-rose-600">
              Saldo minus
            </p>
          </div>
        </div>

        <div class="card flex items-start gap-3 px-4 py-3.5">
          <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
            <Wallet class="h-4 w-4" />
          </div>
          <div class="min-w-0">
            <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Total Dana
            </p>
            <p class="mt-0.5 truncate text-lg font-semibold tabular-nums text-slate-900">
              {{ summary ? formatRupiah(summary.total_dana) : '—' }}
            </p>
            <p class="mt-0.5 text-[11px] text-slate-400">
              Saldo Pusat + seluruh saldo sub-dana
            </p>
          </div>
        </div>

        <div class="card flex items-start gap-3 px-4 py-3.5">
          <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
            <HandCoins class="h-4 w-4" />
          </div>
          <div class="min-w-0">
            <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Sub-Dana
            </p>
            <p class="mt-0.5 text-lg font-semibold tabular-nums text-slate-900">
              {{ summary ? summary.sub_dana.length : '—' }}
            </p>
            <p class="mt-0.5 text-[11px] text-slate-400">
              <template v-if="summary">
                {{ summary.sub_dana.filter((fund) => fund.is_active).length }} aktif ·
                {{ summary.sub_dana.filter((fund) => !fund.is_active).length }} nonaktif
              </template>
              <template v-else>Memuat daftar sub-dana…</template>
            </p>
          </div>
        </div>
      </div>

      <div v-if="summary && summary.sub_dana.length" class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <button
          v-for="fund in summary.sub_dana"
          :key="fund.id"
          type="button"
          class="card block w-full px-4 py-3 text-left transition"
          :class="canReadSubFunds ? 'hover:border-brand-300 hover:shadow-md' : 'cursor-default'"
          :disabled="!canReadSubFunds"
          @click="openSubFund(fund.id)"
        >
          <div class="flex items-center justify-between gap-2">
            <p class="truncate text-sm font-semibold text-slate-800">{{ fund.nama }}</p>
            <span
              class="badge shrink-0 ring-1 ring-inset"
              :class="subFundJenisTone(fund.jenis)"
            >
              {{ subFundJenisLabel(fund.jenis) }}
            </span>
          </div>
          <p
            class="mt-1 text-base font-semibold tabular-nums"
            :class="fund.saldo_minus || Number(fund.saldo) < 0 ? 'text-rose-700' : 'text-slate-900'"
          >
            {{ formatRupiah(fund.saldo) }}
          </p>
          <p class="mt-0.5 text-[11px] text-slate-400">
            {{ fund.is_active ? 'Aktif' : 'Nonaktif' }}
            <span v-if="fund.saldo_minus || Number(fund.saldo) < 0" class="font-semibold text-rose-500">
              · Saldo minus
            </span>
          </p>
        </button>
      </div>
      <div v-else-if="summary && !summary.sub_dana.length" class="card px-4 py-3 text-sm text-slate-500">
        Belum ada sub-dana.
        <RouterLink
          v-if="canReadSubFunds"
          :to="{ name: 'keuangan-sub-dana' }"
          class="font-semibold text-brand-700 hover:underline"
        >
          Kelola Sub-Dana →
        </RouterLink>
      </div>
    </div>

    <!-- Tabel mutasi -->
    <div class="card overflow-hidden">
      <div class="border-b border-slate-100 p-4">
        <div class="grid gap-3 lg:grid-cols-12">
          <div class="lg:col-span-2">
            <select v-model="typeFilter" class="input" aria-label="Filter tipe mutasi">
              <option value="">Semua tipe</option>
              <option v-for="type in FILTER_TYPES" :key="type" :value="type">
                {{ mutationTypeLabel(type) }}
              </option>
            </select>
          </div>
          <div class="lg:col-span-2">
            <input
              v-model="sourceFilter"
              type="text"
              class="input"
              placeholder="Filter sumber kas masuk…"
              aria-label="Filter sumber kas masuk"
              maxlength="100"
            />
          </div>
          <div class="lg:col-span-2">
            <select v-model="statusFilter" class="input" aria-label="Filter status mutasi">
              <option value="">Semua status</option>
              <option v-for="status in CENTRAL_MUTATION_STATUSES" :key="status" :value="status">
                {{ mutationStatusLabel(status) }}
              </option>
            </select>
          </div>
          <div class="lg:col-span-3">
            <select v-model="danaFilter" class="input" aria-label="Filter sub-dana">
              <option value="">Semua sub-dana</option>
              <option v-for="fund in subFundOptions" :key="fund.id" :value="fund.id">
                {{ fund.nama }}
              </option>
            </select>
          </div>
          <div class="lg:col-span-1">
            <input v-model="dateStart" type="date" class="input" aria-label="Tanggal awal" />
          </div>
          <div class="lg:col-span-1">
            <input v-model="dateEnd" type="date" class="input" aria-label="Tanggal akhir" />
          </div>
          <div class="lg:col-span-1">
            <button
              type="button"
              class="btn btn-secondary w-full px-3"
              title="Muat ulang daftar"
              :disabled="loading"
              @click="load"
            >
              <RefreshCw class="h-4 w-4" :class="loading ? 'animate-spin' : ''" />
            </button>
          </div>
        </div>
        <p class="mt-2 text-[11px] text-slate-400">
          Filter sumber berlaku untuk mutasi bertipe Kas Masuk dan mencocokkan teks secara
          case-insensitive. Urutan terbaru lebih dulu.
        </p>
      </div>

      <DataTable
        :columns="columns"
        :items="items"
        :loading="loading"
        :error="error"
        empty-title="Belum ada mutasi pusat"
        empty-description="Catat kas masuk, kas keluar, atau pemberian, atau ubah filter."
        @retry="load"
      >
        <template #row="{ item }">
          <td class="px-4 py-3 whitespace-nowrap text-slate-600">
            {{ item.mutation_date }}
          </td>
          <td class="px-4 py-3">
            <p class="font-mono text-xs font-semibold text-slate-800">
              {{ item.transaction_number || '—' }}
            </p>
          </td>
          <td class="px-4 py-3">
            <span
              class="badge whitespace-nowrap ring-1 ring-inset"
              :class="mutationTypeTone(item.type)"
            >
              {{ mutationTypeLabel(item.type) }}
            </span>
            <p v-if="item.source" class="mt-1 text-[11px] text-slate-400">
              Sumber: {{ item.source }}
            </p>
          </td>
          <td class="max-w-xs px-4 py-3">
            <p class="truncate text-slate-700" :title="item.notes">
              {{ item.notes || '—' }}
            </p>
            <p
              v-if="item.reversal_reason"
              class="mt-0.5 truncate text-[11px] text-rose-500"
              :title="item.reversal_reason"
            >
              Alasan: {{ item.reversal_reason }}
            </p>
            <span
              v-if="item.causes_negative"
              class="mt-1 inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-200"
            >
              Saldo minus
            </span>
          </td>
          <td class="px-4 py-3 text-slate-600">
            <p class="text-xs">{{ mutationFundFlow(item) }}</p>
          </td>
          <td class="px-4 py-3 text-right tabular-nums">
            <p class="font-semibold text-slate-800">{{ formatRupiah(item.amount) }}</p>
            <p
              v-if="Number(item.central_delta) !== 0"
              class="mt-0.5 text-[11px] font-medium"
              :class="Number(item.central_delta) > 0 ? 'text-emerald-600' : 'text-rose-600'"
            >
              Pusat {{ Number(item.central_delta) > 0 ? '+' : '' }}{{ formatRupiah(item.central_delta) }}
            </p>
          </td>
          <td class="px-4 py-3">
            <span
              class="badge whitespace-nowrap ring-1 ring-inset"
              :class="mutationStatusTone(item.status)"
            >
              {{ mutationStatusLabel(item.status) }}
            </span>
          </td>
          <td class="px-4 py-3">
            <div class="flex items-center justify-end gap-1.5">
              <button
                type="button"
                class="btn btn-secondary px-2.5 py-1.5"
                title="Detail mutasi"
                @click="openDetail(item)"
              >
                <Eye class="h-3.5 w-3.5" />
                <span class="sr-only">Detail mutasi</span>
              </button>
              <button
                v-if="canReverse && canBeReversed(item)"
                type="button"
                class="btn btn-secondary px-2.5 py-1.5 text-rose-700"
                title="Balik mutasi"
                @click="openReverse(item)"
              >
                <ShieldAlert class="h-3.5 w-3.5" />
                <span class="sr-only">Balik mutasi</span>
              </button>
            </div>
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

    <MutasiPusatFormModal
      :open="formOpen"
      :mode="formMode"
      :saldo-pusat="summary?.saldo_pusat ?? null"
      @close="formOpen = false"
      @saved="handleSaved"
    />

    <PembalikanMutasiModal
      :open="reverseOpen"
      :mutation="selectedMutation"
      @close="reverseOpen = false"
      @saved="handleSaved"
    />

    <MutasiPusatDetailModal
      :open="detailOpen"
      :mutation-id="detailOpen ? selectedMutation?.id ?? null : null"
      @close="detailOpen = false"
    />
  </div>
</template>
