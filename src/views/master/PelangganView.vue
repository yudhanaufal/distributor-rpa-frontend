<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { Download, FileSpreadsheet, Loader2, Pencil, Plus, RefreshCw, Upload } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import SearchField from '@/components/common/SearchField.vue'
import DataTable from '@/components/common/DataTable.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import StatusBadge from '@/components/common/StatusBadge.vue'
import type { DataTableColumn } from '@/components/common/table'
import CustomerFormModal from '@/components/master/CustomerFormModal.vue'
import ImportExcelModal from '@/components/common/ImportExcelModal.vue'
import {
  downloadCustomersImportTemplate,
  exportCustomersExcel,
  listCustomers,
  listMarketers,
} from '@/api/endpoints/master'
import type { Customer, Marketer } from '@/api/types/master'
import { usePaginatedList } from '@/composables/usePaginatedList'
import { useToastStore } from '@/stores/toast'
import { saveDownloadedFile } from '@/utils/download'

const toast = useToastStore()

const activeFilter = ref<'' | 'true' | 'false'>('')
const marketerFilter = ref('')

const marketers = ref<Marketer[]>([])
const marketersLoading = ref(false)

const hasActiveMarketers = computed(() =>
  marketers.value.some((marketer) => marketer.is_active),
)

async function loadMarketers(): Promise<void> {
  marketersLoading.value = true
  try {
    const response = await listMarketers({ page: 1, limit: 100 })
    marketers.value = response.data
  } catch {
    marketers.value = []
  } finally {
    marketersLoading.value = false
  }
}

onMounted(() => {
  void loadMarketers()
})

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
} = usePaginatedList<Customer>((params) =>
  listCustomers({
    page: params.page,
    limit: params.limit,
    search: params.search || undefined,
    marketer_id: marketerFilter.value || undefined,
    is_active: activeFilter.value === '' ? undefined : activeFilter.value === 'true',
  }),
)

watch([activeFilter, marketerFilter], () => resetAndLoad())

const formOpen = ref(false)
const editing = ref<Customer | null>(null)

function openCreate(): void {
  editing.value = null
  formOpen.value = true
}

function openEdit(customer: Customer): void {
  editing.value = customer
  formOpen.value = true
}

function handleSaved(): void {
  const wasEditing = Boolean(editing.value)
  formOpen.value = false
  editing.value = null
  if (wasEditing) void load()
  else resetAndLoad()
}

const importOpen = ref(false)
const downloadingTemplate = ref(false)
const exporting = ref(false)

async function downloadTemplate(): Promise<void> {
  if (downloadingTemplate.value) return
  downloadingTemplate.value = true
  try {
    const file = await downloadCustomersImportTemplate()
    saveDownloadedFile(file)
    toast.success('Template diunduh', file.filename)
  } catch {
    // Notifikasi error sudah ditampilkan interceptor API.
  } finally {
    downloadingTemplate.value = false
  }
}

async function exportCustomers(): Promise<void> {
  if (exporting.value) return
  exporting.value = true
  try {
    const file = await exportCustomersExcel()
    saveDownloadedFile(file)
    toast.success('Ekspor pelanggan berhasil', file.filename)
  } catch {
    // Notifikasi error sudah ditampilkan interceptor API.
  } finally {
    exporting.value = false
  }
}

function handleImported(): void {
  resetAndLoad()
}

