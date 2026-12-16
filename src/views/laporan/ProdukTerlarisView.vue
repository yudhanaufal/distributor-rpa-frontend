<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RefreshCw } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import ExportExcelButton from '@/components/common/ExportExcelButton.vue'
import ReportTable, { type ReportColumn } from '@/components/reports/ReportTable.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import { ApiError } from '@/api/errors'
import { listCustomers, listMarketers } from '@/api/endpoints/master'
import { getProdukTerlaris } from '@/api/endpoints/reports'
import type { Customer, Marketer } from '@/api/types/master'
import type { TerlarisRow } from '@/api/types/reports'
import { excelFileName, type ExcelColumn } from '@/utils/excel'
import { startOfMonthString, todayDateString } from '@/utils/date'
import { formatDate, formatNumber, formatRupiah } from '@/utils/format'

const startDate = ref(startOfMonthString())
const endDate = ref(todayDateString())
const customerId = ref('')
const marketerId = ref('')

const customers = ref<Customer[]>([])
const marketers = ref<Marketer[]>([])
const rows = ref<TerlarisRow[]>([])
const loading = ref(false)
const error = ref<string | null>(null)
const filterError = ref<string | null>(null)

onMounted(async () => {
  try {
    const [customerResponse, marketerResponse] = await Promise.all([
      listCustomers({ page: 1, limit: 100 }),
      listMarketers({ page: 1, limit: 100 }),
    ])
    customers.value = customerResponse.data
    marketers.value = marketerResponse.data
  } catch {
    customers.value = []
    marketers.value = []
  }
  await load()
})

async function load(): Promise<void> {
  filterError.value = null
  if (!startDate.value || !endDate.value) {
    filterError.value = 'Tanggal awal dan akhir wajib diisi.'
    return
  }
  if (startDate.value > endDate.value) {
    filterError.value = 'Tanggal awal tidak boleh melebihi tanggal akhir.'
    return
  }

  loading.value = true
  error.value = null
  try {
    const response = await getProdukTerlaris({
      tanggal_awal: startDate.value,
      tanggal_akhir: endDate.value,
      pelanggan_id: customerId.value || undefined,
      pemasar_id: marketerId.value || undefined,
    })
    rows.value = response.data ?? []
  } catch (caught) {
    rows.value = []
    error.value = caught instanceof ApiError ? caught.message : 'Gagal memuat produk terlaris.'
  } finally {
    loading.value = false
  }
}

const totalQty = computed(() => rows.value.reduce((sum, row) => sum + Number(row.total_terjual ?? 0), 0))
const totalOmzet = computed(() => rows.value.reduce((sum, row) => sum + Number(row.total_omzet ?? 0), 0))

const columns: ReportColumn[] = [
  { key: 'peringkat', label: 'Peringkat', align: 'center', width: '6rem' },
  { key: 'nama_barang', label: 'Barang', width: '20rem' },
  { key: 'satuan', label: 'Satuan' },
  { key: 'total_terjual', label: 'Total Terjual', align: 'right' },
  { key: 'total_omzet', label: 'Total Omzet', align: 'right' },
]

const exportColumns: ExcelColumn[] = [
  { key: 'peringkat', header: 'Peringkat', width: 12 },
  { key: 'nama_barang', header: 'Barang', width: 30 },
  { key: 'satuan', header: 'Satuan', width: 12 },
  { key: 'total_terjual', header: 'Total Terjual', width: 16, format: '#,##0.00' },
  { key: 'total_omzet', header: 'Total Omzet', width: 18, format: '#,##0.00' },
]

const exportRows = computed(() =>
  rows.value.map((row) => ({
    peringkat: Number(row.peringkat ?? 0),
    nama_barang: row.nama_barang ?? '',
    satuan: row.satuan ?? '',
    total_terjual: Number(row.total_terjual ?? 0),
    total_omzet: Number(row.total_omzet ?? 0),
  })),
)

function rowValue(row: Record<string, unknown>, key: string): unknown {
  return row[key]
}
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="Produk Terlaris"
      description="Peringkat produk berdasarkan total kuantitas terjual dari nota FINAL aktif. Jumlah nota tidak ditampilkan."
    >
      <template #actions>
        <ExportExcelButton
          :file-name="excelFileName('laporan-produk-terlaris')"
          sheet-name="Produk Terlaris"
          title="Laporan Produk Terlaris"
          :subtitle="`${formatDate(startDate)} s/d ${formatDate(endDate)}`"
          :columns="exportColumns"
          :rows="exportRows"
          :disabled="loading"
        />
      </template>
    </PageHeader>

    <div class="card p-4">
      <div class="grid gap-3 lg:grid-cols-12">
        <div class="lg:col-span-2">
          <label for="pt-start" class="label">Tanggal Awal</label>
          <input id="pt-start" v-model="startDate" type="date" class="input" />
        </div>
        <div class="lg:col-span-2">
          <label for="pt-end" class="label">Tanggal Akhir</label>
          <input id="pt-end" v-model="endDate" type="date" class="input" />
        </div>
        <div class="lg:col-span-3">
          <label for="pt-customer" class="label">Pelanggan</label>
          <select id="pt-customer" v-model="customerId" class="input">
            <option value="">Semua pelanggan</option>
            <option v-for="customer in customers" :key="customer.id" :value="customer.id">
              {{ customer.name }}
            </option>
          </select>
        </div>
        <div class="lg:col-span-3">
          <label for="pt-marketer" class="label">Pemasar</label>
          <select id="pt-marketer" v-model="marketerId" class="input">
            <option value="">Semua pemasar</option>
            <option v-for="marketer in marketers" :key="marketer.id" :value="marketer.id">
              {{ marketer.area_name }}
            </option>
          </select>
        </div>
        <div class="flex items-end lg:col-span-2">
          <button type="button" class="btn btn-primary w-full" :disabled="loading" @click="load">
            <RefreshCw class="h-4 w-4" :class="loading ? 'animate-spin' : ''" />
            Tampilkan
          </button>
        </div>
      </div>
      <InlineAlert v-if="filterError" class="mt-3" :message="filterError" />
    </div>

    <div class="grid gap-3 sm:grid-cols-2">
      <div class="card px-4 py-3">
        <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Total Kuantitas</p>
        <p class="mt-1 text-lg font-semibold tabular-nums text-slate-800">{{ formatNumber(totalQty) }}</p>
      </div>
      <div class="card border-brand-200 bg-brand-50/60 px-4 py-3">
        <p class="text-[11px] font-semibold uppercase tracking-wide text-brand-700">Total Omzet</p>
        <p class="mt-1 text-lg font-bold tabular-nums text-brand-900">{{ formatRupiah(totalOmzet) }}</p>
      </div>
    </div>

    <div class="card overflow-hidden">
      <InlineAlert v-if="error" class="m-4" :message="error" />
      <ReportTable
        v-else
        :columns="columns"
        :rows="rows"
        :loading="loading"
        empty-title="Belum ada produk terjual"
        @retry="load"
      >
        <template #cell="{ row, column }">
          <template v-if="column.key === 'peringkat'">
            <span class="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">
              {{ row.peringkat }}
            </span>
          </template>
          <template v-else-if="column.key === 'total_terjual'">{{ formatNumber(row.total_terjual) }}</template>
          <template v-else-if="column.key === 'total_omzet'">{{ formatRupiah(row.total_omzet) }}</template>
          <template v-else>{{ rowValue(row as unknown as Record<string, unknown>, column.key) ?? '—' }}</template>
        </template>
      </ReportTable>
    </div>
  </div>
</template>
