<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowLeft,
  History,
  Loader2,
  Plus,
  Trash2,
} from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import ProductPicker from '@/components/common/ProductPicker.vue'
import CurrencyInput from '@/components/common/CurrencyInput.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import { ApiError } from '@/api/errors'
import { listCustomers, getItem } from '@/api/endpoints/master'
import {
  createSale,
  getCustomerPriceHistory,
  getItemAvailability,
  getSale,
  updateSale,
} from '@/api/endpoints/transactions'
import type { Customer, Item } from '@/api/types/master'
import type {
  PriceCategory,
  PriceHistoryData,
  SaleDetail,
} from '@/api/types/transactions'
import { useFormErrors } from '@/composables/useFormErrors'
import { useToastStore } from '@/stores/toast'
import {
  isoToLocalDateTimeInput,
  localDateTimeToIso,
  nowLocalDateTimeInput,
} from '@/utils/date'
import { formatDateTime, formatNumber, formatRupiah } from '@/utils/format'

interface CustomerOption {
  id: string
  name: string
  marketer_name?: string
  is_walk_in_default: boolean
  is_active: boolean
}

interface SaleRowItem {
  id: string
  name: string
  barcode?: string
  unit?: string
  hj1: number
  hj2: number
  hj3: number
  hj4: number
}

interface SaleRow {
  key: number
  item: SaleRowItem
  qty: number | null
  harga_jual: number | null
  manual: boolean
  /** Maksimum qty yang diketahui; pada edit sudah termasuk reservasi nota ini. */
  stokTersedia: number | null
  originalQty: number
}

const route = useRoute()
const router = useRouter()
const toast = useToastStore()
const { errors, reset: resetErrors, set: setError, hasErrors } = useFormErrors()

const editingId = computed(() =>
  typeof route.params.id === 'string' ? route.params.id : null,
)
const isEdit = computed(() => Boolean(editingId.value))

const customers = ref<CustomerOption[]>([])
const customerId = ref('')
const priceCategory = ref<PriceCategory>('HJ1')
const dateTime = ref(nowLocalDateTimeInput())
const keterangan = ref('')

const rows = ref<SaleRow[]>([])
let rowKey = 1

const priceHistory = ref<PriceHistoryData[]>([])
const historyLoading = ref(false)

const loadingNote = ref(false)
const noteError = ref<string | null>(null)
const loadedNote = ref<SaleDetail | null>(null)

const addingItem = ref(false)
const submitting = ref(false)
const formError = ref<string | null>(null)

const selectedCustomer = computed(
  () => customers.value.find((customer) => customer.id === customerId.value) ?? null,
)

const marketerName = computed(
  () =>
    selectedCustomer.value?.marketer_name ||
    loadedNote.value?.pemasar?.nama ||
    '—',
)

function toOption(customer: Customer): CustomerOption {
  return {
    id: customer.id,
    name: customer.name,
    marketer_name: customer.marketer_name,
    is_walk_in_default: customer.is_walk_in_default,
    is_active: customer.is_active,
  }
}

function sortCustomers(options: CustomerOption[]): CustomerOption[] {
  return [...options].sort((a, b) => {
    if (a.is_walk_in_default !== b.is_walk_in_default) {
      return a.is_walk_in_default ? -1 : 1
    }
    return a.name.localeCompare(b.name)
  })
}

async function loadCustomers(): Promise<void> {
  try {
    const response = await listCustomers({ page: 1, limit: 100, is_active: true })
    customers.value = sortCustomers(response.data.map(toOption))
  } catch {
    customers.value = []
  }
}

function toRowItem(item: Item): SaleRowItem {
  return {
    id: item.id,
    name: item.name,
    barcode: item.barcode,
    unit: item.unit,
    hj1: Number(item.hj1 ?? 0),
    hj2: Number(item.hj2 ?? 0),
    hj3: Number(item.hj3 ?? 0),
    hj4: Number(item.hj4 ?? 0),
  }
}

