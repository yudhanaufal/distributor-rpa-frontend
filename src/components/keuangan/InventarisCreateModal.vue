<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import { Loader2 } from '@lucide/vue'
import AppModal from '@/components/common/AppModal.vue'
import CurrencyInput from '@/components/common/CurrencyInput.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import { ApiError } from '@/api/errors'
import { createInventoryItem } from '@/api/endpoints/inventaris'
import type { CreateInventoryItemData } from '@/api/types/asset'
import { useFormErrors } from '@/composables/useFormErrors'
import { useToastStore } from '@/stores/toast'
import { formatRupiah } from '@/utils/format'

const props = defineProps<{ open: boolean }>()

const emit = defineEmits<{ close: []; saved: [data: CreateInventoryItemData] }>()

const toast = useToastStore()
const { errors, reset: resetErrors, set: setError, hasErrors } = useFormErrors()

const formId = 'inventaris-create-form'
const submitting = ref(false)
const formError = ref<string | null>(null)

const form = reactive({
  nama_barang: '',
  nominal_barang: null as number | null,
  diterima_dari: '',
})

watch(
  () => props.open,
  (open) => {
    if (!open) return
    Object.assign(form, { nama_barang: '', nominal_barang: null, diterima_dari: '' })
    resetErrors()
    formError.value = null
  },
  { immediate: true },
)

function validate(): boolean {
  resetErrors()

  const nama = form.nama_barang.trim()
  if (!nama) setError('nama_barang', 'Nama barang wajib diisi.')
  else if (nama.length > 150) {
    setError('nama_barang', 'Nama barang maksimal 150 karakter.')
  }

  const nominal = Number(form.nominal_barang ?? NaN)
  if (form.nominal_barang === null || !Number.isFinite(nominal) || nominal <= 0) {
    setError('nominal_barang', 'Nominal barang harus lebih dari 0.')
  }

  const diterima = form.diterima_dari.trim()
  if (!diterima) setError('diterima_dari', 'Asal penerimaan barang wajib diisi.')
  else if (diterima.length > 150) {
    setError('diterima_dari', 'Asal penerimaan maksimal 150 karakter.')
  }

  return !hasErrors()
}

async function submit(): Promise<void> {
  if (submitting.value || !validate()) return

  submitting.value = true
  formError.value = null

  try {
    const created = await createInventoryItem({
      nama_barang: form.nama_barang.trim(),
      nominal_barang: Number(form.nominal_barang),
      diterima_dari: form.diterima_dari.trim(),
    })
    toast.success(
      'Barang inventaris ditambahkan',
      `${created.nama_barang} · ${formatRupiah(created.nominal_barang)} · lokasi awal ${created.lokasi}.`,
    )
    emit('saved', created)
    emit('close')
  } catch (caught) {
    formError.value =
      caught instanceof ApiError
        ? caught.message
        : 'Gagal menambahkan barang inventaris. Silakan coba lagi.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <AppModal
    :open="open"
    title="Tambah Barang Inventaris"
    description="Barang baru otomatis berlokasi Gudang RPA, berstatus ANGSURAN, dan penempatan awal tercatat otomatis."
    :dismissible="!submitting"
    @close="emit('close')"
  >
    <form :id="formId" class="space-y-4" novalidate @submit.prevent="submit">
      <InlineAlert :message="formError" />

      <div>
        <label :for="`${formId}-nama`" class="label">
          Nama Barang <span class="text-rose-500">*</span>
        </label>
        <input
          :id="`${formId}-nama`"
          v-model="form.nama_barang"
          type="text"
          class="input"
          placeholder="Contoh: Freezer 2 Pintu"
          maxlength="150"
          :disabled="submitting"
        />
        <p v-if="errors.nama_barang" class="mt-1 text-xs text-rose-600">
          {{ errors.nama_barang }}
        </p>
      </div>

      <div>
        <label :for="`${formId}-nominal`" class="label">
          Nominal Barang <span class="text-rose-500">*</span>
        </label>
        <CurrencyInput
          :id="`${formId}-nominal`"
          v-model="form.nominal_barang"
          :disabled="submitting"
        />
        <p v-if="errors.nominal_barang" class="mt-1 text-xs text-rose-600">
          {{ errors.nominal_barang }}
        </p>
      </div>

      <div>
        <label :for="`${formId}-diterima`" class="label">
          Diterima Dari <span class="text-rose-500">*</span>
        </label>
        <input
          :id="`${formId}-diterima`"
          v-model="form.diterima_dari"
          type="text"
          class="input"
          placeholder="Contoh: CV Sumber Beku"
          maxlength="150"
          :disabled="submitting"
        />
        <p v-if="errors.diterima_dari" class="mt-1 text-xs text-rose-600">
          {{ errors.diterima_dari }}
        </p>
      </div>

      <div class="rounded-lg border border-brand-100 bg-brand-50 px-3 py-2.5 text-xs text-brand-700">
        Lokasi awal: <span class="font-semibold">Gudang RPA</span>. Status awal: ANGSURAN dengan
        sisa kurang bayar sama dengan nominal barang.
      </div>
    </form>

    <template #footer>
      <button type="button" class="btn btn-secondary" :disabled="submitting" @click="emit('close')">
        Batal
      </button>
      <button type="submit" :form="formId" class="btn btn-primary" :disabled="submitting">
        <Loader2 v-if="submitting" class="h-4 w-4 animate-spin" />
        Tambah Barang
      </button>
    </template>
  </AppModal>
</template>
