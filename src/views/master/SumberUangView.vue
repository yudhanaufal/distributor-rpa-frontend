<script setup lang="ts">
import { ref, watch } from 'vue'
import { Pencil, Plus, RefreshCw } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import SearchField from '@/components/common/SearchField.vue'
import DataTable from '@/components/common/DataTable.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import StatusBadge from '@/components/common/StatusBadge.vue'
import type { DataTableColumn } from '@/components/common/table'
import CashSourceFormModal from '@/components/master/CashSourceFormModal.vue'
import { listCashSources } from '@/api/endpoints/master'
import type { CashSource } from '@/api/types/master'
import { usePaginatedList } from '@/composables/usePaginatedList'
import { formatRupiah } from '@/utils/format'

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
} = usePaginatedList<CashSource>((params) =>
  listCashSources({
    page: params.page,
    limit: params.limit,
    search: params.search || undefined,
    is_active: activeFilter.value === '' ? undefined : activeFilter.value === 'true',
  }),
)

watch(activeFilter, () => resetAndLoad())

const formOpen = ref(false)
const editing = ref<CashSource | null>(null)

function openCreate(): void {
  editing.value = null
  formOpen.value = true
}

function openEdit(cashSource: CashSource): void {
  editing.value = cashSource
  formOpen.value = true
}

function handleSaved(): void {
  const wasEditing = Boolean(editing.value)
  formOpen.value = false
  editing.value = null
  if (wasEditing) void load()
  else resetAndLoad()
}

const columns: DataTableColumn[] = [
  { key: 'name', label: 'Sumber Uang', width: '16rem' },
  { key: 'initial', label: 'Saldo Awal', align: 'right' },
  { key: 'current', label: 'Saldo Saat Ini', align: 'right' },
  { key: 'status', label: 'Status' },
  { key: 'actions', label: 'Aksi', align: 'right', width: '5rem' },
]
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="Sumber Uang"
      description="Kelola kas dan rekening bank. Saldo hanya berubah melalui transaksi keuangan, bukan dari halaman master."
    >
      <template #actions>
        <button
          v-can="'master.sumber_uang.write'"
          type="button"
          class="btn btn-primary"
          @click="openCreate"
        >
          <Plus class="h-4 w-4" />
          Tambah Sumber Uang
        </button>
      </template>
    </PageHeader>

    <div class="card overflow-hidden">
      <div class="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center">
        <div class="lg:max-w-sm lg:flex-1">
          <SearchField v-model="search" placeholder="Cari nama sumber uang…" />
        </div>

        <div class="flex items-center gap-2">
          <select
            v-model="activeFilter"
            class="input w-full sm:w-40"
            aria-label="Filter status sumber uang"
          >
            <option value="">Semua status</option>
            <option value="true">Aktif</option>
            <option value="false">Nonaktif</option>
          </select>

          <button
            type="button"
            class="btn btn-secondary px-3"
            title="Muat ulang"
            :disabled="loading"
            @click="load"
          >
            <RefreshCw class="h-4 w-4" :class="loading ? 'animate-spin' : ''" />
          </button>
        </div>

        <p class="text-xs text-slate-400 lg:ml-auto">{{ meta.total }} sumber uang</p>
      </div>

      <DataTable
        :columns="columns"
        :items="items"
        :loading="loading"
        :error="error"
        empty-title="Belum ada sumber uang"
        empty-description="Tambahkan kas atau rekening pertama atau ubah filter pencarian."
        @retry="load"
      >
        <template #row="{ item }">
          <td class="px-4 py-3 font-medium text-slate-800">{{ item.name }}</td>
          <td class="px-4 py-3 text-right tabular-nums text-slate-600">
            {{ formatRupiah(item.initial_balance) }}
          </td>
          <td class="px-4 py-3 text-right font-semibold tabular-nums text-slate-800">
            {{ formatRupiah(item.current_balance) }}
          </td>
          <td class="px-4 py-3">
            <StatusBadge :active="item.is_active" />
          </td>
          <td class="px-4 py-3 text-right">
            <button
              v-can="'master.sumber_uang.write'"
              type="button"
              class="btn btn-secondary px-2.5 py-1.5"
              :title="`Ubah ${item.name}`"
              @click="openEdit(item)"
            >
              <Pencil class="h-3.5 w-3.5" />
              <span class="sr-only">Ubah {{ item.name }}</span>
            </button>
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

    <CashSourceFormModal
      :open="formOpen"
      :cash-source="editing"
      @close="formOpen = false"
      @saved="handleSaved"
    />
  </div>
</template>