function masterPrice(item: SaleRowItem, category: PriceCategory): number {
  switch (category) {
    case 'HJ2':
      return Number(item.hj2 ?? 0)
    case 'HJ3':
      return Number(item.hj3 ?? 0)
    case 'HJ4':
      return Number(item.hj4 ?? 0)
    default:
      return Number(item.hj1 ?? 0)
  }
}

async function fetchAvailability(itemId: string): Promise<number | null> {
  try {
    const data = await getItemAvailability(itemId)
    return Number(data.stok_tersedia ?? 0)
  } catch {
    return null
  }
}

async function addItem(
  item: SaleRowItem,
  preset?: { price?: number; qty?: number; manual?: boolean },
): Promise<void> {
  if (addingItem.value) return
  addingItem.value = true

  try {
    const available = await fetchAvailability(item.id)
    if (available === null) {
      toast.error(
        'Stok tidak dapat diperiksa',
        'Coba lagi sebelum menambahkan barang ke nota.',
      )
      return
    }

    const existing = rows.value.find((row) => row.item.id === item.id)
    const addQty = preset?.qty ?? 1
    // Reservasi milik nota ini (saat edit) dilepas dulu oleh backend,
    // sehingga batas baris lama = stok tersedia + qty asli nota.
    const limit = available + (existing?.originalQty ?? 0)
    const resultingQty = Number(existing?.qty ?? 0) + addQty

    if (resultingQty > limit) {
      toast.warning(
        'Stok tersedia tidak cukup',
        `${item.name}: tersedia ${formatNumber(limit)}, diminta ${formatNumber(resultingQty)}.`,
      )
      return
    }

    if (existing) {
      existing.qty = resultingQty
      existing.stokTersedia = limit
      return
    }

    const price = preset?.price ?? masterPrice(item, priceCategory.value)
    rows.value.push({
      key: rowKey++,
      item,
      qty: addQty,
      harga_jual: price,
      manual:
        preset?.manual ?? Number(price) !== masterPrice(item, priceCategory.value),
      stokTersedia: available,
      originalQty: 0,
    })
  } finally {
    addingItem.value = false
  }
}

function onPickItem(item: Item): void {
  void addItem(toRowItem(item))
}

function useHistory(purchase: PriceHistoryData): void {
  const item: SaleRowItem = {
    id: purchase.barang_id,
    name: purchase.nama_barang,
    barcode: purchase.barcode,
    unit: purchase.satuan,
    hj1: Number(purchase.hj1 ?? 0),
    hj2: Number(purchase.hj2 ?? 0),
    hj3: Number(purchase.hj3 ?? 0),
    hj4: Number(purchase.hj4 ?? 0),
  }

  void addItem(item, {
    price: Number(purchase.harga_terakhir ?? 0),
    qty: 1,
    manual:
      Number(purchase.harga_terakhir ?? 0) !==
      masterPrice(item, priceCategory.value),
  })
}

function onPriceChange(row: SaleRow, value: number | null): void {
  row.harga_jual = value
  row.manual =
    Number(value ?? 0) !== masterPrice(row.item, priceCategory.value)
}

function removeRow(key: number): void {
  rows.value = rows.value.filter((row) => row.key !== key)
}

function qtyError(row: SaleRow): string | null {
  const qty = Number(row.qty)
  if (!row.qty || !Number.isFinite(qty) || qty <= 0) return 'Qty harus lebih dari 0.'
  if (row.stokTersedia !== null && qty > row.stokTersedia) {
    return `Melebihi stok tersedia (${formatNumber(row.stokTersedia)}).`
  }
  return null
}

function priceError(row: SaleRow): string | null {
  const price = Number(row.harga_jual)
  if (row.harga_jual === null || !Number.isFinite(price) || price < 0) {
    return 'Harga jual tidak boleh negatif.'
  }
  return null
}

const totalNominal = computed(() =>
  rows.value.reduce(
    (total, row) => total + Number(row.qty ?? 0) * Number(row.harga_jual ?? 0),
    0,
  ),
)

