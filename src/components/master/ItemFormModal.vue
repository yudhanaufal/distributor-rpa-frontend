<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { Loader2 } from '@lucide/vue'
import AppModal from '@/components/common/AppModal.vue'
import CurrencyInput from '@/components/common/CurrencyInput.vue'
import NumberInput from '@/components/common/NumberInput.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import { ApiError } from '@/api/errors'
import { createItem, updateItem } from '@/api/endpoints/master'
import type { Item, ItemCreateRequest } from '@/api/types/master'
import { useFormErrors } from '@/composables/useFormErrors'
import { useToastStore } from '@/stores/toast'

const props = defineProps<{
  open: boolean
  item?: Item | null
}>()

const emit = defineEmits<{ close: []; saved: [item: Item] }>()

const toast = useToastStore()
const { errors, reset: resetErrors, set: setError, hasErrors } = useFormErrors()

const formId = 'item-form'
const submitting = ref(false)
const formError = ref<string | null>(null)

const form = reactive({
  barcode: '',
  name: '',
  unit: '',
  qty_per_carton: null as number | null,
  master_hpp: null as number | null,
  hj1: null as number | null,
  hj2: null as number | null,
  hj3: null as number | null,
  hj4: null as number | null,
  is_active: true,
})

const isEdit = computed(() => Boolean(props.item))
const title = computed(() => (isEdit.value ? 'Ubah Barang' : 'Tambah Barang'))

function toNumber(value: number | null | undefined): number {
  if (value === null || value === undefined) return 0
  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric : 0
}

