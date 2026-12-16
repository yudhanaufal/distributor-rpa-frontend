<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Eye, Plus, RefreshCw } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import SearchField from '@/components/common/SearchField.vue'
import DataTable from '@/components/common/DataTable.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import type { DataTableColumn } from '@/components/common/table'
import StockOpnameCreateModal from '@/components/persediaan/StockOpnameCreateModal.vue'
import { listStockOpnames } from '@/api/endpoints/stockOpname'
import type {
  OpnameData,
  OpnameDetailData,
  OpnameStatus,
  OpnameType,
} from '@/api/types/stockOpname'
import { usePaginatedList } from '@/composables/usePaginatedList'
import { formatDate, formatNumber, formatRupiah } from '@/utils/format'

const router = useRouter()

const statusFilter = ref<'' | OpnameStatus>('')
const typeFilter = ref<'' | OpnameType>('')
const startDate = ref('')
const endDate = ref('')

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
} = usePaginatedList<OpnameData>((params) =>
  listStockOpnames({
    page: params.page,
    limit: params.limit,
    search: params.search || undefined,
    status: statusFilter.value || undefined,
    opname_type: typeFilter.value || undefined,
    start_date: startDate.value || undefined,
    end_date: endDate.value || undefined,
  }),
)

watch([statusFilter, typeFilter, startDate, endDate], () => resetAndLoad())

const createOpen = ref(false)

function openDetail(row: OpnameData): void {
  void router.push({ name: 'persediaan-stock-opname-detail', params: { id: row.id } })
}

function handleCreated(opname: OpnameDetailData): void {
  createOpen.value = false
  void router.push({ name: 'persediaan-stock-opname-detail', params: { id: opname.id } })
}

function statusConfig(status: OpnameStatus) {
  switch (status) {
    case 'DRAFT':
      return { label: 'Draft', classes: 'bg-slate-100 text-slate-600 ring-slate-200', dot: 'bg-slate-400' }
    case 'COUNTING':
      return { label: 'Penghitungan', classes: 'bg-amber-50 text-amber-700 ring-amber-200', dot: 'bg-amber-500' }
    case 'COMPLETED':
      return { label: 'Selesai', classes: 'bg-emerald-50 text-emerald-700 ring-emerald-200', dot: 'bg-emerald-500' }
    case 'CANCELLED':
      return { label: 'Dibatalkan', classes: 'bg-rose-50 text-rose-700 ring-rose-200', dot: 'bg-rose-500' }
    default:
      return { label: status, classes: 'bg-slate-100 text-slate-600 ring-slate-200', dot: 'bg-slate-400' }
  }
}

