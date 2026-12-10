<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { Loader2 } from '@lucide/vue'
import AppModal from '@/components/common/AppModal.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import { ApiError } from '@/api/errors'
import { createMarketer, updateMarketer } from '@/api/endpoints/master'
import type { Marketer, MarketerCreateRequest } from '@/api/types/master'
import { useFormErrors } from '@/composables/useFormErrors'
import { useToastStore } from '@/stores/toast'

const props = defineProps<{
  open: boolean
  marketer?: Marketer | null
}>()

const emit = defineEmits<{ close: []; saved: [] }>()

const toast = useToastStore()
const { errors, reset: resetErrors, set: setError, hasErrors } = useFormErrors()

const formId = 'marketer-form'
const submitting = ref(false)
const formError = ref<string | null>(null)

const form = reactive({
  area_name: '',
  is_active: true,
})

const isEdit = computed(() => Boolean(props.marketer))
const title = computed(() => (isEdit.value ? 'Ubah Pemasar' : 'Tambah Pemasar'))

function resetForm(): void {
  Object.assign(form, {
    area_name: props.marketer?.area_name ?? '',
    is_active: props.marketer?.is_active ?? true,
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

  const areaName = form.area_name.trim()
  if (!areaName) setError('area_name', 'Nama area wajib diisi.')
  else if (areaName.length > 100) setError('area_name', 'Nama area maksimal 100 karakter.')

  return !hasErrors()
}

async function submit(): Promise<void> {
  if (submitting.value || !validate()) return

  const payload: MarketerCreateRequest = {
    area_name: form.area_name.trim(),
    is_active: form.is_active,
  }

  submitting.value = true
  formError.value = null

  try {
    if (props.marketer) {
      await updateMarketer(props.marketer.id, payload)
      toast.success('Pemasar diperbarui', `${payload.area_name} berhasil disimpan.`)
    } else {
      await createMarketer(payload)
      toast.success('Pemasar ditambahkan', `${payload.area_name} berhasil dibuat.`)
    }
    emit('saved')
  } catch (caught) {
    formError.value =
      caught instanceof ApiError
        ? caught.message
        : 'Gagal menyimpan pemasar. Silakan coba lagi.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <AppModal
    :open="open"
    :title="title"
    description="Area pemasar dipakai sebagai penanggung jawab pelanggan dan nota penjualan."
    size="sm"
    :dismissible="!submitting"
    @close="emit('close')"
  >
    <form :id="formId" class="space-y-4" novalidate @submit.prevent="submit">
      <InlineAlert :message="formError" />

      <div>
        <label :for="`${formId}-area`" class="label">
          Nama Area <span class="text-rose-500">*</span>
        </label>
        <input
          :id="`${formId}-area`"
          v-model="form.area_name"
          type="text"
          class="input"
          placeholder="Bekasi Timur"
          maxlength="100"
          :disabled="submitting"
        />
        <p v-if="errors.area_name" class="mt-1 text-xs text-rose-600">
          {{ errors.area_name }}
        </p>
        <p class="mt-1 text-xs text-slate-400">Nama area harus unik.</p>
      </div>

      <label class="flex items-start gap-3 rounded-lg border border-slate-200 p-3">
        <input
          v-model="form.is_active"
          type="checkbox"
          class="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
          :disabled="submitting"
        />
        <span>
          <span class="block text-sm font-medium text-slate-700">Pemasar aktif</span>
          <span class="mt-0.5 block text-xs text-slate-500">
            Pemasar nonaktif tidak dapat dipilih untuk pelanggan baru.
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
        {{ isEdit ? 'Simpan Perubahan' : 'Tambah Pemasar' }}
      </button>
    </template>
  </AppModal>
</template>