watch(priceCategory, () => {
  for (const row of rows.value) {
    if (!row.manual) row.harga_jual = masterPrice(row.item, priceCategory.value)
  }
})

watch(customerId, () => {
  void loadPriceHistory()
})

async function loadPriceHistory(): Promise<void> {
  const requestedCustomer = customerId.value
  priceHistory.value = []

  if (!requestedCustomer || selectedCustomer.value?.is_walk_in_default) {
    historyLoading.value = false
    return
  }

  historyLoading.value = true
  try {
    const response = await getCustomerPriceHistory(requestedCustomer, {
      page: 1,
      limit: 100,
    })
    if (requestedCustomer === customerId.value) priceHistory.value = response.data
  } catch {
    if (requestedCustomer === customerId.value) priceHistory.value = []
  } finally {
    if (requestedCustomer === customerId.value) historyLoading.value = false
  }
}

async function loadExisting(): Promise<void> {
  if (!editingId.value) return

  loadingNote.value = true
  noteError.value = null

  try {
    const note = await getSale(editingId.value)
    loadedNote.value = note

    if (note.status !== 'SEMENTARA') {
      noteError.value = `Nota berstatus ${note.status} tidak dapat diedit. Hanya nota SEMENTARA yang dapat diubah.`
      return
    }

    if (!customers.value.some((customer) => customer.id === note.pelanggan.id)) {
      customers.value = sortCustomers([
        ...customers.value,
        {
          id: note.pelanggan.id,
          name: note.pelanggan.nama,
          marketer_name: note.pemasar?.nama,
          is_walk_in_default: false,
          is_active: true,
        },
      ])
    }

    customerId.value = note.pelanggan.id
    priceCategory.value = note.kategori_harga
    dateTime.value = isoToLocalDateTimeInput(note.tanggal)
    keterangan.value = note.keterangan ?? ''

    const built = await Promise.all(
      note.items.map(async (item) => {
        let rowItem: SaleRowItem = {
          id: item.barang_id,
          name: item.nama_barang,
          barcode: item.barcode,
          unit: item.satuan,
          hj1: Number(item.harga_jual ?? 0),
          hj2: Number(item.harga_jual ?? 0),
          hj3: Number(item.harga_jual ?? 0),
          hj4: Number(item.harga_jual ?? 0),
        }

        try {
          rowItem = toRowItem(await getItem(item.barang_id))
        } catch {
          // Barang mungkin sudah tidak aktif; pakai data nota sebagai fallback.
        }

        const available = await fetchAvailability(item.barang_id)

        return {
          key: rowKey++,
          item: rowItem,
          qty: item.qty,
          harga_jual: item.harga_jual,
          manual: item.is_harga_manual,
          stokTersedia: available === null ? null : available + item.qty,
          originalQty: item.qty,
        } satisfies SaleRow
      }),
    )

    rows.value = built
  } catch (caught) {
    noteError.value =
      caught instanceof ApiError ? caught.message : 'Gagal memuat nota penjualan.'
  } finally {
    loadingNote.value = false
  }
}

onMounted(async () => {
  await loadCustomers()
  if (isEdit.value) await loadExisting()
})

function validate(): boolean {
  resetErrors()

  if (!customerId.value) setError('pelanggan_id', 'Pelanggan wajib dipilih.')
  if (!dateTime.value) setError('tanggal', 'Tanggal & jam nota wajib diisi.')
  else if (!localDateTimeToIso(dateTime.value)) {
    setError('tanggal', 'Format tanggal & jam tidak valid.')
  }
  if (keterangan.value.trim().length > 2000) {
    setError('keterangan', 'Keterangan maksimal 2000 karakter.')
  }
  if (!rows.value.length) setError('items', 'Tambahkan minimal satu barang.')

  for (const row of rows.value) {
    const quantityError = qtyError(row)
    if (quantityError) setError(`qty_${row.key}`, quantityError)
    const unitPriceError = priceError(row)
    if (unitPriceError) setError(`price_${row.key}`, unitPriceError)
  }

  return !hasErrors()
}

