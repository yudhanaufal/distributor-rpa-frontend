<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  ArrowLeft,
  Loader2,
  PackagePlus,
  PackageSearch,
  Trash2,
} from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import CurrencyInput from '@/components/common/CurrencyInput.vue'
import NumberInput from '@/components/common/NumberInput.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ItemFormModal from '@/components/master/ItemFormModal.vue'
import GoodsInItemPickerModal, {
  type GoodsInPickerSelection,
} from '@/components/transaksi/GoodsInItemPickerModal.vue'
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
  qty_per_carton?: number
}

/** Tarif PPN default acuan preview klien; perhitungan final dilakukan backend. */
const DEFAULT_PPN_RATE = 11

interface GoodsInRow {
  key: number
  item: RowItem
  /** Qty dalam karton; sinkron dengan qty (pcs) melalui qty_per_carton. */
  qty_carton: number | null
  /** Qty dalam satuan dasar (pcs) — nilai yang dikirim sebagai `qty`. */
  qty: number | null
  bonus_qty: number | null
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

const pickerOpen = ref(false)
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
    qty_per_carton: item.qty_per_carton,
  }
}

function addItem(item: RowItem, preset?: Partial<GoodsInRow>): GoodsInRow {
  const row: GoodsInRow = {
    key: rowKey++,
    item,
    qty_carton: preset?.qty_carton ?? null,
    qty: preset?.qty ?? null,
    bonus_qty: preset?.bonus_qty ?? null,
    buy_price: preset?.buy_price ?? null,
    disc1: preset?.disc1 ?? null,
    disc2: preset?.disc2 ?? null,
    disc3: preset?.disc3 ?? null,
    disc4: preset?.disc4 ?? null,
  }
  rows.value.push(row)
  return row
}

function roundQty(value: number, decimals = 4): number {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}

function cartonSize(row: GoodsInRow): number {
  const size = Number(row.item.qty_per_carton ?? 0)
  return Number.isFinite(size) && size > 0 ? size : 0
}

/** Input qty karton → otomatis isi qty pcs. */
function onCartonQtyInput(row: GoodsInRow, value: number | null): void {
  row.qty_carton = value
  if (value === null) {
    row.qty = null
    return
  }
  const size = cartonSize(row)
  if (size > 0) row.qty = roundQty(value * size)
}

/** Input qty pcs → otomatis isi qty karton. */
function onPcsQtyInput(row: GoodsInRow, value: number | null): void {
  row.qty = value
  if (value === null) {
    row.qty_carton = null
    return
  }
  const size = cartonSize(row)
  if (size > 0) row.qty_carton = roundQty(value / size)
}

function onPickSelections(selections: GoodsInPickerSelection[]): void {
  for (const selection of selections) {
    if (selection.kind === 'history') useHistory(selection.purchase)
    else addItem(rowItem(selection.item))
  }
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
      buy_price: purchase.buy_price > 0 ? purchase.buy_price : null,
      disc1: purchase.disc1 ? purchase.disc1 : null,
      disc2: purchase.disc2 ? purchase.disc2 : null,
      disc3: purchase.disc3 ? purchase.disc3 : null,
      disc4: purchase.disc4 ? purchase.disc4 : null,
    },
  )
}

/** Toggle PPN per nota — saat ON semua baris dikenai PPN {{ DEFAULT_PPN_RATE }}%. */
const ppnEnabled = ref(true)

function rowTaxRate(_row: GoodsInRow): number {
  return ppnEnabled.value ? DEFAULT_PPN_RATE : 0
}

function rowTaxAmount(row: GoodsInRow): number {
  return rowCalculation(row).taxAmount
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
    bonus_qty: Number(row.bonus_qty ?? 0),
    disc1: row.disc1,
    disc2: row.disc2,
    disc3: row.disc3,
    disc4: row.disc4,
    tax_rate: rowTaxRate(row),
  })
}

const totals = computed(() => {
  const base = rows.value.reduce(
    (accumulator, row) => {
      const calc = rowCalculation(row)
      accumulator.gross += calc.gross
      accumulator.discount += calc.discountAmount
      accumulator.net += calc.subtotal
      accumulator.tax += rowTaxAmount(row)
      return accumulator
    },
    { gross: 0, discount: 0, net: 0, tax: 0 },
  )
  return base
})

