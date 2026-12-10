<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  ArrowLeft,
  History,
  Loader2,
  PackagePlus,
  Plus,
  Trash2,
} from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import ProductPicker from '@/components/common/ProductPicker.vue'
import CurrencyInput from '@/components/common/CurrencyInput.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ItemFormModal from '@/components/master/ItemFormModal.vue'
import { ApiError } from '@/api/errors'
import { listSuppliers } from '@/api/endpoints/master'
import { createGoodsIn, listLastPurchases } from '@/api/endpoints/transactions'
import type { Item, Supplier } from '@/api/types/master'
import type { LastPurchaseData } from '@/api/types/transactions'
import { useFormErrors } from '@/composables/useFormErrors'
import { computeTieredDiscount } from '@/composables/useTieredDiscount'
import { useToastStore } from '@/stores/toast'
import { todayDateString } from '@/utils/date'
import { formatDate, formatRupiah } from '@/utils/format'

interface RowItem {
  id: string
  name: string
  barcode?: string
  unit?: string
}

interface GoodsInRow {
  key: number
  item: RowItem
  qty: number | null
  buy_price: number | null
  disc1: number | null
  disc2: number | null
  disc3: number | null
  disc4: number | null
}

const router = useRouter()
const toast = useToastStore()
const { errors, reset: resetErrors, set: setError, hasErrors } = useFormErrors()

const suppliers = ref<Supplier[]>([])
const supplierId = ref('')
const noteDate = ref(todayDateString())
const notes = ref('')

const rows = ref<GoodsInRow[]>([])
let rowKey = 1

const historyLoading = ref(false)
const lastPurchases = ref<LastPurchaseData[]>([])

const itemModalOpen = ref(false)
const submitting = ref(false)
const formError = ref<string | null>(null)

onMounted(async () => {
  try {
    const response = await listSuppliers({ page: 1, limit: 100, is_active: true })
    suppliers.value = response.data
  } catch {
    suppliers.value = []
  }
})

watch(supplierId, () => {
  lastPurchases.value = []
  if (supplierId.value) void loadHistory()
})

async function loadHistory(): Promise<void> {
  const requestedSupplier = supplierId.value
  if (!requestedSupplier) return

  historyLoading.value = true
  try {
    const response = await listLastPurchases({
      supplier_id: requestedSupplier,
      limit: 10,
    })
    if (requestedSupplier === supplierId.value) lastPurchases.value = response.data
  } catch {
    if (requestedSupplier === supplierId.value) lastPurchases.value = []
  } finally {
    if (requestedSupplier === supplierId.value) historyLoading.value = false
  }
}

function rowItem(item: Item): RowItem {
  return {
    id: item.id,
    name: item.name,
    barcode: item.barcode,
    unit: item.unit,
  }
}

function addItem(item: RowItem, preset?: Partial<GoodsInRow>): void {
  rows.value.push({
    key: rowKey++,
    item,
    qty: preset?.qty ?? 1,
    buy_price: preset?.buy_price ?? 0,
    disc1: preset?.disc1 ?? 0,
    disc2: preset?.disc2 ?? 0,
    disc3: preset?.disc3 ?? 0,
    disc4: preset?.disc4 ?? 0,
  })
}

function onPickItem(item: Item): void {
  addItem(rowItem(item))
}

function useHistory(purchase: LastPurchaseData): void {
  addItem(
    {
      id: purchase.item_id,
      name: purchase.name,
      barcode: purchase.barcode,
      unit: purchase.unit,
    },
    {
      qty: 1,
      buy_price: purchase.buy_price,
      disc1: purchase.disc1 ?? 0,
      disc2: purchase.disc2 ?? 0,
      disc3: purchase.disc3 ?? 0,
      disc4: purchase.disc4 ?? 0,
    },
  )
}

function onQuickItemSaved(item: Item): void {
  itemModalOpen.value = false
  addItem(rowItem(item))
}

function removeRow(key: number): void {
  rows.value = rows.value.filter((row) => row.key !== key)
}

function rowCalculation(row: GoodsInRow) {
  return computeTieredDiscount({
    buy_price: Number(row.buy_price ?? 0),
    qty: Number(row.qty ?? 0),
    disc1: row.disc1,
    disc2: row.disc2,
    disc3: row.disc3,
    disc4: row.disc4,
  })
}

