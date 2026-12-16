<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { Loader2 } from '@lucide/vue'
import { RouterLink } from 'vue-router'
import AppModal from '@/components/common/AppModal.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import { ApiError } from '@/api/errors'
import { createCustomer, updateCustomer } from '@/api/endpoints/master'
import type {
  Customer,
  CustomerCreateRequest,
  CustomerUpdateRequest,
  Marketer,
} from '@/api/types/master'
import { useFormErrors } from '@/composables/useFormErrors'
import { useToastStore } from '@/stores/toast'

const props = withDefaults(
  defineProps<{
    open: boolean
    customer?: Customer | null
    marketers?: Marketer[]
  }>(),
  {
    customer: null,
    marketers: () => [],
  },
)

const emit = defineEmits<{ close: []; saved: [] }>()

const toast = useToastStore()
const { errors, reset: resetErrors, set: setError, hasErrors } = useFormErrors()

const formId = 'customer-form'
const submitting = ref(false)
const formError = ref<string | null>(null)

const form = reactive({
  name: '',
  nik: '',
  marketer_id: '',
  phone: '',
  address: '',
  notes: '',
  is_active: true,
})

const isEdit = computed(() => Boolean(props.customer))
const title = computed(() => (isEdit.value ? 'Ubah Pelanggan' : 'Tambah Pelanggan'))
const isWalkIn = computed(() => Boolean(props.customer?.is_walk_in_default))

/** Hanya pemasar aktif; pemasar lama yang sudah nonaktif tetap ditampilkan. */
const marketerOptions = computed<Marketer[]>(() => {
  const active = props.marketers.filter((marketer) => marketer.is_active)
  const customer = props.customer

  if (customer && !active.some((marketer) => marketer.id === customer.marketer_id)) {
    return [
      {
        id: customer.marketer_id,
        area_name: customer.marketer_name ?? 'Pemasar saat ini',
        is_active: false,
      },
      ...active,
    ]
  }

  return active
})

