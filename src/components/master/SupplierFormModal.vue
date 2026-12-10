<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { Loader2 } from '@lucide/vue'
import AppModal from '@/components/common/AppModal.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import { ApiError } from '@/api/errors'
import { createSupplier, updateSupplier } from '@/api/endpoints/master'
import type { Supplier, SupplierCreateRequest, TaxCategory } from '@/api/types/master'
import { useFormErrors } from '@/composables/useFormErrors'
import { useToastStore } from '@/stores/toast'

const props = defineProps<{
  open: boolean
  supplier?: Supplier | null
}>()

const emit = defineEmits<{ close: []; saved: [] }>()

const toast = useToastStore()
const { errors, reset: resetErrors, set: setError, hasErrors } = useFormErrors()

const formId = 'supplier-form'
const submitting = ref(false)
const formError = ref<string | null>(null)

const form = reactive({
  name: '',
  tax_category: 'PAJAK' as TaxCategory,
  address: '',
  is_active: true,
})

const isEdit = computed(() => Boolean(props.supplier))
const title = computed(() => (isEdit.value ? 'Ubah Supplier' : 'Tambah Supplier'))

function resetForm(): void {
  const supplier = props.supplier
  Object.assign(form, {
    name: supplier?.name ?? '',
    tax_category: supplier?.tax_category ?? 'PAJAK',
    address: supplier?.address ?? '',
    is_active: supplier?.is_active ?? true,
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

  const name = form.name.trim()
  if (!name) setError('name', 'Nama supplier wajib diisi.')
  else if (name.length > 150) setError('name', 'Nama maksimal 150 karakter.')

  if (!form.tax_category) setError('tax_category', 'Kategori pajak wajib dipilih.')
  if (form.address.trim().length > 1000) {
    setError('address', 'Alamat maksimal 1000 karakter.')
  }

  return !hasErrors()
}

async function submit(): Promise<void> {
  if (submitting.value || !validate()) return

  const payload: SupplierCreateRequest = {
    name: form.name.trim(),
    tax_category: form.tax_category,
    address: form.address.trim(),
    is_active: form.is_active,
  }

  submitting.value = true
  formError.value = null

  try {
    if (props.supplier) {
      await updateSupplier(props.supplier.id, payload)
      toast.success('Supplier diperbarui', `${payload.name} berhasil disimpan.`)
    } else {
      await createSupplier(payload)
      toast.success('Supplier ditambahkan', `${payload.name} berhasil dibuat.`)
    }
    emit('saved')
  } catch (caught) {
    formError.value =
      caught instanceof ApiError
        ? caught.message
        : 'Gagal menyimpan supplier. Silakan coba lagi.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <AppModal
    :open="open"
    :title="title"
    description="Data supplier beserta kategori pajak yang dipakai pada batch pembelian berikutnya."
    :dismissible="!submitting"
    @close="emit('close')"
  >
    <form :id="formId" class="space-y-4" novalidate @submit.prevent="submit">
      <InlineAlert :message="formError" />

      <div>
        <label :for="`${formId}-name`" class="label">
          Nama Supplier <span class="text-rose-500">*</span>
        </label>
        <input
          :id="`${formId}-name`"
          v-model="form.name"
          type="text"
          class="input"
          placeholder="PT Frozen Nusantara"
          maxlength="150"
          :disabled="submitting"
        />
        <p v-if="errors.name" class="mt-1 text-xs text-rose-600">{{ errors.name }}</p>
      </div>

      <div>
        <label :for="`${formId}-tax`" class="label">
          Kategori Pajak <span class="text-rose-500">*</span>
        </label>
        <select
          :id="`${formId}-tax`"
          v-model="form.tax_category"
          class="input"
          :disabled="submitting"
        >
          <option value="PAJAK">PAJAK</option>
          <option value="NON_PAJAK">NON_PAJAK</option>
        </select>
        <p v-if="errors.tax_category" class="mt-1 text-xs text-rose-600">
          {{ errors.tax_category }}
        </p>
        <p class="mt-1 text-xs text-slate-400">
          Perubahan kategori pajak hanya berlaku untuk batch pembelian berikutnya.
        </p>
      </div>

      <div>
        <label :for="`${formId}-address`" class="label">Alamat</label>
        <textarea
          :id="`${formId}-address`"
          v-model="form.address"
          rows="3"
          class="input resize-y"
          maxlength="1000"
          placeholder="Jl. Raya Bekasi No. 10"
          :disabled="submitting"
        />
        <p v-if="errors.address" class="mt-1 text-xs text-rose-600">{{ errors.address }}</p>
      </div>

      <label class="flex items-start gap-3 rounded-lg border border-slate-200 p-3">
        <input
          v-model="form.is_active"
          type="checkbox"
          class="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
          :disabled="submitting"
        />
        <span>
          <span class="block text-sm font-medium text-slate-700">Supplier aktif</span>
          <span class="mt-0.5 block text-xs text-slate-500">
            Supplier nonaktif tidak dapat dipilih pada transaksi baru.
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
      <button type="submit" :form="formId" class="btn btn-primary" :disabled="submitting">
        <Loader2 v-if="submitting" class="h-4 w-4 animate-spin" />
        {{ isEdit ? 'Simpan Perubahan' : 'Tambah Supplier' }}
      </button>
    </template>
  </AppModal>
</template>
