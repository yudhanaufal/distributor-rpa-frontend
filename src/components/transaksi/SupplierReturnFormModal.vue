<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import { Loader2, Trash2 } from '@lucide/vue'
import AppModal from '@/components/common/AppModal.vue'
import ProductPicker from '@/components/common/ProductPicker.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import { ApiError } from '@/api/errors'
import { listSuppliers } from '@/api/endpoints/master'
import {
  createSupplierReturn,
  getItemAvailability,
} from '@/api/endpoints/transactions'
import type { Item, Supplier } from '@/api/types/master'
import { useFormErrors } from '@/composables/useFormErrors'
import { usePermission } from '@/composables/usePermission'
import { useToastStore } from '@/stores/toast'
import { todayDateString } from '@/utils/date'
import { formatNumber } from '@/utils/format'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: []; saved: [] }>()

const toast = useToastStore()
const { can } = usePermission()
const { errors, reset: resetErrors, set: setError, hasErrors } = useFormErrors()

interface ReturnRow {
  key: number
  item: { id: string; name: string; barcode?: string; unit?: string }
  qty: number | null
  stokTersedia: number | null
}

const formId = 'supplier-return-form'
const suppliers = ref<Supplier[]>([])
const submitting = ref(false)
const checkingStock = ref(false)
const formError = ref<string | null>(null)

const form = reactive({
  supplier_id: '',
  tanggal: todayDateString(),
  keterangan: '',
})

const rows = ref<ReturnRow[]>([])
let rowKey = 1

async function loadSuppliers(): Promise<void> {
  try {
    const response = await listSuppliers({ page: 1, limit: 100, is_active: true })
    suppliers.value = response.data
  } catch {
    suppliers.value = []
  }
}

onMounted(() => {
  void loadSuppliers()
})

function resetForm(): void {
  form.supplier_id = ''
  form.tanggal = todayDateString()
  form.keterangan = ''
  rows.value = []
  resetErrors()
  formError.value = null
}

watch(
  () => props.open,
  (open) => {
    if (open) resetForm()
  },
  { immediate: true },
)

async function fetchStock(itemId: string): Promise<number | null> {
  if (!can('transaksi.barang_keluar.read')) return null
  try {
    const data = await getItemAvailability(itemId)
    return Number(data.stok_tersedia ?? 0)
  } catch {
    return null
  }
}

function qtyError(row: ReturnRow): string | null {
  const qty = Number(row.qty)
  if (!row.qty || !Number.isFinite(qty) || qty <= 0) return 'Qty harus lebih dari 0.'
  if (row.stokTersedia !== null && qty > row.stokTersedia) {
    return `Melebihi stok tersedia (${formatNumber(row.stokTersedia)}).`
  }
  return null
}

async function addItem(item: Item): Promise<void> {
  if (checkingStock.value) return
  checkingStock.value = true

  try {
    const existing = rows.value.find((row) => row.item.id === item.id)
    const stock = await fetchStock(item.id)
    const resultingQty = Number(existing?.qty ?? 0) + 1

    if (stock !== null && resultingQty > stock) {
      toast.warning(
        'Stok tersedia tidak cukup',
        `${item.name}: tersedia ${formatNumber(stock)}, diminta ${formatNumber(resultingQty)}.`,
      )
      return
    }

    if (existing) {
      existing.qty = resultingQty
      existing.stokTersedia = stock
      return
    }

    rows.value.push({
      key: rowKey++,
      item: {
        id: item.id,
        name: item.name,
        barcode: item.barcode,
        unit: item.unit,
      },
      qty: 1,
      stokTersedia: stock,
    })
  } finally {
    checkingStock.value = false
  }
}

function removeRow(key: number): void {
  rows.value = rows.value.filter((row) => row.key !== key)
}

function validate(): boolean {
  resetErrors()

  if (!form.supplier_id) setError('supplier_id', 'Supplier wajib dipilih.')
  if (!form.tanggal) setError('tanggal', 'Tanggal retur wajib diisi.')

  const notes = form.keterangan.trim()
  if (!notes) setError('keterangan', 'Keterangan retur wajib diisi.')
  else if (notes.length > 2000) setError('keterangan', 'Keterangan maksimal 2000 karakter.')

  if (!rows.value.length) setError('items', 'Tambahkan minimal satu barang.')
  for (const row of rows.value) {
    const quantityError = qtyError(row)
    if (quantityError) setError(`qty_${row.key}`, quantityError)
  }

  return !hasErrors()
}