const totals = computed(() => {
  return rows.value.reduce(
    (accumulator, row) => {
      const calc = rowCalculation(row)
      accumulator.gross += calc.gross
      accumulator.discount += calc.discountAmount
      accumulator.net += calc.subtotal
      return accumulator
    },
    { gross: 0, discount: 0, net: 0 },
  )
})

function validate(): boolean {
  resetErrors()

  if (!supplierId.value) setError('supplier_id', 'Supplier wajib dipilih.')
  if (!noteDate.value) setError('note_date', 'Tanggal nota wajib diisi.')
  if (notes.value.trim().length > 2000) {
    setError('notes', 'Catatan maksimal 2000 karakter.')
  }
  if (!rows.value.length) setError('items', 'Tambahkan minimal satu barang.')

  for (const row of rows.value) {
    const qty = Number(row.qty)
    if (!row.qty || !Number.isFinite(qty) || qty <= 0) {
      setError(`qty_${row.key}`, 'Qty harus lebih dari 0.')
    }
    const price = Number(row.buy_price)
    if (row.buy_price === null || !Number.isFinite(price) || price < 0) {
      setError(`price_${row.key}`, 'Harga beli tidak boleh negatif.')
    }
    for (const disc of [row.disc1, row.disc2, row.disc3, row.disc4]) {
      const value = Number(disc ?? 0)
      if (!Number.isFinite(value) || value < 0 || value > 100) {
        setError(`disc_${row.key}`, 'Diskon harus 0–100%.')
      }
    }
  }

  return !hasErrors()
}