const grandTotal = computed(() => totals.value.net + totals.value.tax)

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
    if (row.buy_price === null || row.buy_price === undefined) {
      setError(`price_${row.key}`, 'Harga beli wajib diisi.')
    } else if (!Number.isFinite(price) || price < 0) {
      setError(`price_${row.key}`, 'Harga beli tidak boleh negatif.')
    }
    const bonus = Number(row.bonus_qty ?? 0)
    if (!Number.isFinite(bonus) || bonus < 0) {
      setError(`bonus_${row.key}`, 'Bonus qty tidak boleh negatif.')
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
        bonus_qty: Number(row.bonus_qty ?? 0),
        buy_price: Number(row.buy_price ?? 0),
        disc1: Number(row.disc1 ?? 0),
        disc2: Number(row.disc2 ?? 0),
        disc3: Number(row.disc3 ?? 0),
        disc4: Number(row.disc4 ?? 0),
        tax_rate: rowTaxRate(row),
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

      <!-- Item nota -->
      <section class="card">
        <div class="card-header flex-wrap gap-3">
          <div>
            <h3 class="card-title">Item Nota</h3>
            <p class="mt-0.5 text-xs text-slate-400">
              Qty karton &amp; pcs saling terisi otomatis. Urutan hitung: harga beli × qty ÷
              (qty + bonus qty) → diskon 1–4 berurutan → PPN {{ DEFAULT_PPN_RATE }}% saat toggle
              ON. HPP bersih &amp; subtotal sudah termasuk PPN.
            </p>
          </div>
          <div class="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
            <button
              type="button"
              class="btn btn-secondary"
              :disabled="submitting"
              @click="pickerOpen = true"
            >
              <PackageSearch class="h-4 w-4" />
              Pilih Barang
            </button>
            <button
              type="button"
              role="switch"
              :aria-checked="ppnEnabled"
              class="inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition"
              :class="
                ppnEnabled
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                  : 'border-slate-300 bg-slate-100 text-slate-600 hover:bg-slate-200'
              "
              :disabled="submitting"
              :title="
                ppnEnabled
                  ? 'PPN aktif — klik untuk mematikan PPN nota ini'
                  : 'PPN nonaktif — klik untuk mengaktifkan PPN nota ini'
              "
              @click="ppnEnabled = !ppnEnabled"
            >
              <span
                class="relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition"
                :class="ppnEnabled ? 'bg-emerald-500' : 'bg-slate-300'"
              >
                <span
                  class="h-3 w-3 rounded-full bg-white shadow transition"
                  :class="ppnEnabled ? 'translate-x-3.5' : 'translate-x-0.5'"
                />
              </span>
              PPN {{ ppnEnabled ? 'ON' : 'OFF' }}
            </button>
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
                <th class="w-24 px-2 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Karton</th>
                <th class="w-24 px-2 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Qty Pcs</th>
                <th class="w-24 px-2 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Bonus Qty</th>
                <th class="w-36 px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Harga Beli</th>
                <th class="w-16 px-2 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">D1 %</th>
                <th class="w-16 px-2 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">D2 %</th>
                <th class="w-16 px-2 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">D3 %</th>
                <th class="w-16 px-2 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">D4 %</th>
                <th class="w-36 px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">HPP Bersih</th>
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
                    <template v-if="cartonSize(row) > 0">
                      · 1 karton = {{ cartonSize(row) }} {{ row.item.unit }}
                    </template>
                  </p>
                  <p v-if="errors[`qty_${row.key}`]" class="mt-1 text-xs text-rose-600">
                    {{ errors[`qty_${row.key}`] }}
                  </p>
                  <p v-if="errors[`bonus_${row.key}`]" class="mt-1 text-xs text-rose-600">
                    {{ errors[`bonus_${row.key}`] }}
                  </p>
                  <p v-if="errors[`price_${row.key}`]" class="mt-1 text-xs text-rose-600">
                    {{ errors[`price_${row.key}`] }}
                  </p>
                  <p v-if="errors[`disc_${row.key}`]" class="mt-1 text-xs text-rose-600">
                    {{ errors[`disc_${row.key}`] }}
                  </p>
                </td>
                <td class="px-2 py-3">
                  <NumberInput
                    :model-value="row.qty_carton"
                    class="input px-2 py-1.5 text-right tabular-nums"
                    :disabled="submitting || cartonSize(row) <= 0"
                    :placeholder="cartonSize(row) > 0 ? '' : '—'"
                    @update:model-value="onCartonQtyInput(row, $event)"
                  />
                </td>
                <td class="px-2 py-3">
                  <NumberInput
                    :model-value="row.qty"
                    class="input px-2 py-1.5 text-right tabular-nums"
                    :disabled="submitting"
                    @update:model-value="onPcsQtyInput(row, $event)"
                  />
                </td>
                <td class="px-2 py-3">
                  <NumberInput
                    v-model="row.bonus_qty"
                    class="input px-2 py-1.5 text-right tabular-nums"
                    :disabled="submitting"
                    placeholder="0"
                  />
                </td>
                <td class="px-3 py-3">
                  <CurrencyInput v-model="row.buy_price" :disabled="submitting" />
                </td>
                <td class="px-2 py-3">
                  <NumberInput
                    v-model="row.disc1"
                    class="input px-2 py-1.5 text-right tabular-nums"
                    :disabled="submitting"
                  />
                </td>
                <td class="px-2 py-3">
                  <NumberInput
                    v-model="row.disc2"
                    class="input px-2 py-1.5 text-right tabular-nums"
                    :disabled="submitting"
                  />
                </td>
                <td class="px-2 py-3">
                  <NumberInput
                    v-model="row.disc3"
                    class="input px-2 py-1.5 text-right tabular-nums"
                    :disabled="submitting"
                  />
                </td>
                <td class="px-2 py-3">
                  <NumberInput
                    v-model="row.disc4"
                    class="input px-2 py-1.5 text-right tabular-nums"
                    :disabled="submitting"
                  />
                </td>
                <td class="px-3 py-3 text-right font-medium tabular-nums text-slate-700">
                  <span class="block">{{ formatRupiah(rowCalculation(row).unitCostWithTax) }}</span>
                  <span
                    v-if="rowTaxRate(row) > 0"
                    class="block text-[10px] font-normal text-slate-400"
                  >
                    Sebelum PPN {{ formatRupiah(rowCalculation(row).netUnitCost) }}
                  </span>
                  <span
                    v-if="Number(row.bonus_qty ?? 0) > 0"
                    class="block text-[10px] font-normal text-slate-400"
                  >
                    Efektif {{ formatRupiah(rowCalculation(row).effectivePrice) }}
                  </span>
                </td>

                <td class="px-3 py-3 text-right font-semibold tabular-nums text-slate-800">
                  {{ formatRupiah(rowCalculation(row).subtotalWithTax) }}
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
      <section class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
        <div class="card px-4 py-3">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Total PPN <span :class="ppnEnabled ? 'text-emerald-600' : 'text-slate-400'">({{ ppnEnabled ? 'ON' : 'OFF' }})</span>
          </p>
          <p class="mt-1 text-lg font-semibold tabular-nums text-slate-800">
            {{ formatRupiah(totals.tax) }}
          </p>
          <p class="mt-0.5 text-[11px] text-slate-400">
            Estimasi {{ DEFAULT_PPN_RATE }}% · dihitung final oleh server
          </p>
        </div>
        <div class="card border-brand-200 bg-brand-50/60 px-4 py-3">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-brand-700">Total Nota</p>
          <p class="mt-1 text-xl font-bold tabular-nums text-brand-900">
            {{ formatRupiah(grandTotal) }}
          </p>
          <p class="mt-0.5 text-[11px] text-brand-700/70">Termasuk PPN</p>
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

    <GoodsInItemPickerModal
      :open="pickerOpen"
      :last-purchases="lastPurchases"
      :history-loading="historyLoading"
      :has-supplier="Boolean(supplierId)"
      @close="pickerOpen = false"
      @select="onPickSelections"
    />

    <ItemFormModal
      :open="itemModalOpen"
      @close="itemModalOpen = false"
      @saved="onQuickItemSaved"
    />
  </div>
</template>