function resetForm(): void {
  const item = props.item
  Object.assign(form, {
    barcode: item?.barcode ?? '',
    name: item?.name ?? '',
    unit: item?.unit ?? '',
    qty_per_carton: item?.qty_per_carton ?? null,
    master_hpp: item?.master_hpp ?? null,
    hj1: item?.hj1 ?? null,
    hj2: item?.hj2 ?? null,
    hj3: item?.hj3 ?? null,
    hj4: item?.hj4 ?? null,
    is_active: item?.is_active ?? true,
  })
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

function validate(): boolean {
  resetErrors()

  const barcode = form.barcode.trim()
  if (!barcode) setError('barcode', 'Barcode wajib diisi.')
  else if (barcode.length > 64) setError('barcode', 'Barcode maksimal 64 karakter.')

  const name = form.name.trim()
  if (!name) setError('name', 'Nama barang wajib diisi.')
  else if (name.length > 150) setError('name', 'Nama maksimal 150 karakter.')

  const unit = form.unit.trim()
  if (!unit) setError('unit', 'Satuan wajib diisi.')
  else if (unit.length > 30) setError('unit', 'Satuan maksimal 30 karakter.')

  const qty = Number(form.qty_per_carton)
  if (!form.qty_per_carton || !Number.isFinite(qty) || qty <= 0) {
    setError('qty_per_carton', 'Qty per karton harus lebih dari 0.')
  }

  return !hasErrors()
}

async function submit(): Promise<void> {
  if (submitting.value || !validate()) return

  const payload: ItemCreateRequest = {
    barcode: form.barcode.trim(),
    name: form.name.trim(),
    unit: form.unit.trim(),
    qty_per_carton: toNumber(form.qty_per_carton),
    master_hpp: toNumber(form.master_hpp),
    hj1: toNumber(form.hj1),
    hj2: toNumber(form.hj2),
    hj3: toNumber(form.hj3),
    hj4: toNumber(form.hj4),
    is_active: form.is_active,
  }

  submitting.value = true
  formError.value = null

  try {
    let savedItem: Item
    if (props.item) {
      savedItem = await updateItem(props.item.id, payload)
      toast.success('Barang diperbarui', `${payload.name} berhasil disimpan.`)
    } else {
      savedItem = await createItem(payload)
      toast.success('Barang ditambahkan', `${payload.name} berhasil dibuat.`)
    }
    emit('saved', savedItem)
  } catch (caught) {
    formError.value =
      caught instanceof ApiError
        ? caught.message
        : 'Gagal menyimpan barang. Silakan coba lagi.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <AppModal
    :open="open"
    :title="title"
    description="Master barang beserta barcode, satuan, qty per karton, HPP, dan harga jual HJ1–HJ4."
    size="xl"
    :dismissible="!submitting"
    @close="emit('close')"
  >
    <form :id="formId" class="space-y-5" novalidate @submit.prevent="submit">
      <InlineAlert :message="formError" />

      <div class="grid gap-4 sm:grid-cols-2">
        <div>
          <label :for="`${formId}-barcode`" class="label">
            Barcode <span class="text-rose-500">*</span>
          </label>
          <input
            :id="`${formId}-barcode`"
            v-model="form.barcode"
            type="text"
            class="input font-mono"
            placeholder="BRG-001"
            maxlength="64"
            :disabled="submitting"
          />
          <p v-if="errors.barcode" class="mt-1 text-xs text-rose-600">{{ errors.barcode }}</p>
        </div>

        <div>
          <label :for="`${formId}-name`" class="label">
            Nama Barang <span class="text-rose-500">*</span>
          </label>
          <input
            :id="`${formId}-name`"
            v-model="form.name"
            type="text"
            class="input"
            placeholder="Ayam Frozen 1kg"
            maxlength="150"
            :disabled="submitting"
          />
          <p v-if="errors.name" class="mt-1 text-xs text-rose-600">{{ errors.name }}</p>
        </div>
      </div>

      <div class="grid gap-4 sm:grid-cols-2">
        <div>
          <label :for="`${formId}-unit`" class="label">
            Satuan <span class="text-rose-500">*</span>
          </label>
          <input
            :id="`${formId}-unit`"
            v-model="form.unit"
            type="text"
            class="input"
            placeholder="pcs / kg / pack"
            maxlength="30"
            :disabled="submitting"
          />
          <p v-if="errors.unit" class="mt-1 text-xs text-rose-600">{{ errors.unit }}</p>
        </div>

        <div>
          <label :for="`${formId}-qty`" class="label">
            Qty per Karton <span class="text-rose-500">*</span>
          </label>
          <NumberInput
            :id="`${formId}-qty`"
            v-model="form.qty_per_carton"
            class="input text-right tabular-nums"
            :disabled="submitting"
          />
          <p v-if="errors.qty_per_carton" class="mt-1 text-xs text-rose-600">
            {{ errors.qty_per_carton }}
          </p>
        </div>
      </div>

      <div class="grid gap-4 sm:grid-cols-2">
        <div>
          <label :for="`${formId}-hpp`" class="label">Master HPP</label>
          <CurrencyInput
            :id="`${formId}-hpp`"
            v-model="form.master_hpp"
            :disabled="submitting"
          />
          <p class="mt-1 text-xs text-slate-400">
            Harga pokok acuan internal. Nilai ini tidak berubah karena transaksi.
          </p>
        </div>
      </div>

      <fieldset>
        <legend class="label">Harga Jual HJ1–HJ4</legend>
        <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label :for="`${formId}-hj1`" class="mb-1 block text-xs font-medium text-slate-500">
              HJ1
            </label>
            <CurrencyInput :id="`${formId}-hj1`" v-model="form.hj1" :disabled="submitting" />
          </div>
          <div>
            <label :for="`${formId}-hj2`" class="mb-1 block text-xs font-medium text-slate-500">
              HJ2
            </label>
            <CurrencyInput :id="`${formId}-hj2`" v-model="form.hj2" :disabled="submitting" />
          </div>
          <div>
            <label :for="`${formId}-hj3`" class="mb-1 block text-xs font-medium text-slate-500">
              HJ3
            </label>
            <CurrencyInput :id="`${formId}-hj3`" v-model="form.hj3" :disabled="submitting" />
          </div>
          <div>
            <label :for="`${formId}-hj4`" class="mb-1 block text-xs font-medium text-slate-500">
              HJ4
            </label>
            <CurrencyInput :id="`${formId}-hj4`" v-model="form.hj4" :disabled="submitting" />
          </div>
        </div>
        <p class="mt-1.5 text-xs text-slate-400">
          HJ1–HJ4 menjadi acuan kategori harga pada nota penjualan. Perubahan harga
          manual di nota tidak mengubah master ini.
        </p>
      </fieldset>

      <label class="flex items-start gap-3 rounded-lg border border-slate-200 p-3">
        <input
          v-model="form.is_active"
          type="checkbox"
          class="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
          :disabled="submitting"
        />
        <span>
          <span class="block text-sm font-medium text-slate-700">Barang aktif</span>
          <span class="mt-0.5 block text-xs text-slate-500">
            Barang nonaktif tidak dapat dipilih pada transaksi baru.
          </span>
        </span>
      </label>
    </form>

    <template #footer>
      <button
        type="button"
        class="btn btn-secondary"
        :disabled="submitting"
        @click="emit('close')"
      >
        Batal
      </button>
      <button
        type="submit"
        :form="formId"
        class="btn btn-primary"
        :disabled="submitting"
      >
        <Loader2 v-if="submitting" class="h-4 w-4 animate-spin" />
        {{ isEdit ? 'Simpan Perubahan' : 'Tambah Barang' }}
      </button>
    </template>
  </AppModal>
</template>