const columns: DataTableColumn[] = [
  { key: 'customer', label: 'Pelanggan', width: '17rem' },
  { key: 'nik', label: 'NIK', width: '9.5rem' },
  { key: 'marketer', label: 'Pemasar' },
  { key: 'phone', label: 'Telepon' },
  { key: 'address', label: 'Alamat' },
  { key: 'status', label: 'Status' },
  { key: 'actions', label: 'Aksi', align: 'right', width: '5rem' },
]
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="Pelanggan"
      description="Kelola pelanggan beserta pemasar/area penanggung jawab. Pelanggan Biasa adalah data bawaan sistem."
    >
      <template #actions>
        <button
          v-can="'master.pelanggan.read'"
          type="button"
          class="btn btn-secondary"
          :disabled="downloadingTemplate"
          @click="downloadTemplate"
        >
          <Loader2 v-if="downloadingTemplate" class="h-4 w-4 animate-spin" />
          <Download v-else class="h-4 w-4" />
          Template
        </button>
        <button
          v-can="'master.pelanggan.read'"
          type="button"
          class="btn btn-secondary"
          :disabled="exporting"
          @click="exportCustomers"
        >
          <Loader2 v-if="exporting" class="h-4 w-4 animate-spin" />
          <FileSpreadsheet v-else class="h-4 w-4" />
          Export Excel
        </button>
        <button
          v-can="'master.pelanggan.write'"
          type="button"
          class="btn btn-secondary"
          @click="importOpen = true"
        >
          <Upload class="h-4 w-4" />
          Import Excel
        </button>
        <button
          v-can="'master.pelanggan.write'"
          type="button"
          class="btn btn-primary"
          :disabled="!hasActiveMarketers"
          :title="
            !hasActiveMarketers
              ? 'Tambahkan pemasar aktif terlebih dahulu'
              : undefined
          "
          @click="openCreate"
        >
          <Plus class="h-4 w-4" />
          Tambah Pelanggan
        </button>
      </template>
    </PageHeader>

    <div class="card overflow-hidden">
      <div class="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center">
        <div class="lg:max-w-sm lg:flex-1">
          <SearchField v-model="search" placeholder="Cari nama, telepon, atau NIK…" />
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <select
            v-model="marketerFilter"
            class="input w-full sm:w-44"
            aria-label="Filter pemasar"
            :disabled="marketersLoading"
          >
            <option value="">Semua pemasar</option>
            <option v-for="marketer in marketers" :key="marketer.id" :value="marketer.id">
              {{ marketer.area_name }}{{ marketer.is_active ? '' : ' (nonaktif)' }}
            </option>
          </select>

          <select
            v-model="activeFilter"
            class="input w-full sm:w-36"
            aria-label="Filter status pelanggan"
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

        <p class="text-xs text-slate-400 lg:ml-auto">{{ meta.total }} pelanggan</p>
      </div>

      <DataTable
        :columns="columns"
        :items="items"
        :loading="loading"
        :error="error"
        empty-title="Belum ada pelanggan"
        empty-description="Tambahkan pelanggan pertama atau ubah kata kunci/filter pencarian."
        @retry="load"
      >
        <template #row="{ item }">
          <td class="px-4 py-3">
            <div class="flex items-center gap-2">
              <p class="font-medium text-slate-800">{{ item.name }}</p>
              <span
                v-if="item.is_walk_in_default"
                class="badge bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-200"
              >
                Pelanggan Biasa
              </span>
            </div>
            <p v-if="item.notes" class="mt-0.5 max-w-xs truncate text-xs text-slate-400">
              {{ item.notes }}
            </p>
          </td>
          <td class="px-4 py-3 font-mono text-xs text-slate-600">{{ item.nik || '—' }}</td>
          <td class="px-4 py-3 text-slate-600">{{ item.marketer_name || '—' }}</td>
          <td class="px-4 py-3 text-slate-600">{{ item.phone || '—' }}</td>
          <td class="max-w-xs px-4 py-3">
            <p class="truncate text-slate-600" :title="item.address">
              {{ item.address || '—' }}
            </p>
          </td>
          <td class="px-4 py-3">
            <StatusBadge :active="item.is_active" />
          </td>
          <td class="px-4 py-3 text-right">
            <button
              v-can="'master.pelanggan.write'"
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

    <CustomerFormModal
      :open="formOpen"
      :customer="editing"
      :marketers="marketers"
      @close="formOpen = false"
      @saved="handleSaved"
    />

    <ImportExcelModal
      :open="importOpen"
      kind="customers"
      @close="importOpen = false"
      @saved="handleImported"
    />
  </div>
</template>
