<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import { Loader2, ShieldAlert } from '@lucide/vue'
import AppModal from '@/components/common/AppModal.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import { ApiError } from '@/api/errors'
import { reverseInventoryInstallment } from '@/api/endpoints/inventaris'
import type { InstallmentActionData, InstallmentData } from '@/api/types/asset'
import { useFormErrors } from '@/composables/useFormErrors'
import { useToastStore } from '@/stores/toast'
import { todayDateString } from '@/utils/date'
import { formatRupiah } from '@/utils/format'

const props = defineProps<{
  open: boolean
  installment: InstallmentData | null
}>()

const emit = defineEmits<{ close: []; saved: [data: InstallmentActionData] }>()

const toast = useToastStore()
const { errors, reset: resetErrors, set: setError, hasErrors } = useFormErrors()

const formId = 'pembalikan-angsuran-form'
const submitting = ref(false)
const formError = ref<string | null>(null)

const form = reactive({
  tanggal: todayDateString(),
  keterangan: '',
})

watch(
  () => props.open,
  (open) => {
    if (!open) return
    Object.assign(form, { tanggal: todayDateString(), keterangan: '' })
    resetErrors()
    formError.value = null
  },
  { immediate: true },
)

function validate(): boolean {
  resetErrors()

  if (!form.tanggal) setError('tanggal', 'Tanggal wajib diisi.')
  else if (!/^\d{4}-\d{2}-\d{2}$/.test(form.tanggal)) {
    setError('tanggal', 'Format tanggal harus YYYY-MM-DD.')
  }

  const reason = form.keterangan.trim()
  if (!reason) setError('keterangan', 'Alasan pembalikan wajib diisi.')
  else if (reason.length > 1000) {
    setError('keterangan', 'Alasan pembalikan maksimal 1000 karakter.')
  }

  return !hasErrors()
}

async function submit(): Promise<void> {
  if (submitting.value || !validate() || !props.installment) return

  submitting.value = true
  formError.value = null

  try {
    const result = await reverseInventoryInstallment(props.installment.id, {
      tanggal: form.tanggal,
      keterangan: form.keterangan.trim(),
    })
    const nomor = result.angsuran.nomor_angsuran
    toast.success(
      'Angsuran berhasil dibalik',
      `${nomor ? `${nomor} · ` : ''}${formatRupiah(result.angsuran.nominal_bayar)} dikembalikan ke saldo sub-dana.`,
    )
    emit('saved', result)
    emit('close')
  } catch (caught) {
    formError.value =
      caught instanceof ApiError
        ? caught.message
        : 'Gagal membalik angsuran. Silakan coba lagi.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <AppModal
    :open="open"
    title="Pembalikan Angsuran"
    description="Membuat baris pembalik, menandai angsuran asli DIBALIK, dan mengembalikan saldo sub-dana."
    :dismissible="!submitting"
    @close="emit('close')"
  >
    <form :id="formId" class="space-y-4" novalidate @submit.prevent="submit">
      <InlineAlert :message="formError" />

      <div
        v-if="installment"
        class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"
      >
        <div class="flex items-start gap-2">
          <ShieldAlert class="mt-0.5 h-4 w-4 shrink-0" />
          <div class="min-w-0 flex-1">
            <p class="font-semibold">
              Angsuran
              {{ installment.nomor_angsuran ? `${installment.nomor_angsuran} · ` : '' }}{{ installment.tanggal }} ·
              {{ formatRupiah(installment.nominal_bayar) }}
            </p>
            <p class="mt-1 text-xs">
              Sumber dana: {{ installment.sumber_dana?.nama || '—' }} · sisa setelah bayar
              {{ formatRupiah(installment.sisa_setelah_bayar) }}
            </p>
          </div>
        </div>
      </div>

      <div>
        <label :for="`${formId}-tanggal`" class="label">
          Tanggal Pembalikan <span class="text-rose-500">*</span>
        </label>
        <input
          :id="`${formId}-tanggal`"
          v-model="form.tanggal"
          type="date"
          class="input"
          :disabled="submitting"
        />
        <p v-if="errors.tanggal" class="mt-1 text-xs text-rose-600">{{ errors.tanggal }}</p>
      </div>

      <div>
        <label :for="`${formId}-keterangan`" class="label">
          Alasan Pembalikan <span class="text-rose-500">*</span>
        </label>
        <textarea
          :id="`${formId}-keterangan`"
          v-model="form.keterangan"
          rows="3"
          maxlength="1000"
          class="input resize-y"
          placeholder="Contoh: Salah input nominal angsuran"
          :disabled="submitting"
        />
        <div class="mt-1 flex items-center justify-between text-xs">
          <span v-if="errors.keterangan" class="text-rose-600">{{ errors.keterangan }}</span>
          <span v-else class="text-slate-400">Alasan wajib diisi, maksimal 1000 karakter.</span>
          <span class="tabular-nums text-slate-400">{{ form.keterangan.length }}/1000</span>
        </div>
      </div>
    </form>

    <template #footer>
      <button type="button" class="btn btn-secondary" :disabled="submitting" @click="emit('close')">
        Batal
      </button>
      <button type="submit" :form="formId" class="btn btn-danger" :disabled="submitting">
        <Loader2 v-if="submitting" class="h-4 w-4 animate-spin" />
        Balik Angsuran
      </button>
    </template>
  </AppModal>
</template>
