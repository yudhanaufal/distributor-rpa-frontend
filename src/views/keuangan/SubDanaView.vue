<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Eye, Pencil, Plus, RefreshCw, ArrowUpRight } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import SearchField from '@/components/common/SearchField.vue'
import DataTable from '@/components/common/DataTable.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import StatusBadge from '@/components/common/StatusBadge.vue'
import type { DataTableColumn } from '@/components/common/table'
import SubFundFormModal from '@/components/keuangan/SubFundFormModal.vue'
import SubFundKeluarModal from '@/components/keuangan/SubFundKeluarModal.vue'
import { listSubFunds } from '@/api/endpoints/centralFund'
import type { SubFundData, SubFundJenis } from '@/api/types/centralFund'
import {
  SUB_FUND_JENIS_LIST,
  subFundJenisLabel,
  subFundJenisTone,
} from '@/utils/centralFund'
import { usePaginatedList } from '@/composables/usePaginatedList'
import { formatRupiah } from '@/utils/format'

const router = useRouter()

const jenisFilter = ref<'' | SubFundJenis>('')
const activeFilter = ref<'' | 'true' | 'false'>('')

const {
  items,
  meta,
  page,
  limit,
  search,
  loading,
  error,
  load,
  resetAndLoad,
  changePage,
  changeLimit,
} = usePaginatedList<SubFundData>((params) =>
  listSubFunds({
    page: params.page,
    limit: params.limit,
    search: params.search || undefined,
    jenis: jenisFilter.value || undefined,
    is_active: activeFilter.value === '' ? undefined : activeFilter.value === 'true',
  }),
)

watch([jenisFilter, activeFilter], () => resetAndLoad())

const formOpen = ref(false)
const editing = ref<SubFundData | null>(null)

const keluarOpen = ref(false)
const keluarTarget = ref<SubFundData | null>(null)

function openCreate(): void {
  editing.value = null
  formOpen.value = true
}

function openEdit(subFund: SubFundData): void {
  editing.value = subFund
  formOpen.value = true
}

function handleSaved(): void {
  const wasEditing = Boolean(editing.value)
  formOpen.value = false
  editing.value = null
  if (wasEditing) void load()
  else resetAndLoad()
}

function openKeluar(subFund: SubFundData): void {
  keluarTarget.value = subFund
  keluarOpen.value = true
}

function handleKeluarSaved(): void {
  keluarOpen.value = false
  keluarTarget.value = null
  void load()
}

function openDetail(subFund: SubFundData): void {
  void router.push({ name: 'keuangan-sub-dana-detail', params: { id: subFund.id } })
}

