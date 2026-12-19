<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import { Loader2, ShieldAlert } from '@lucide/vue'
import AppModal from '@/components/common/AppModal.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import NegativeBalanceNotice from './NegativeBalanceNotice.vue'
import { ApiError } from '@/api/errors'
import { reverseCentralMutation } from '@/api/endpoints/centralFund'
import type { CentralMutationActionData, CentralMutationData } from '@/api/types/centralFund'
import { mutationFundFlow, mutationTypeLabel } from '@/utils/centralFund'
import { useFormErrors } from '@/composables/useFormErrors'
import { useToastStore } from '@/stores/toast'
import { todayDateString } from '@/utils/date'
import { formatRupiah } from '@/utils/format'

const props = defineProps<{
  open: boolean
  mutation: CentralMutationData | null
}>()

const emit = defineEmits<{
  close: []
  saved: [data: CentralMutationActionData]
}>()

const toast = useToastStore()
const { errors, reset: resetErrors, set: setError, hasErrors } = useFormErrors()

const formId = 'pembalikan-mutasi-form'
const submitting = ref(false)
const formError = ref<string | null>(null)
const negativeWarning = ref<string | null>(null)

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
    negativeWarning.value = null
  },
  { immediate: true },
)

watch(
  () => [form.tanggal, form.keterangan],
  () => {
    formError.value = null
    negativeWarning.value = null
  },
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

async function submit(forceNegative = false): Promise<void> {
  if (submitting.value || !validate() || !props.mutation) return

  submitting.value = true
  formError.value = null

  try {
    const result = await reverseCentralMutation(props.mutation.id, {
      tanggal: form.tanggal,
      keterangan: form.keterangan.trim(),
      ...(forceNegative ? { confirm_negative: true } : {}),
    })
    toast.success(
      'Mutasi berhasil dibalik',
      `${result.transaction_number ?? 'Pembalikan'} untuk ${formatRupiah(result.amount ?? 0)}.`,
    )
    emit('saved', result)
    emit('close')
  } catch (caught) {
    if (caught instanceof ApiError && caught.code === 'NEGATIVE_BALANCE_WARNING') {
      negativeWarning.value =
        caught.message ||
        'Pembalikan ini membuat saldo terkait menjadi minus. Konfirmasi untuk melanjutkan.'
      return
    }
    formError.value =
      caught instanceof ApiError ? caught.message : 'Gagal membalik mutasi pusat.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <AppModal
    :open="open"
    title="Pembalikan Mutasi Pusat"
    description="Koreksi mutasi yang salah dengan membuat baris PEMBALIKAN dan menandai mutasi asli DIBALIK."
    size="md"
    :dismissible="!submitting"
    @close="emit('close')"
  >
    <form :id="formId" class="space-y-4" novalidate @submit.prevent="submit(false)">
      <InlineAlert :message="formError" />
      <NegativeBalanceNotice
        :message="negativeWarning"
        :submitting="submitting"
        @confirm="submit(true)"
        @cancel="negativeWarning = null"
      />

      <div
        v-if="mutation"
        class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"
      >
        <div class="flex items-start gap-2">
          <ShieldAlert class="mt-0.5 h-4 w-4 shrink-0" />
          <div class="min-w-0 flex-1">
            <p class="font-semibold">
              {{ mutationTypeLabel(mutation.type) }} ·
              {{ mutation.transaction_number || mutation.id }}
            </p>
            <p class="mt-1">
              {{ mutationFundFlow(mutation) }} · {{ formatRupiah(mutation.amount) }}
            </p>
            <p class="mt-0.5 text-xs text-amber-700">
              Tanggal {{ mutation.mutation_date }}. Efek saldo mutasi asli akan dikembalikan.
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
          placeholder="Contoh: Salah input nominal keluar"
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
        Balik Mutasi
      </button>
    </template>
  </AppModal>
</template>
