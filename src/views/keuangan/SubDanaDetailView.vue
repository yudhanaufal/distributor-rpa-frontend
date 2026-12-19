<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Landmark,
  Loader2,
  Pencil,
  RefreshCw,
  Wallet,
} from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import DataTable from '@/components/common/DataTable.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import StatusBadge from '@/components/common/StatusBadge.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import type { DataTableColumn } from '@/components/common/table'
import SubFundFormModal from '@/components/keuangan/SubFundFormModal.vue'
import SubFundKeluarModal from '@/components/keuangan/SubFundKeluarModal.vue'
import { getSubFund, listSubFundMutations } from '@/api/endpoints/centralFund'
import { ApiError } from '@/api/errors'
import type {
  SubFundDetailData,
  SubFundMutationData,
  SubFundMutationType,
} from '@/api/types/centralFund'
import {
  SUB_FUND_MUTATION_TYPES,
  mutationCategoryLabel,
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
const { can } = usePermission()
const subFundId = String(route.params.id)

const subFund = ref<SubFundDetailData | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)
const editOpen = ref(false)
const keluarOpen = ref(false)
const canReadInventory = computed(() => can('keuangan.inventaris.read'))

async function loadSubFund(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    subFund.value = await getSubFund(subFundId)
  } catch (caught) {
    error.value =
      caught instanceof ApiError ? caught.message : 'Gagal memuat detail sub-dana.'
  } finally {
    loading.value = false
  }
}

void loadSubFund()

function handleSaved(): void {
  editOpen.value = false
  void loadSubFund()
}

function handleKeluarSaved(): void {
  keluarOpen.value = false
  void loadSubFund()
  resetAndLoad()
}

const typeFilter = ref<'' | SubFundMutationType>('')
const dateStart = ref('')
const dateEnd = ref('')

const {
  items,
  meta,
  page,
  limit,
  loading: loadingMutations,
  error: mutationError,
  load: loadMutations,
  resetAndLoad,
  changePage,
  changeLimit,
} = usePaginatedList<SubFundMutationData>((params) =>
  listSubFundMutations(subFundId, {
    page: params.page,
    limit: params.limit,
    type: typeFilter.value || undefined,
    tanggal_awal: dateStart.value || undefined,
    tanggal_akhir: dateEnd.value || undefined,
  }),
)

watch([typeFilter, dateStart, dateEnd], () => resetAndLoad())

function mutationDirection(mutation: SubFundMutationData): 'MASUK' | 'KELUAR' {
  if (mutation.arah === 'MASUK' || mutation.arah === 'KELUAR') return mutation.arah
  if (mutation.to_fund?.id === subFundId) return 'MASUK'
  if (mutation.from_fund?.id === subFundId) return 'KELUAR'
  return 'KELUAR'
}

function isInstallmentEntry(mutation: SubFundMutationData): boolean {
  return (
    mutation.kategori === 'ANGSURAN_INVENTARIS' ||
    mutation.type === 'ANGSURAN' ||
    mutation.type === 'PEMBALIKAN_ANGSURAN'
  )
}

function installmentItemName(mutation: SubFundMutationData): string {
  return mutation.nama_barang || mutation.reference_number || 'Barang inventaris'
}

function counterpartName(mutation: SubFundMutationData): string {
  if (mutation.type === 'KELUAR_SUB_DANA') return 'Kas keluar langsung'
  if (isInstallmentEntry(mutation)) return installmentItemName(mutation)
  if (mutation.from_fund?.id === subFundId) {
    return mutation.to_fund?.nama || 'Bank Utama'
  }
  if (mutation.to_fund?.id === subFundId) {
    return mutation.from_fund?.nama || 'Bank Utama'
  }
  if (mutation.from_fund?.nama && mutation.to_fund?.nama) {
    return `${mutation.from_fund.nama} ↔ ${mutation.to_fund.nama}`
  }
  return mutation.from_fund?.nama || mutation.to_fund?.nama || 'Bank Utama'
}