function resetForm(): void {
  const customer = props.customer
  const singleActive =
    marketerOptions.value.length === 1 ? marketerOptions.value[0].id : ''

  Object.assign(form, {
    name: customer?.name ?? '',
    nik: customer?.nik ?? '',
    marketer_id: customer?.marketer_id ?? singleActive,
    phone: customer?.phone ?? '',
    address: customer?.address ?? '',
    notes: customer?.notes ?? '',
    is_active: customer?.is_active ?? true,
  })

  if (customer?.is_walk_in_default) form.is_active = true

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

function onNikInput(event: Event): void {
  const input = event.target as HTMLInputElement
  const digits = input.value.replace(/\D/g, '').slice(0, 16)
  form.nik = digits
  input.value = digits
}

function validate(): boolean {
  resetErrors()

  const name = form.name.trim()
  if (!name) setError('name', 'Nama pelanggan wajib diisi.')
  else if (name.length > 150) setError('name', 'Nama maksimal 150 karakter.')

  const nik = form.nik.trim()
  if (nik && !/^\d{16}$/.test(nik)) {
    setError('nik', 'NIK harus 16 digit angka.')
  }

  if (!form.marketer_id) setError('marketer_id', 'Pemasar wajib dipilih.')

  if (form.phone.trim().length > 30) setError('phone', 'Telepon maksimal 30 karakter.')
  if (form.address.trim().length > 1000) {
    setError('address', 'Alamat maksimal 1000 karakter.')
  }
  if (form.notes.trim().length > 2000) setError('notes', 'Catatan maksimal 2000 karakter.')

  return !hasErrors()
}

async function submit(): Promise<void> {
  if (submitting.value || !validate()) return

  submitting.value = true
  formError.value = null

  const payload: CustomerUpdateRequest = {
    name: form.name.trim(),
    nik: form.nik.trim(),
    phone: form.phone.trim(),
    address: form.address.trim(),
    notes: form.notes.trim(),
    is_active: isWalkIn.value ? true : form.is_active,
  }

  try {
    if (props.customer) {
      // marketer_id hanya dikirim bila berubah; menghindari validasi ulang
      // pemasar lama yang mungkin sudah nonaktif.
      if (form.marketer_id !== props.customer.marketer_id) {
        payload.marketer_id = form.marketer_id
      }
      await updateCustomer(props.customer.id, payload)
      toast.success('Pelanggan diperbarui', `${payload.name} berhasil disimpan.`)
    } else {
      const createPayload: CustomerCreateRequest = {
        ...payload,
        name: payload.name as string,
        marketer_id: form.marketer_id,
      }
      await createCustomer(createPayload)
      toast.success('Pelanggan ditambahkan', `${payload.name} berhasil dibuat.`)
    }
    emit('saved')
  } catch (caught) {
    formError.value =
      caught instanceof ApiError
        ? caught.message
        : 'Gagal menyimpan pelanggan. Silakan coba lagi.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <AppModal
    :open="open"
    :title="title"
    description="Data pelanggan beserta pemasar/area penanggung jawab."
    size="lg"
    :dismissible="!submitting"
    @close="emit('close')"
  >
    <form :id="formId" class="space-y-4" novalidate @submit.prevent="submit">
      <InlineAlert :message="formError" />

      <InlineAlert
        v-if="isWalkIn"
        tone="info"
        message="Pelanggan Biasa adalah data bawaan sistem dan tidak dapat dinonaktifkan."
      />

      <InlineAlert
        v-if="!marketerOptions.length"
        tone="info"
        message="Belum ada pemasar aktif. Tambahkan pemasar terlebih dahulu sebelum membuat pelanggan."
      />

      <div class="grid gap-4 sm:grid-cols-2">
        <div>
          <label :for="`${formId}-name`" class="label">
            Nama Pelanggan <span class="text-rose-500">*</span>
          </label>
          <input
            :id="`${formId}-name`"
            v-model="form.name"
            type="text"
            class="input"
            placeholder="Toko Sumber Rejeki"
            maxlength="150"
            :disabled="submitting"
          />
          <p v-if="errors.name" class="mt-1 text-xs text-rose-600">{{ errors.name }}</p>
        </div>

        <div>
          <label :for="`${formId}-marketer`" class="label">
            Pemasar / Area <span class="text-rose-500">*</span>
          </label>
          <select
            :id="`${formId}-marketer`"
            v-model="form.marketer_id"
            class="input"
            :disabled="submitting || !marketerOptions.length"
          >
            <option value="" disabled>Pilih pemasar</option>
            <option v-for="marketer in marketerOptions" :key="marketer.id" :value="marketer.id">
              {{ marketer.area_name }}{{ marketer.is_active ? '' : ' (nonaktif)' }}
            </option>
          </select>
          <p v-if="errors.marketer_id" class="mt-1 text-xs text-rose-600">
            {{ errors.marketer_id }}
          </p>
          <RouterLink
            v-if="!marketerOptions.length"
            to="/master/pemasar"
            class="mt-1 inline-block text-xs font-medium text-brand-600 hover:text-brand-700"
            @click="emit('close')"
          >
            Buka master pemasar →
          </RouterLink>
        </div>
      </div>

      <div>
        <label :for="`${formId}-nik`" class="label">NIK</label>
        <input
          :id="`${formId}-nik`"
          :value="form.nik"
          type="text"
          inputmode="numeric"
          class="input font-mono"
          placeholder="16 digit angka"
          maxlength="16"
          autocomplete="off"
          :disabled="submitting"
          @input="onNikInput"
        />
        <p v-if="errors.nik" class="mt-1 text-xs text-rose-600">{{ errors.nik }}</p>
        <p v-else class="mt-1 text-xs text-slate-400">
          Opsional. Harus 16 digit angka dan unik antar pelanggan.
        </p>
      </div>

      <div>
        <label :for="`${formId}-phone`" class="label">Telepon</label>
        <input
          :id="`${formId}-phone`"
          v-model="form.phone"
          type="tel"
          class="input"
          placeholder="081234567890"
          maxlength="30"
          :disabled="submitting"
        />
        <p v-if="errors.phone" class="mt-1 text-xs text-rose-600">{{ errors.phone }}</p>
      </div>

      <div>
        <label :for="`${formId}-address`" class="label">Alamat</label>
        <textarea
          :id="`${formId}-address`"
          v-model="form.address"
          rows="2"
          class="input resize-y"
          maxlength="1000"
          placeholder="Jl. Merdeka No. 5"
          :disabled="submitting"
        />
        <p v-if="errors.address" class="mt-1 text-xs text-rose-600">{{ errors.address }}</p>
      </div>

      <div>
        <label :for="`${formId}-notes`" class="label">Catatan</label>
        <textarea
          :id="`${formId}-notes`"
          v-model="form.notes"
          rows="2"
          class="input resize-y"
          maxlength="2000"
          placeholder="Pelanggan langganan"
          :disabled="submitting"
        />
        <p v-if="errors.notes" class="mt-1 text-xs text-rose-600">{{ errors.notes }}</p>
      </div>

      <label class="flex items-start gap-3 rounded-lg border border-slate-200 p-3">
        <input
          v-model="form.is_active"
          type="checkbox"
          class="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
          :disabled="submitting || isWalkIn"
        />
        <span>
          <span class="block text-sm font-medium text-slate-700">Pelanggan aktif</span>
          <span class="mt-0.5 block text-xs text-slate-500">
            Pelanggan nonaktif tidak dapat dipilih pada transaksi baru.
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
        {{ isEdit ? 'Simpan Perubahan' : 'Tambah Pelanggan' }}
      </button>
    </template>
  </AppModal>
</template>