async function submit(): Promise<void> {
  if (submitting.value || !validate()) return

  submitting.value = true
  formError.value = null

  try {
    await createSupplierReturn({
      supplier_id: form.supplier_id,
      tanggal: form.tanggal,
      keterangan: form.keterangan.trim(),
      items: rows.value.map((row) => ({
        barang_id: row.item.id,
        qty: Number(row.qty),
      })),
    })

    toast.success(
      'Retur ke supplier disimpan',
      'Stok berkurang tanpa mengubah hutang supplier maupun arus kas.',
    )
    emit('saved')
  } catch (caught) {
    formError.value =
      caught instanceof ApiError
        ? caught.message
        : 'Gagal menyimpan retur ke supplier. Silakan coba lagi.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <AppModal
    :open="open"
    title="Input Retur ke Supplier"
    description="Retur hanya mengurangi stok; tidak mengubah hutang supplier maupun arus kas."
    size="xl"
    :dismissible="!submitting"
    @close="emit('close')"
  >
    <form :id="formId" class="space-y-5" novalidate @submit.prevent="submit">
      <InlineAlert :message="formError" />

      <div class="rounded-lg border border-brand-200 bg-brand-50 px-3.5 py-2.5 text-sm text-brand-800">
        Transaksi retur hanya memengaruhi stok barang dan tidak mengubah saldo
        piutang/hutang maupun arus kas.
      </div>

      <div class="grid gap-4 sm:grid-cols-2">
        <div>
          <label :for="`${formId}-supplier`" class="label">
            Supplier <span class="text-rose-500">*</span>
          </label>
          <select
            :id="`${formId}-supplier`"
            v-model="form.supplier_id"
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
          <label :for="`${formId}-date`" class="label">
            Tanggal Retur <span class="text-rose-500">*</span>
          </label>
          <input
            :id="`${formId}-date`"
            v-model="form.tanggal"
            type="date"
            class="input"
            :disabled="submitting"
          />
          <p v-if="errors.tanggal" class="mt-1 text-xs text-rose-600">{{ errors.tanggal }}</p>
        </div>
      </div>

      <div>
        <label :for="`${formId}-notes`" class="label">
          Keterangan <span class="text-rose-500">*</span>
        </label>
        <textarea
          :id="`${formId}-notes`"
          v-model="form.keterangan"
          rows="2"
          maxlength="2000"
          class="input resize-y"
          placeholder="Barang mendekati expired dikembalikan ke supplier"
          :disabled="submitting"
        />
        <p v-if="errors.keterangan" class="mt-1 text-xs text-rose-600">
          {{ errors.keterangan }}
        </p>
      </div>

      <div class="border-t border-slate-100 pt-4">
        <div class="mb-3 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p class="text-sm font-semibold text-slate-800">Barang Diretur</p>
            <p class="text-xs text-slate-400">
              Retur ke supplier tidak memiliki nomor nota otomatis maupun fitur cetak.
            </p>
          </div>
          <div class="w-full sm:w-80">
            <ProductPicker
              placeholder="Cari barang yang diretur…"
              :disabled="submitting || checkingStock"
              @select="addItem"
            />
          </div>
        </div>

        <p v-if="errors.items" class="mb-2 text-xs text-rose-600">{{ errors.items }}</p>

        <EmptyState
          v-if="!rows.length"
          title="Belum ada barang"
          description="Cari barang di atas untuk menambahkan baris retur."
        />

        <div v-else class="overflow-x-auto rounded-lg border border-slate-200">
          <table class="min-w-full divide-y divide-slate-200 text-sm">
            <thead class="bg-slate-50">
              <tr>
                <th class="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Barang</th>
                <th class="w-28 px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Stok Tersedia</th>
                <th class="w-32 px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Qty</th>
                <th class="w-14 px-3 py-2.5" />
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <tr v-for="row in rows" :key="row.key">
                <td class="px-4 py-2.5">
                  <p class="font-medium text-slate-800">{{ row.item.name }}</p>
                  <p class="text-xs text-slate-400">
                    <span class="font-mono">{{ row.item.barcode }}</span> · {{ row.item.unit }}
                  </p>
                  <p v-if="qtyError(row)" class="mt-1 text-xs text-rose-600">
                    {{ qtyError(row) }}
                  </p>
                </td>
                <td class="px-3 py-2.5 text-right tabular-nums text-slate-600">
                  {{ row.stokTersedia === null ? '—' : formatNumber(row.stokTersedia) }}
                </td>
                <td class="px-3 py-2.5">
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
                <td class="px-3 py-2.5 text-right">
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
      </div>
    </form>

    <template #footer>
      <button type="button" class="btn btn-secondary" :disabled="submitting" @click="emit('close')">
        Batal
      </button>
      <button
        type="submit"
        :form="formId"
        class="btn btn-primary"
        :disabled="submitting || checkingStock"
      >
        <Loader2 v-if="submitting" class="h-4 w-4 animate-spin" />
        Simpan Retur
      </button>
    </template>
  </AppModal>
</template>