async function submit(): Promise<void> {
  if (submitting.value || !validate()) return

  submitting.value = true
  formError.value = null

  try {
    const created = await createGoodsIn({
      supplier_id: supplierId.value,
      note_date: noteDate.value,
      notes: notes.value.trim() || undefined,
      items: rows.value.map((row) => ({
        item_id: row.item.id,
        qty: Number(row.qty),
        buy_price: Number(row.buy_price ?? 0),
        disc1: Number(row.disc1 ?? 0),
        disc2: Number(row.disc2 ?? 0),
        disc3: Number(row.disc3 ?? 0),
        disc4: Number(row.disc4 ?? 0),
      })),
    })

    toast.success(
      'Nota barang masuk disimpan',
      `${created.note_number} tersimpan. Nota yang sudah disimpan bersifat read-only.`,
    )
    await router.push({ name: 'transaksi-barang-masuk' })
  } catch (caught) {
    formError.value =
      caught instanceof ApiError
        ? caught.message
        : 'Gagal menyimpan nota barang masuk. Silakan coba lagi.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="Buat Barang Masuk"
      description="Nota pembelian multi-item dengan diskon bertingkat 1–4. Setelah disimpan, nota bersifat read-only."
    >
      <template #actions>
        <RouterLink :to="{ name: 'transaksi-barang-masuk' }" class="btn btn-secondary">
          <ArrowLeft class="h-4 w-4" />
          Kembali
        </RouterLink>
      </template>
    </PageHeader>

    <form class="space-y-5" novalidate @submit.prevent="submit">
      <InlineAlert :message="formError" />

      <!-- Header nota -->
      <section class="card p-5">
        <div class="grid gap-4 md:grid-cols-3">
          <div>
            <label for="supplier" class="label">
              Supplier <span class="text-rose-500">*</span>
            </label>
            <select
              id="supplier"
              v-model="supplierId"
              class="input"
              :disabled="submitting"
            >
              <option value="" disabled>Pilih supplier</option>
              <option v-for="supplier in suppliers" :key="supplier.id" :value="supplier.id">
                {{ supplier.name }}
              </option>
            </select>
            <p v-if="errors.supplier_id" class="mt-1 text-xs text-rose-600">
              {{ errors.supplier_id }}
            </p>
          </div>

          <div>
            <label for="note-date" class="label">
              Tanggal Nota <span class="text-rose-500">*</span>
            </label>
            <input
              id="note-date"
              v-model="noteDate"
              type="date"
              class="input"
              :disabled="submitting"
            />
            <p v-if="errors.note_date" class="mt-1 text-xs text-rose-600">
              {{ errors.note_date }}
            </p>
          </div>

          <div class="md:col-span-1">
            <label for="note-notes" class="label">Catatan</label>
            <input
              id="note-notes"
              v-model="notes"
              type="text"
              class="input"
              maxlength="2000"
              placeholder="Tempo 14 hari - pengiriman pagi"
              :disabled="submitting"
            />
            <p v-if="errors.notes" class="mt-1 text-xs text-rose-600">{{ errors.notes }}</p>
          </div>
        </div>
      </section>

      <!-- Riwayat pembelian supplier -->
      <section v-if="supplierId" class="card overflow-hidden">
        <div class="card-header">
          <div class="flex items-center gap-2">
            <History class="h-4 w-4 text-slate-500" />
            <h3 class="card-title">Riwayat Pembelian Terakhir Supplier</h3>
          </div>
          <span class="text-xs text-slate-400">Referensi harga beli & diskon terakhir</span>
        </div>

        <div v-if="historyLoading" class="space-y-2 p-4">
          <div v-for="n in 3" :key="n" class="h-9 animate-pulse rounded bg-slate-100" />
        </div>

        <EmptyState
          v-else-if="!lastPurchases.length"
          title="Belum ada riwayat pembelian"
          description="Nota aktif dari supplier ini akan tampil sebagai referensi harga."
        />

        <div v-else class="overflow-x-auto">
          <table class="min-w-full divide-y divide-slate-200 text-sm">
            <thead class="bg-slate-50">
              <tr>
                <th class="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Barang</th>
                <th class="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Nota</th>
                <th class="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Harga Beli</th>
                <th class="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Diskon 1–4</th>
                <th class="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">HPP Bersih</th>
                <th class="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <tr v-for="purchase in lastPurchases" :key="`${purchase.goods_in_note_id}-${purchase.item_id}`">
                <td class="px-4 py-2.5">
                  <p class="font-medium text-slate-800">{{ purchase.name }}</p>
                  <p class="font-mono text-xs text-slate-400">{{ purchase.barcode }}</p>
                </td>
                <td class="px-4 py-2.5 text-slate-600">
                  <p class="font-mono text-xs">{{ purchase.note_number }}</p>
                  <p class="text-xs text-slate-400">{{ formatDate(purchase.note_date) }}</p>
                </td>
                <td class="px-4 py-2.5 text-right tabular-nums text-slate-600">
                  {{ formatRupiah(purchase.buy_price) }}
                </td>
                <td class="px-4 py-2.5 text-xs tabular-nums text-slate-500">
                  {{ purchase.disc1 }}% · {{ purchase.disc2 }}% · {{ purchase.disc3 }}% · {{ purchase.disc4 }}%
                </td>
                <td class="px-4 py-2.5 text-right font-medium tabular-nums text-slate-700">
                  {{ formatRupiah(purchase.net_unit_cost) }}
                </td>
                <td class="px-4 py-2.5 text-right">
                  <button
                    type="button"
                    class="btn btn-secondary px-2.5 py-1.5 text-xs"
                    :disabled="submitting"
                    @click="useHistory(purchase)"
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
              Diskon 1–4 dihitung berurutan dari harga beli.
            </p>
          </div>
          <div class="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <div class="sm:w-72">
              <ProductPicker
                placeholder="Cari barang untuk ditambahkan…"
                :disabled="submitting"
                @select="onPickItem"
              />
            </div>
            <button
              v-can="'master.barang.write'"
              type="button"
              class="btn btn-secondary"
              :disabled="submitting"
              @click="itemModalOpen = true"
            >
              <PackagePlus class="h-4 w-4" />
              Barang Baru
            </button>
          </div>
        </div>

        <div v-if="errors.items" class="border-b border-rose-100 bg-rose-50 px-4 py-2 text-xs text-rose-600">
          {{ errors.items }}
        </div>

        <EmptyState
          v-if="!rows.length"
          title="Belum ada item"
          description="Cari barang di atas atau gunakan riwayat pembelian supplier untuk mengisi nota."
        />

        <div v-else class="overflow-x-auto">
          <table class="min-w-full divide-y divide-slate-200 text-sm">
            <thead class="bg-slate-50">
              <tr>
                <th class="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Barang</th>
                <th class="w-24 px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Qty</th>
                <th class="w-40 px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Harga Beli</th>
                <th class="w-20 px-2 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">D1 %</th>
                <th class="w-20 px-2 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">D2 %</th>
                <th class="w-20 px-2 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">D3 %</th>
                <th class="w-20 px-2 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">D4 %</th>
                <th class="w-32 px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">HPP Bersih</th>
                <th class="w-32 px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Subtotal</th>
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
                  <p v-if="errors[`qty_${row.key}`]" class="mt-1 text-xs text-rose-600">
                    {{ errors[`qty_${row.key}`] }}
                  </p>
                  <p v-if="errors[`price_${row.key}`]" class="mt-1 text-xs text-rose-600">
                    {{ errors[`price_${row.key}`] }}
                  </p>
                  <p v-if="errors[`disc_${row.key}`]" class="mt-1 text-xs text-rose-600">
                    {{ errors[`disc_${row.key}`] }}
                  </p>
                </td>
                <td class="px-3 py-3">
                  <input
                    v-model.number="row.qty"
                    type="number"
                    min="0"
                    step="any"
                    class="input px-2 py-1.5 text-right tabular-nums"
                    :disabled="submitting"
                  />
                </td>
                <td class="px-3 py-3">
                  <CurrencyInput v-model="row.buy_price" :disabled="submitting" />
                </td>
                <td class="px-2 py-3">
                  <input
                    v-model.number="row.disc1"
                    type="number"
                    min="0"
                    max="100"
                    step="any"
                    class="input px-2 py-1.5 text-right tabular-nums"
                    :disabled="submitting"
                  />
                </td>
                <td class="px-2 py-3">
                  <input
                    v-model.number="row.disc2"
                    type="number"
                    min="0"
                    max="100"
                    step="any"
                    class="input px-2 py-1.5 text-right tabular-nums"
                    :disabled="submitting"
                  />
                </td>
                <td class="px-2 py-3">
                  <input
                    v-model.number="row.disc3"
                    type="number"
                    min="0"
                    max="100"
                    step="any"
                    class="input px-2 py-1.5 text-right tabular-nums"
                    :disabled="submitting"
                  />
                </td>
                <td class="px-2 py-3">
                  <input
                    v-model.number="row.disc4"
                    type="number"
                    min="0"
                    max="100"
                    step="any"
                    class="input px-2 py-1.5 text-right tabular-nums"
                    :disabled="submitting"
                  />
                </td>
                <td class="px-3 py-3 text-right font-medium tabular-nums text-slate-700">
                  {{ formatRupiah(rowCalculation(row).netUnitCost) }}
                </td>
                <td class="px-3 py-3 text-right font-semibold tabular-nums text-slate-800">
                  {{ formatRupiah(rowCalculation(row).subtotal) }}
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

      <!-- Ringkasan -->
      <section class="grid gap-3 sm:grid-cols-3">
        <div class="card px-4 py-3">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Subtotal Kotor</p>
          <p class="mt-1 text-lg font-semibold tabular-nums text-slate-800">
            {{ formatRupiah(totals.gross) }}
          </p>
        </div>
        <div class="card px-4 py-3">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Total Diskon</p>
          <p class="mt-1 text-lg font-semibold tabular-nums text-rose-600">
            − {{ formatRupiah(totals.discount) }}
          </p>
        </div>
        <div class="card border-brand-200 bg-brand-50/60 px-4 py-3">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-brand-700">Total Nota</p>
          <p class="mt-1 text-xl font-bold tabular-nums text-brand-900">
            {{ formatRupiah(totals.net) }}
          </p>
        </div>
      </section>

      <div class="flex items-center justify-end gap-2">
        <RouterLink :to="{ name: 'transaksi-barang-masuk' }" class="btn btn-secondary">
          Batal
        </RouterLink>
        <button type="submit" class="btn btn-primary" :disabled="submitting">
          <Loader2 v-if="submitting" class="h-4 w-4 animate-spin" />
          Simpan Nota
        </button>
      </div>
    </form>

    <ItemFormModal
      :open="itemModalOpen"
      @close="itemModalOpen = false"
      @saved="onQuickItemSaved"
    />
  </div>
</template>
