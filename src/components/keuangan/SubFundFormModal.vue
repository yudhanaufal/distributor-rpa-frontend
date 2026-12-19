<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { Loader2 } from '@lucide/vue'
import AppModal from '@/components/common/AppModal.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import { ApiError } from '@/api/errors'
import { createSubFund, updateSubFund } from '@/api/endpoints/centralFund'
import type { SubFundData, SubFundJenis, UpdateSubFundRequest } from '@/api/types/centralFund'
import { SUB_FUND_JENIS_LIST, subFundJenisLabel } from '@/utils/centralFund'
import { useFormErrors } from '@/composables/useFormErrors'
import { useToastStore } from '@/stores/toast'

const props = defineProps<{
  open: boolean
  subFund?: SubFundData | null
}>()

const emit = defineEmits<{ close: []; saved: [data: SubFundData] }>()

const toast = useToastStore()
const { errors, reset: resetErrors, set: setError, hasErrors } = useFormErrors()

const formId = 'sub-fund-form'
const submitting = ref(false)
const formError = ref<string | null>(null)

const form = reactive({
  nama: '',
  jenis: 'LAINNYA' as SubFundJenis,
  is_active: true,
})

const isEdit = computed(() => Boolean(props.subFund))
const title = computed(() => (isEdit.value ? 'Ubah Sub-Dana' : 'Tambah Sub-Dana'))

function resetForm(): void {
  Object.assign(form, {
    nama: props.subFund?.nama ?? '',
    jenis: props.subFund?.jenis ?? 'LAINNYA',
    is_active: props.subFund?.is_active ?? true,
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
  const nama = form.nama.trim()
  if (!nama) setError('nama', 'Nama sub-dana wajib diisi.')
  else if (nama.length > 100) setError('nama', 'Nama sub-dana maksimal 100 karakter.')

  if (!SUB_FUND_JENIS_LIST.includes(form.jenis)) {
    setError('jenis', 'Jenis sub-dana wajib dipilih.')
  }
  return !hasErrors()
}

async function submit(): Promise<void> {
  if (submitting.value || !validate()) return

  const nama = form.nama.trim()
  submitting.value = true
  formError.value = null

  try {
    let saved: SubFundData
    if (props.subFund) {
      const payload: UpdateSubFundRequest = {
        nama,
        jenis: form.jenis,
        is_active: form.is_active,
      }
      saved = await updateSubFund(props.subFund.id, payload)
      toast.success('Sub-dana diperbarui', `${saved.nama} berhasil disimpan.`)
    } else {
      saved = await createSubFund({ nama, jenis: form.jenis })
      toast.success(
        'Sub-dana ditambahkan',
        `${saved.nama} dibuat dengan saldo awal ${saved.saldo ?? 0}.`,
      )
    }
    emit('saved', saved)
    emit('close')
  } catch (caught) {
    formError.value =
      caught instanceof ApiError ? caught.message : 'Gagal menyimpan sub-dana. Silakan coba lagi.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <AppModal
    :open="open"
    :title="title"
    description="Master sub-dana untuk alokasi dana pusat, pinjaman antar sub-dana, dan sumber dana angsuran inventaris."
    :dismissible="!submitting"
    @close="emit('close')"
  >
    <form :id="formId" class="space-y-4" novalidate @submit.prevent="submit">
      <InlineAlert :message="formError" />

      <div>
        <label :for="`${formId}-nama`" class="label">
          Nama Sub-Dana <span class="text-rose-500">*</span>
        </label>
        <input
          :id="`${formId}-nama`"
          v-model="form.nama"
          type="text"
          class="input"
          placeholder="Contoh: Dana Angsuran"
          maxlength="100"
          :disabled="submitting"
        />
        <p v-if="errors.nama" class="mt-1 text-xs text-rose-600">{{ errors.nama }}</p>
        <p class="mt-1 text-xs text-slate-400">
          Nama sub-dana harus unik (tidak membedakan huruf besar/kecil).
        </p>
      </div>

      <div>
        <label :for="`${formId}-jenis`" class="label">
          Jenis <span class="text-rose-500">*</span>
        </label>
        <select
          :id="`${formId}-jenis`"
          v-model="form.jenis"
          class="input"
          :disabled="submitting"
        >
          <option v-for="jenis in SUB_FUND_JENIS_LIST" :key="jenis" :value="jenis">
            {{ subFundJenisLabel(jenis) }}
          </option>
        </select>
        <p v-if="errors.jenis" class="mt-1 text-xs text-rose-600">{{ errors.jenis }}</p>
      </div>

      <div v-if="!isEdit" class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-500">
        Saldo awal sub-dana baru otomatis 0. Saldo hanya berubah melalui mutasi pusat, pinjaman,
        atau pembayaran angsuran inventaris.
      </div>

      <label v-if="isEdit" class="flex items-start gap-3 rounded-lg border border-slate-200 p-3">
        <input
          v-model="form.is_active"
          type="checkbox"
          class="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
          :disabled="submitting"
        />
        <span>
          <span class="block text-sm font-medium text-slate-700">Sub-dana aktif</span>
          <span class="mt-0.5 block text-xs text-slate-500">
            Sub-dana nonaktif tidak dapat dipilih sebagai tujuan pemberian/pinjaman maupun sumber
            dana angsuran. Penonaktifan ditolak bila sub-dana masih terlibat pinjaman AKTIF.
          </span>
        </span>
      </label>
    </form>

    <template #footer>
      <button type="button" class="btn btn-secondary" :disabled="submitting" @click="emit('close')">
        Batal
      </button>
      <button type="submit" :form="formId" class="btn btn-primary" :disabled="submitting">
        <Loader2 v-if="submitting" class="h-4 w-4 animate-spin" />
        {{ isEdit ? 'Simpan Perubahan' : 'Tambah Sub-Dana' }}
      </button>
    </template>
  </AppModal>
</template>