const summaryCards = computed(() => [
  {
    key: 'saldo',
    label: 'Saldo Saat Ini',
    value: formatRupiah(subFund.value?.saldo ?? 0),
    tone:
      subFund.value?.saldo_minus || Number(subFund.value?.saldo ?? 0) < 0
        ? 'text-rose-700'
        : 'text-brand-900',
    icon: Wallet,
    iconTone: 'bg-brand-50 text-brand-600',
  },
  {
    key: 'pemberian',
    label: 'Total Pemberian dari Pusat',
    value: formatRupiah(subFund.value?.total_pemberian_dari_pusat ?? 0),
    tone: 'text-slate-900',
    icon: Landmark,
    iconTone: 'bg-slate-100 text-slate-500',
  },
  {
    key: 'pinjam_masuk',
    label: 'Total Pinjam Masuk',
    value: formatRupiah(subFund.value?.total_pinjam_masuk ?? 0),
    tone: 'text-emerald-700',
    icon: ArrowLeft,
    iconTone: 'bg-emerald-50 text-emerald-600',
  },
  {
    key: 'pinjam_keluar',
    label: 'Total Pinjam Keluar',
    value: formatRupiah(subFund.value?.total_pinjam_keluar ?? 0),
    tone: 'text-amber-700',
    icon: ArrowRight,
    iconTone: 'bg-amber-50 text-amber-600',
  },
  {
    key: 'pinjaman_aktif',
    label: 'Pinjaman Aktif',
    value: String(subFund.value?.pinjaman_aktif ?? 0),
    tone: 'text-slate-900',
    icon: RefreshCw,
    iconTone: 'bg-sky-50 text-sky-600',
  },
])

const columns: DataTableColumn[] = [
  { key: 'date', label: 'Tanggal', width: '8rem' },
  { key: 'number', label: 'Nomor', width: '10rem' },
  { key: 'type', label: 'Tipe', width: '11rem' },
  { key: 'arah', label: 'Arah', width: '6.5rem' },
  { key: 'notes', label: 'Keterangan' },
  { key: 'counterpart', label: 'Dana Lawan', width: '12rem' },
  { key: 'amount', label: 'Nominal', align: 'right' },
  { key: 'status', label: 'Status', width: '7rem' },
]
</script>