const columns: DataTableColumn[] = [
  { key: 'number', label: 'Nomor Opname', width: '11rem' },
  { key: 'date', label: 'Tanggal' },
  { key: 'type', label: 'Tipe' },
  { key: 'status', label: 'Status' },
  { key: 'total_items', label: 'Total Item', align: 'right' },
  { key: 'difference', label: 'Item Selisih', align: 'right' },
  { key: 'difference_value', label: 'Nilai Selisih', align: 'right' },
  { key: 'created_by', label: 'Dibuat Oleh' },
  { key: 'actions', label: 'Aksi', align: 'right', width: '5rem' },
]
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="Stock Opname"
      description="Sesi penghitungan stok fisik (FULL/PARSIAL) dan rekonsiliasi penyesuaian stok tanpa dampak keuangan."
    >
      <template #actions>
        <button
          v-can="'persediaan.stock_opname.create'"
          type="button"
          class="btn btn-primary"
          @click="createOpen = true"
        >
          <Plus class="h-4 w-4" />
          Buat Sesi Opname
        </button>
      </template>
    </PageHeader>

    <div class="card overflow-hidden">
      <div class="border-b border-slate-100 p-4">
        <div class="grid gap-3 lg:grid-cols-12">
          <div class="lg:col-span-3">
            <SearchField v-model="search" placeholder="Cari nomor opname…" />
          </div>
          <div class="lg:col-span-2">
            <select v-model="statusFilter" class="input" aria-label="Filter status opname">
              <option value="">Semua status</option>
              <option value="DRAFT">Draft</option>
              <option value="COUNTING">Penghitungan</option>
              <option value="COMPLETED">Selesai</option>
              <option value="CANCELLED">Dibatalkan</option>
            </select>
          </div>
          <div class="lg:col-span-2">
            <select v-model="typeFilter" class="input" aria-label="Filter tipe opname">
              <option value="">Semua tipe</option>
              <option value="FULL">FULL</option>
              <option value="PARSIAL">PARSIAL</option>
            </select>
          </div>
          <div class="lg:col-span-2">
            <input v-model="startDate" type="date" class="input" aria-label="Tanggal awal" />
          </div>
          <div class="lg:col-span-2">
            <input v-model="endDate" type="date" class="input" aria-label="Tanggal akhir" />
          </div>
          <div class="flex items-end lg:col-span-1">
            <button
              type="button"
              class="btn btn-secondary w-full px-3"
              title="Muat ulang"
              :disabled="loading"
              @click="load"
            >
              <RefreshCw class="h-4 w-4" :class="loading ? 'animate-spin' : ''" />
            </button>
          </div>
        </div>
      </div>

      <DataTable
        :columns="columns"
        :items="items"
        :loading="loading"
        :error="error"
        empty-title="Belum ada sesi stock opname"
        empty-description="Buat sesi FULL atau PARSIAL untuk mulai menghitung stok fisik."
        @retry="load"
      >
        <template #row="{ item }">
          <td class="px-4 py-3">
            <button
              type="button"
              class="font-mono text-xs font-semibold text-brand-700 hover:text-brand-800 hover:underline"
              @click="openDetail(item)"
            >
              {{ item.opname_number }}
            </button>
          </td>
          <td class="px-4 py-3 text-slate-600">{{ formatDate(item.opname_date) }}</td>
          <td class="px-4 py-3">
            <span class="badge bg-slate-100 text-slate-600">{{ item.opname_type }}</span>
          </td>
          <td class="px-4 py-3">
            <span class="badge ring-1 ring-inset" :class="statusConfig(item.status).classes">
              <span class="h-1.5 w-1.5 rounded-full" :class="statusConfig(item.status).dot" />
              {{ statusConfig(item.status).label }}
            </span>
          </td>
          <td class="px-4 py-3 text-right tabular-nums text-slate-600">
            {{ formatNumber(item.total_items) }}
          </td>
          <td class="px-4 py-3 text-right tabular-nums" :class="Number(item.total_difference_items) > 0 ? 'text-amber-700' : 'text-slate-600'">
            {{ formatNumber(item.total_difference_items) }}
          </td>
          <td
            class="px-4 py-3 text-right font-medium tabular-nums"
            :class="
              Number(item.total_difference_value ?? 0) > 0
                ? 'text-emerald-700'
                : Number(item.total_difference_value ?? 0) < 0
                  ? 'text-rose-700'
                  : 'text-slate-600'
            "
          >
            {{ formatRupiah(item.total_difference_value ?? 0) }}
          </td>
          <td class="px-4 py-3 text-slate-600">{{ item.created_by_name || '—' }}</td>
          <td class="px-4 py-3 text-right">
            <button
              type="button"
              class="btn btn-secondary px-2.5 py-1.5"
              :title="`Detail ${item.opname_number}`"
              @click="openDetail(item)"
            >
              <Eye class="h-3.5 w-3.5" />
              <span class="sr-only">Detail {{ item.opname_number }}</span>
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

    <StockOpnameCreateModal
      :open="createOpen"
      @close="createOpen = false"
      @created="handleCreated"
    />
  </div>
</template>