async function submit(): Promise<void> {
  if (submitting.value || !validate()) return

  const tanggal = localDateTimeToIso(dateTime.value)
  if (!tanggal) return

  submitting.value = true
  formError.value = null

  try {
    const payload = {
      pelanggan_id: customerId.value,
      tanggal,
      kategori_harga: priceCategory.value,
      keterangan: keterangan.value.trim() || undefined,
      items: rows.value.map((row) => ({
        barang_id: row.item.id,
        qty: Number(row.qty),
        harga_jual: Number(row.harga_jual ?? 0),
      })),
    }

    const saved = editingId.value
      ? await updateSale(editingId.value, payload)
      : await createSale(payload)

    toast.success(
      editingId.value ? 'Nota sementara diperbarui' : 'Nota sementara disimpan',
      `${saved.nomor_invoice} ${editingId.value ? 'berhasil diperbarui' : 'berhasil dibuat'}. Stok direservasi; finalisasi dilakukan dari daftar nota.`,
    )
    await router.push({ name: 'transaksi-barang-keluar' })
  } catch (caught) {
    formError.value =
      caught instanceof ApiError
        ? caught.message
        : 'Gagal menyimpan nota penjualan. Silakan coba lagi.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      :title="isEdit ? 'Ubah Nota Sementara' : 'Buat Barang Keluar'"
      description="Nota sementara mereservasi stok. Harga jual manual per nota tidak mengubah master HJ1–HJ4."
    >
      <template #actions>
        <RouterLink :to="{ name: 'transaksi-barang-keluar' }" class="btn btn-secondary">
          <ArrowLeft class="h-4 w-4" />
          Kembali
        </RouterLink>
      </template>
    </PageHeader>

    <div v-if="loadingNote" class="card space-y-3 p-5">
      <div v-for="n in 6" :key="n" class="h-10 animate-pulse rounded bg-slate-100" />
    </div>

    <div v-else-if="noteError" class="card p-6">
      <InlineAlert :message="noteError" />
      <RouterLink
        :to="{ name: 'transaksi-barang-keluar' }"
        class="btn btn-secondary mt-4"
      >
        <ArrowLeft class="h-4 w-4" />
        Kembali ke Daftar
      </RouterLink>
    </div>

    <form v-else class="space-y-5" novalidate @submit.prevent="submit">
      <InlineAlert :message="formError" />

      <section class="card p-5">
        <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div>
            <label for="sale-customer" class="label">
              Pelanggan <span class="text-rose-500">*</span>
            </label>
            <select
              id="sale-customer"
              v-model="customerId"
              class="input"
              :disabled="submitting"
            >
              <option value="" disabled>Pilih pelanggan</option>
              <option
                v-for="customer in customers"
                :key="customer.id"
                :value="customer.id"
              >
                {{ customer.name }}{{ customer.is_active ? '' : ' (nonaktif)' }}
              </option>
            </select>
            <p v-if="errors.pelanggan_id" class="mt-1 text-xs text-rose-600">
              {{ errors.pelanggan_id }}
            </p>
          </div>

          <div>
            <span class="label">Pemasar / Area</span>
            <input
              :value="marketerName"
              type="text"
              class="input bg-slate-50 text-slate-600"
              readonly
              tabindex="-1"
            />
            <p class="mt-1 text-xs text-slate-400">
              Mengikuti pemasar pelanggan (read-only).
            </p>
          </div>

          <div>
            <label for="sale-date" class="label">
              Tanggal &amp; Jam <span class="text-rose-500">*</span>
            </label>
            <input
              id="sale-date"
              v-model="dateTime"
              type="datetime-local"
              class="input"
              :disabled="submitting"
            />
            <p v-if="errors.tanggal" class="mt-1 text-xs text-rose-600">
              {{ errors.tanggal }}
            </p>
          </div>

          <div>
            <label for="sale-category" class="label">Kategori Harga</label>
            <select
              id="sale-category"
              v-model="priceCategory"
              class="input"
              :disabled="submitting"
            >
              <option value="HJ1">HJ1</option>
              <option value="HJ2">HJ2</option>
              <option value="HJ3">HJ3</option>
              <option value="HJ4">HJ4</option>
            </select>
            <p class="mt-1 text-xs text-slate-400">
              Baris non-manual mengikuti kategori ini.
            </p>
          </div>

          <div class="md:col-span-2 xl:col-span-4">
            <label for="sale-notes" class="label">Keterangan</label>
            <input
              id="sale-notes"
              v-model="keterangan"
              type="text"
              class="input"
              maxlength="2000"
              placeholder="Kirim sore"
              :disabled="submitting"
            />
            <p v-if="errors.keterangan" class="mt-1 text-xs text-rose-600">
              {{ errors.keterangan }}
            </p>
          </div>
        </div>
      </section>

      <!-- Riwayat harga pelanggan -->
      <section
        v-if="customerId && !selectedCustomer?.is_walk_in_default"
        class="card overflow-hidden"
      >
        <div class="card-header">
          <div class="flex items-center gap-2">
            <History class="h-4 w-4 text-slate-500" />
            <h3 class="card-title">Riwayat Harga Terakhir Pelanggan</h3>
          </div>
          <span class="text-xs text-slate-400">Acuan negosiasi harga jual</span>
        </div>

        <div v-if="historyLoading" class="space-y-2 p-4">
          <div v-for="n in 3" :key="n" class="h-9 animate-pulse rounded bg-slate-100" />
        </div>

        <EmptyState
          v-else-if="!priceHistory.length"
          title="Belum ada riwayat harga"
          description="Harga terakhir akan tercatat setelah nota final pelanggan ini."
        />

        <div v-else class="max-h-72 overflow-auto">
          <table class="min-w-full divide-y divide-slate-200 text-sm">
            <thead class="sticky top-0 bg-slate-50">
              <tr>
                <th class="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Barang</th>
                <th class="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Harga Terakhir</th>
                <th class="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">HJ1</th>
                <th class="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">HJ2</th>
                <th class="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">HJ3</th>
                <th class="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">HJ4</th>
                <th class="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Terakhir</th>
                <th class="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <tr v-for="history in priceHistory" :key="history.barang_id">
                <td class="px-4 py-2.5">
                  <p class="font-medium text-slate-800">{{ history.nama_barang }}</p>
                  <p class="font-mono text-xs text-slate-400">{{ history.barcode }} · {{ history.satuan }}</p>
                </td>
                <td class="px-4 py-2.5 text-right font-semibold tabular-nums text-brand-700">
                  {{ formatRupiah(history.harga_terakhir) }}
                </td>
                <td class="px-4 py-2.5 text-right tabular-nums text-slate-600">{{ formatRupiah(history.hj1) }}</td>
                <td class="px-4 py-2.5 text-right tabular-nums text-slate-600">{{ formatRupiah(history.hj2) }}</td>
                <td class="px-4 py-2.5 text-right tabular-nums text-slate-600">{{ formatRupiah(history.hj3) }}</td>
                <td class="px-4 py-2.5 text-right tabular-nums text-slate-600">{{ formatRupiah(history.hj4) }}</td>
                <td class="px-4 py-2.5 text-xs text-slate-500">{{ formatDateTime(history.tanggal_transaksi_terakhir) }}</td>
                <td class="px-4 py-2.5 text-right">
                  <button
                    type="button"
                    class="btn btn-secondary px-2.5 py-1.5 text-xs"
                    :disabled="submitting || addingItem"
                    @click="useHistory(history)"
                  >
                    <Plus class="h-3.5 w-3.5" />
                    Pakai
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- Item nota -->
      <section class="card">
        <div class="card-header flex-wrap gap-3">
          <div>
            <h3 class="card-title">Item Nota</h3>
            <p class="mt-0.5 text-xs text-slate-400">
              Produk duplikat otomatis digabung; qty tidak boleh melebihi stok tersedia.
            </p>
          </div>
          <div class="w-full sm:w-80">
            <ProductPicker
              placeholder="Cari barang untuk ditambahkan…"
              :disabled="submitting || addingItem"
              @select="onPickItem"
            />
          </div>
        </div>

        <div v-if="errors.items" class="border-b border-rose-100 bg-rose-50 px-4 py-2 text-xs text-rose-600">
          {{ errors.items }}
        </div>

        <EmptyState
          v-if="!rows.length"
          title="Belum ada item"
          description="Cari barang di atas atau gunakan riwayat harga pelanggan."
        />

        <div v-else class="overflow-x-auto">
          <table class="min-w-full divide-y divide-slate-200 text-sm">
            <thead class="bg-slate-50">
              <tr>
                <th class="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Barang</th>
                <th class="w-24 px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Qty</th>
                <th class="w-44 px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Harga Jual</th>
                <th class="w-28 px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Stok Tersedia</th>
                <th class="w-36 px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Subtotal</th>
                <th class="w-14 px-3 py-3" />
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <tr v-for="row in rows" :key="row.key">
                <td class="px-4 py-3">
                  <p class="font-medium text-slate-800">{{ row.item.name }}</p>
                  <p class="text-xs text-slate-400">
                    <span class="font-mono">{{ row.item.barcode }}</span>
                    · {{ row.item.unit }}
                  </p>
                  <p v-if="qtyError(row)" class="mt-1 text-xs text-rose-600">
                    {{ qtyError(row) }}
                  </p>
                  <p v-if="priceError(row)" class="mt-1 text-xs text-rose-600">
                    {{ priceError(row) }}
                  </p>
                </td>
                <td class="px-3 py-3">
                  <input
                    v-model.number="row.qty"
                    type="number"
                    min="0"
                    step="any"
                    class="input px-2 py-1.5 text-right tabular-nums"
                    :class="qtyError(row) ? 'border-rose-300' : ''"
                    :disabled="submitting"
                  />
                </td>
                <td class="px-3 py-3">
                  <CurrencyInput
                    :model-value="row.harga_jual"
                    :disabled="submitting"
                    @update:model-value="onPriceChange(row, $event)"
                  />
                  <p
                    v-if="row.manual"
                    class="mt-1 inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-200"
                  >
                    Manual
                  </p>
                </td>
                <td class="px-3 py-3 text-right tabular-nums text-slate-600">
                  {{ row.stokTersedia === null ? '—' : formatNumber(row.stokTersedia) }}
                </td>
                <td class="px-3 py-3 text-right font-semibold tabular-nums text-slate-800">
                  {{ formatRupiah(Number(row.qty ?? 0) * Number(row.harga_jual ?? 0)) }}
                </td>
                <td class="px-3 py-3 text-right">
                  <button
                    type="button"
                    class="rounded-md p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                    :disabled="submitting"
                    :aria-label="`Hapus ${row.item.name}`"
                    @click="removeRow(row.key)"
                  >
                    <Trash2 class="h-4 w-4" />
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section class="card flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Total Nominal</p>
          <p class="mt-0.5 text-2xl font-bold tabular-nums text-brand-900">
            {{ formatRupiah(totalNominal) }}
          </p>
        </div>
        <p class="max-w-sm text-xs text-slate-400">
          Simpan Sementara akan mereservasi stok. Finalisasi nota dilakukan dari daftar
          Barang Keluar.
        </p>
      </section>

      <div class="flex items-center justify-end gap-2">
        <RouterLink :to="{ name: 'transaksi-barang-keluar' }" class="btn btn-secondary">
          Batal
        </RouterLink>
        <button type="submit" class="btn btn-primary" :disabled="submitting || addingItem">
          <Loader2 v-if="submitting" class="h-4 w-4 animate-spin" />
          {{ isEdit ? 'Perbarui Nota Sementara' : 'Simpan Sementara' }}
        </button>
      </div>
    </form>
  </div>
</template>