<template>
  <div class="space-y-5">
    <div>
      <RouterLink
        :to="{ name: 'keuangan-sub-dana' }"
        class="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-700"
      >
        <ArrowLeft class="h-3.5 w-3.5" />
        Kembali ke Sub-Dana
      </RouterLink>
    </div>

    <PageHeader
      :title="subFund?.nama ?? 'Detail Sub-Dana'"
      :description="
        subFund
          ? `Jenis ${subFundJenisLabel(subFund.jenis)} · Dibuat oleh ${subFund.created_by_name || '—'}.`
          : 'Detail saldo, ringkasan, dan riwayat mutasi sub-dana.'
      "
    >
      <template #actions>
        <RouterLink
          v-if="can('keuangan.mutasi_pusat.read')"
          :to="{ name: 'keuangan-arus-kas-pusat', query: { dana_id: subFundId } }"
          class="btn btn-secondary"
        >
          Lihat di Arus Kas Pusat
          <ArrowRight class="h-4 w-4" />
        </RouterLink>
        <button
          v-if="subFund"
          v-can="'keuangan.sub_dana.keluar'"
          type="button"
          class="btn btn-secondary"
          :disabled="!subFund.is_active"
          :title="
            subFund.is_active
              ? 'Catat kas keluar langsung dari sub-dana'
              : 'Sub-dana nonaktif tidak dapat digunakan untuk kas keluar'
          "
          @click="keluarOpen = true"
        >
          <ArrowUpRight class="h-4 w-4" />
          Kas Keluar
        </button>
        <button
          v-if="subFund"
          v-can="'keuangan.sub_dana.write'"
          type="button"
          class="btn btn-primary"
          @click="editOpen = true"
        >
          <Pencil class="h-4 w-4" />
          Ubah Sub-Dana
        </button>
      </template>
    </PageHeader>

    <div v-if="loading && !subFund" class="card flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
      <Loader2 class="h-4 w-4 animate-spin" />
      Memuat detail sub-dana…
    </div>

    <div v-else-if="error && !subFund" class="card p-6">
      <InlineAlert :message="error" />
      <button type="button" class="btn btn-secondary mt-3" @click="loadSubFund">Coba lagi</button>
    </div>

    <template v-else-if="subFund">
      <div v-if="subFund.saldo_minus || Number(subFund.saldo) < 0" class="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
        Saldo sub-dana ini sedang minus ({{ formatRupiah(subFund.saldo) }}).
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <span
          class="badge ring-1 ring-inset"
          :class="subFundJenisTone(subFund.jenis)"
        >
          {{ subFundJenisLabel(subFund.jenis) }}
        </span>
        <StatusBadge :active="subFund.is_active" />
      </div>

      <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <div
          v-for="card in summaryCards"
          :key="card.key"
          class="card flex items-start gap-3 px-4 py-3.5"
        >
          <div
            class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
            :class="card.iconTone"
          >
            <component :is="card.icon" class="h-4 w-4" />
          </div>
          <div class="min-w-0">
            <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {{ card.label }}
            </p>
            <p class="mt-0.5 truncate text-base font-semibold tabular-nums" :class="card.tone">
              {{ card.value }}
            </p>
          </div>
        </div>
      </div>

      <div class="card overflow-hidden">
        <div class="card-header">
          <div>
            <h3 class="card-title">Riwayat Mutasi Sub-Dana</h3>
            <p class="mt-0.5 text-xs text-slate-500">
              Pemberian dari pusat, pinjam/kembali antar sub-dana, dan pembalikan.
            </p>
          </div>
        </div>

        <div class="border-b border-slate-100 p-4">
          <div class="grid gap-3 lg:grid-cols-12">
            <div class="lg:col-span-3">
              <select v-model="typeFilter" class="input" aria-label="Filter tipe mutasi">
                <option value="">Semua tipe</option>
                <option v-for="type in SUB_FUND_MUTATION_TYPES" :key="type" :value="type">
                  {{ mutationTypeLabel(type) }}
                </option>
              </select>
            </div>
            <div class="lg:col-span-3">
              <input v-model="dateStart" type="date" class="input" aria-label="Tanggal awal" />
            </div>
            <div class="lg:col-span-3">
              <input v-model="dateEnd" type="date" class="input" aria-label="Tanggal akhir" />
            </div>
            <div class="lg:col-span-3">
              <button
                type="button"
                class="btn btn-secondary"
                :disabled="loadingMutations"
                @click="loadMutations"
              >
                <RefreshCw class="h-4 w-4" :class="loadingMutations ? 'animate-spin' : ''" />
                Muat Ulang
              </button>
            </div>
          </div>
        </div>

        <DataTable
          :columns="columns"
          :items="items"
          :loading="loadingMutations"
          :error="mutationError"
          empty-title="Belum ada mutasi untuk sub-dana ini"
          empty-description="Mutasi muncul setelah ada pemberian dana, pinjaman, pengembalian, atau pembalikan."
          @retry="loadMutations"
        >
          <template #row="{ item }">
            <td class="px-4 py-3 whitespace-nowrap text-slate-600">{{ item.mutation_date }}</td>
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
              <p class="mt-1 text-[11px] text-slate-400">
                {{ mutationCategoryLabel(item.kategori, item.type) }}
              </p>
            </td>
            <td class="px-4 py-3">
              <span
                class="badge ring-1 ring-inset"
                :class="
                  mutationDirection(item) === 'MASUK'
                    ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                    : 'bg-rose-50 text-rose-700 ring-rose-200'
                "
              >
                {{ mutationDirection(item) }}
              </span>
            </td>
            <td class="max-w-xs px-4 py-3">
              <p class="truncate text-slate-700" :title="item.notes">{{ item.notes || '—' }}</p>
              <p
                v-if="item.reversal_reason"
                class="mt-0.5 truncate text-[11px] text-rose-500"
                :title="item.reversal_reason"
              >
                Alasan: {{ item.reversal_reason }}
              </p>
            </td>
            <td class="px-4 py-3 text-xs text-slate-600">
              <template v-if="isInstallmentEntry(item)">
                <RouterLink
                  v-if="item.inventory_item_id && canReadInventory"
                  :to="{
                    name: 'keuangan-inventaris-detail',
                    params: { id: item.inventory_item_id },
                  }"
                  class="font-medium text-brand-700 hover:underline"
                >
                  {{ installmentItemName(item) }}
                </RouterLink>
                <span v-else>{{ installmentItemName(item) }}</span>
                <p v-if="item.reversal_of_id" class="mt-0.5 text-[11px] text-slate-400">
                  Pembalik angsuran
                </p>
              </template>
              <template v-else>{{ counterpartName(item) }}</template>
            </td>
            <td class="px-4 py-3 text-right font-semibold tabular-nums text-slate-800">
              {{ formatRupiah(item.amount) }}
            </td>
            <td class="px-4 py-3">
              <span
                class="badge whitespace-nowrap ring-1 ring-inset"
                :class="mutationStatusTone(item.status)"
              >
                {{ mutationStatusLabel(item.status) }}
              </span>
            </td>
          </template>
        </DataTable>

        <PaginationBar
          :page="page"
          :limit="limit"
          :total="meta.total"
          :total-pages="meta.total_pages"
          :loading="loadingMutations"
          @update:page="changePage"
          @update:limit="changeLimit"
        />
      </div>
    </template>

    <SubFundFormModal
      :open="editOpen"
      :sub-fund="subFund"
      @close="editOpen = false"
      @saved="handleSaved"
    />

    <SubFundKeluarModal
      :open="keluarOpen"
      :sub-fund="subFund"
      @close="keluarOpen = false"
      @saved="handleKeluarSaved"
    />
  </div>
</template>