const columns: DataTableColumn[] = [
  { key: 'nama', label: 'Nama Sub-Dana', width: '16rem' },
  { key: 'jenis', label: 'Jenis' },
  { key: 'saldo', label: 'Saldo', align: 'right' },
  { key: 'status', label: 'Status' },
  { key: 'created_by', label: 'Dibuat Oleh' },
  { key: 'actions', label: 'Aksi', align: 'right', width: '11rem' },
]
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="Sub-Dana"
      description="Kelola master sub-dana beserta saldonya. Saldo awal otomatis 0 dan hanya berubah melalui mutasi pusat, pinjaman, atau pembayaran angsuran inventaris."
    >
      <template #actions>
        <button
          v-can="'keuangan.sub_dana.write'"
          type="button"
          class="btn btn-primary"
          @click="openCreate"
        >
          <Plus class="h-4 w-4" />
          Tambah Sub-Dana
        </button>
      </template>
    </PageHeader>

    <div class="card overflow-hidden">
      <div class="border-b border-slate-100 p-4">
        <div class="grid gap-3 lg:grid-cols-12">
          <div class="lg:col-span-4">
            <SearchField v-model="search" placeholder="Cari nama sub-dana…" />
          </div>
          <div class="lg:col-span-3">
            <select v-model="jenisFilter" class="input" aria-label="Filter jenis sub-dana">
              <option value="">Semua jenis</option>
              <option v-for="jenis in SUB_FUND_JENIS_LIST" :key="jenis" :value="jenis">
                {{ subFundJenisLabel(jenis) }}
              </option>
            </select>
          </div>
          <div class="lg:col-span-2">
            <select v-model="activeFilter" class="input" aria-label="Filter status sub-dana">
              <option value="">Semua status</option>
              <option value="true">Aktif</option>
              <option value="false">Nonaktif</option>
            </select>
          </div>
          <div class="flex items-center gap-2 lg:col-span-3">
            <button
              type="button"
              class="btn btn-secondary px-3"
              title="Muat ulang"
              :disabled="loading"
              @click="load"
            >
              <RefreshCw class="h-4 w-4" :class="loading ? 'animate-spin' : ''" />
            </button>
            <p class="ml-auto text-xs text-slate-400">{{ meta.total }} sub-dana</p>
          </div>
        </div>
      </div>

      <DataTable
        :columns="columns"
        :items="items"
        :loading="loading"
        :error="error"
        empty-title="Belum ada sub-dana"
        empty-description="Tambahkan sub-dana pertama atau ubah filter pencarian."
        @retry="load"
      >
        <template #row="{ item }">
          <td class="px-4 py-3">
            <button
              type="button"
              class="text-left font-medium text-brand-700 hover:text-brand-800 hover:underline"
              @click="openDetail(item)"
            >
              {{ item.nama }}
            </button>
          </td>
          <td class="px-4 py-3">
            <span
              class="badge ring-1 ring-inset"
              :class="subFundJenisTone(item.jenis)"
            >
              {{ subFundJenisLabel(item.jenis) }}
            </span>
          </td>
          <td class="px-4 py-3 text-right tabular-nums">
            <span
              class="font-semibold"
              :class="
                item.saldo_minus || Number(item.saldo) < 0
                  ? 'text-rose-700'
                  : 'text-slate-800'
              "
            >
              {{ formatRupiah(item.saldo) }}
            </span>
            <span
              v-if="item.saldo_minus || Number(item.saldo) < 0"
              class="mt-0.5 block text-[11px] font-medium text-rose-500"
            >
              Saldo minus
            </span>
          </td>
          <td class="px-4 py-3">
            <StatusBadge :active="item.is_active" />
          </td>
          <td class="px-4 py-3 text-slate-600">{{ item.created_by_name || '—' }}</td>
          <td class="px-4 py-3">
            <div class="flex items-center justify-end gap-1.5">
              <button
                type="button"
                class="btn btn-secondary px-2.5 py-1.5"
                :title="`Detail ${item.nama}`"
                @click="openDetail(item)"
              >
                <Eye class="h-3.5 w-3.5" />
                <span class="sr-only">Detail {{ item.nama }}</span>
              </button>
              <button
                v-can="'keuangan.sub_dana.keluar'"
                type="button"
                class="btn btn-secondary px-2.5 py-1.5"
                :disabled="!item.is_active"
                :title="
                  item.is_active
                    ? `Kas keluar dari ${item.nama}`
                    : 'Sub-dana nonaktif tidak dapat digunakan untuk kas keluar'
                "
                @click="openKeluar(item)"
              >
                <ArrowUpRight class="h-3.5 w-3.5" />
                <span class="sr-only">Kas keluar {{ item.nama }}</span>
              </button>
              <button
                v-can="'keuangan.sub_dana.write'"
                type="button"
                class="btn btn-secondary px-2.5 py-1.5"
                :title="`Ubah ${item.nama}`"
                @click="openEdit(item)"
              >
                <Pencil class="h-3.5 w-3.5" />
                <span class="sr-only">Ubah {{ item.nama }}</span>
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

    <SubFundFormModal
      :open="formOpen"
      :sub-fund="editing"
      @close="formOpen = false"
      @saved="handleSaved"
    />

    <SubFundKeluarModal
      :open="keluarOpen"
      :sub-fund="keluarTarget"
      @close="keluarOpen = false"
      @saved="handleKeluarSaved"
    />
  </div>
</template>
