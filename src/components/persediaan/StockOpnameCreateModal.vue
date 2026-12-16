<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { Loader2, Plus, Trash2 } from '@lucide/vue'
import AppModal from '@/components/common/AppModal.vue'
import ProductPicker from '@/components/common/ProductPicker.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import { ApiError } from '@/api/errors'
import { listSuppliers } from '@/api/endpoints/master'
import { createStockOpname } from '@/api/endpoints/stockOpname'
import type { Item, Supplier } from '@/api/types/master'
import type { OpnameDetailData, OpnameType } from '@/api/types/stockOpname'
import { useFormErrors } from '@/composables/useFormErrors'
import { useToastStore } from '@/stores/toast'
import { todayDateString } from '@/utils/date'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: []; created: [opname: OpnameDetailData] }>()

const toast = useToastStore()
const { errors, reset: resetErrors, set: setError, hasErrors } = useFormErrors()

const formId = 'stock-opname-create-form'
const form = reactive({
  opname_date: todayDateString(),
  opname_type: 'FULL' as OpnameType,
  notes: '',
  supplier_id: '',
})

const suppliers = ref<Supplier[]>([])
const selectedItems = ref<Item[]>([])
const submitting = ref(false)
const formError = ref<string | null>(null)

const isParsial = computed(() => form.opname_type === 'PARSIAL')

onMounted(async () => {
  try {
    const response = await listSuppliers({ page: 1, limit: 100, is_active: true })
    suppliers.value = response.data
  } catch {
    suppliers.value = []
  }
})

watch(
  () => props.open,
  (open) => {
    if (!open) return
    form.opname_date = todayDateString()
    form.opname_type = 'FULL'
    form.notes = ''
    form.supplier_id = ''
    selectedItems.value = []
    resetErrors()
    formError.value = null
  },
  { immediate: true },
)

function addItem(item: Item): void {
  if (selectedItems.value.some((existing) => existing.id === item.id)) return
  selectedItems.value.push(item)
}

function removeItem(id: string): void {
  selectedItems.value = selectedItems.value.filter((item) => item.id !== id)
}

function validate(): boolean {
  resetErrors()

  if (!form.opname_date) setError('opname_date', 'Tanggal opname wajib diisi.')
  if (form.notes.trim().length > 2000) {
    setError('notes', 'Catatan maksimal 2000 karakter.')
  }

  if (isParsial.value && !form.supplier_id && !selectedItems.value.length) {
    setError(
      'filter',
      'Sesi PARSIAL wajib memilih minimal satu supplier atau satu barang.',
    )
  }

  return !hasErrors()
}

async function submit(): Promise<void> {
  if (submitting.value || !validate()) return

  submitting.value = true
  formError.value = null

  try {
    const created = await createStockOpname({
      opname_date: form.opname_date,
      opname_type: form.opname_type,
      notes: form.notes.trim() || undefined,
      filter: isParsial.value
        ? {
            supplier_id: form.supplier_id || undefined,
            item_ids: selectedItems.value.length
              ? selectedItems.value.map((item) => item.id)
              : undefined,
          }
        : undefined,
    })
    toast.success('Sesi stock opname dibuat', created.opname_number)
    emit('created', created)
  } catch (caught) {
    formError.value =
      caught instanceof ApiError
        ? caught.message
        : 'Gagal membuat sesi stock opname. Silakan coba lagi.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <AppModal
    :open="open"
    title="Buat Sesi Stock Opname"
    description="Sesi FULL memuat semua SKU aktif dan mengunci transaksi stok. Sesi PARSIAL memuat barang sesuai filter."
    size="xl"
    :dismissible="!submitting"
    @close="emit('close')"
  >
    <form :id="formId" class="space-y-5" novalidate @submit.prevent="submit">
      <InlineAlert :message="formError" />

      <div class="grid gap-4 sm:grid-cols-3">
        <div>
          <label :for="`${formId}-date`" class="label">
            Tanggal Opname <span class="text-rose-500">*</span>
          </label>
          <input
            :id="`${formId}-date`"
            v-model="form.opname_date"
            type="date"
            class="input"
            :disabled="submitting"
          />
          <p v-if="errors.opname_date" class="mt-1 text-xs text-rose-600">
            {{ errors.opname_date }}
          </p>
        </div>

        <div>
          <label :for="`${formId}-type`" class="label">
            Tipe Opname <span class="text-rose-500">*</span>
          </label>
          <select
            :id="`${formId}-type`"
            v-model="form.opname_type"
            class="input"
            :disabled="submitting"
          >
            <option value="FULL">FULL — Semua SKU aktif</option>
            <option value="PARSIAL">PARSIAL — Berdasarkan filter</option>
          </select>
        </div>

        <div>
          <label :for="`${formId}-notes`" class="label">Catatan</label>
          <input
            :id="`${formId}-notes`"
            v-model="form.notes"
            type="text"
            class="input"
            maxlength="2000"
            placeholder="Opname gudang rak A"
            :disabled="submitting"
          />
          <p v-if="errors.notes" class="mt-1 text-xs text-rose-600">{{ errors.notes }}</p>
        </div>
      </div>

      <div
        v-if="!isParsial"
        class="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-800"
      >
        Sesi FULL memuat otomatis seluruh SKU aktif. Hanya boleh ada satu sesi FULL aktif;
        selama aktif, transaksi stok (barang masuk, finish/cancel nota final, retur) untuk
        item terkait akan ditolak backend.
      </div>

      <div v-else class="space-y-4 rounded-lg border border-slate-200 p-4">
        <div>
          <label :for="`${formId}-supplier`" class="label">Filter Supplier (opsional)</label>
          <select
            :id="`${formId}-supplier`"
            v-model="form.supplier_id"
            class="input"
            :disabled="submitting"
          >
            <option value="">Semua supplier</option>
            <option v-for="supplier in suppliers" :key="supplier.id" :value="supplier.id">
              {{ supplier.name }}
            </option>
          </select>
        </div>

        <div>
          <label class="label">Filter Barang (opsional)</label>
          <ProductPicker
            placeholder="Cari barang untuk dimasukkan ke filter…"
            :disabled="submitting"
            @select="addItem"
          />
          <p class="mt-1 text-xs text-slate-400">
            Pilih minimal satu supplier atau satu barang untuk sesi PARSIAL.
          </p>
          <InlineAlert v-if="errors.filter" class="mt-2" :message="errors.filter" />

          <ul v-if="selectedItems.length" class="mt-3 space-y-1.5">
            <li
              v-for="item in selectedItems"
              :key="item.id"
              class="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
            >
              <span class="min-w-0">
                <span class="block truncate font-medium text-slate-800">{{ item.name }}</span>
                <span class="font-mono text-xs text-slate-400">
                  {{ item.barcode }} · {{ item.unit }}
                </span>
              </span>
              <button
                type="button"
                class="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                :disabled="submitting"
                :aria-label="`Hapus ${item.name}`"
                @click="removeItem(item.id)"
              >
                <Trash2 class="h-4 w-4" />
              </button>
            </li>
          </ul>
        </div>
      </div>
    </form>

    <template #footer>
      <button type="button" class="btn btn-secondary" :disabled="submitting" @click="emit('close')">
        Batal
      </button>
      <button type="submit" :form="formId" class="btn btn-primary" :disabled="submitting">
        <Loader2 v-if="submitting" class="h-4 w-4 animate-spin" />
        <Plus v-else class="h-4 w-4" />
        Buat Sesi
      </button>
    </template>
  </AppModal>
</template>
