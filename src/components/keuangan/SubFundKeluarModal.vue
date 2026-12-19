<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import { Loader2 } from '@lucide/vue'
import AppModal from '@/components/common/AppModal.vue'
import CurrencyInput from '@/components/common/CurrencyInput.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import NegativeBalanceNotice from './NegativeBalanceNotice.vue'
import { ApiError } from '@/api/errors'
import { createSubFundKeluar } from '@/api/endpoints/centralFund'
import type { CentralMutationActionData, SubFundData } from '@/api/types/centralFund'
import { useFormErrors } from '@/composables/useFormErrors'
import { useToastStore } from '@/stores/toast'
import { todayDateString } from '@/utils/date'
import { formatRupiah } from '@/utils/format'

const props = defineProps<{
  open: boolean
  subFund: SubFundData | null
}>()

const emit = defineEmits<{
  close: []
  saved: [data: CentralMutationActionData]
}>()

const toast = useToastStore()
const { errors, reset: resetErrors, set: setError, hasErrors } = useFormErrors()

const formId = 'sub-fund-keluar-form'
const submitting = ref(false)
const formError = ref<string | null>(null)
const negativeWarning = ref<string | null>(null)

const form = reactive({
  tanggal: todayDateString(),
  nominal: null as number | null,
  keterangan: '',
})

watch(
  () => props.open,
  (open) => {
    if (!open) return
    Object.assign(form, {
      tanggal: todayDateString(),
      nominal: null,
      keterangan: '',
    })
    resetErrors()
    formError.value = null
    negativeWarning.value = null
  },
  { immediate: true },
)

watch(
  () => [form.tanggal, form.nominal, form.keterangan],
  () => {
    formError.value = null
    negativeWarning.value = null
  },
)

function validate(): boolean {
  resetErrors()

  if (props.subFund && !props.subFund.is_active) {
    setError('subFund', 'Sub-dana nonaktif tidak dapat digunakan untuk kas keluar.')
  }

  if (!form.tanggal) setError('tanggal', 'Tanggal wajib diisi.')
  else if (!/^\d{4}-\d{2}-\d{2}$/.test(form.tanggal)) {
    setError('tanggal', 'Format tanggal harus YYYY-MM-DD.')
  }

  const amount = Number(form.nominal ?? NaN)
  if (form.nominal === null || !Number.isFinite(amount) || amount <= 0) {
    setError('nominal', 'Nominal harus lebih dari 0.')
  }

  const notes = form.keterangan.trim()
  if (!notes) setError('keterangan', 'Keterangan wajib diisi.')
  else if (notes.length > 1000) {
    setError('keterangan', 'Keterangan maksimal 1000 karakter.')
  }

  return !hasErrors()
}

async function submit(forceNegative = false): Promise<void> {
  if (submitting.value || !validate() || !props.subFund) return

  submitting.value = true
  formError.value = null

  try {
    const result = await createSubFundKeluar(props.subFund.id, {
      tanggal: form.tanggal,
      nominal: Number(form.nominal),
      keterangan: form.keterangan.trim(),
      ...(forceNegative ? { confirm_negative: true } : {}),
    })
    negativeWarning.value = null
    toast.success(
      'Kas keluar sub-dana tersimpan',
      `${result.transaction_number ?? 'Mutasi'} sebesar ${formatRupiah(result.amount ?? Number(form.nominal))}.`,
    )
    emit('saved', result)
    emit('close')
  } catch (caught) {
    if (caught instanceof ApiError && caught.code === 'NEGATIVE_BALANCE_WARNING') {
      negativeWarning.value =
        caught.message ||
        'Kas keluar ini membuat saldo sub-dana menjadi minus. Konfirmasi untuk melanjutkan.'
      return
    }
    formError.value =
      caught instanceof ApiError
        ? caught.message
        : 'Gagal menyimpan kas keluar sub-dana. Silakan coba lagi.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <AppModal
    :open="open"
    title="Kas Keluar Sub-Dana"
    :description="`Catat pengeluaran langsung dari ${subFund?.nama ?? 'sub-dana'}. Saldo sub-dana akan berkurang.`"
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

      <div v-if="subFund" class="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <p class="font-semibold text-slate-800">{{ subFund.nama }}</p>
          <span
            class="badge ring-1 ring-inset"
            :class="
              subFund.is_active
                ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                : 'bg-slate-100 text-slate-500 ring-slate-200'
            "
          >
            {{ subFund.is_active ? 'Aktif' : 'Nonaktif' }}
          </span>
        </div>
        <p class="mt-1 text-xs text-slate-500">
          Saldo saat ini:
          <span
            class="font-semibold tabular-nums"
            :class="subFund.saldo_minus || Number(subFund.saldo) < 0 ? 'text-rose-700' : 'text-slate-700'"
          >
            {{ formatRupiah(subFund.saldo) }}
          </span>
        </p>
      </div>

      <div class="grid gap-4 sm:grid-cols-2">
        <div>
          <label :for="`${formId}-tanggal`" class="label">
            Tanggal <span class="text-rose-500">*</span>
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
          <label :for="`${formId}-nominal`" class="label">
            Nominal <span class="text-rose-500">*</span>
          </label>
          <CurrencyInput
            :id="`${formId}-nominal`"
            v-model="form.nominal"
            :disabled="submitting"
          />
          <p v-if="errors.nominal" class="mt-1 text-xs text-rose-600">{{ errors.nominal }}</p>
          <p
            v-if="subFund && form.nominal && Number(form.nominal) > Number(subFund.saldo)"
            class="mt-1 text-xs font-medium text-amber-600"
          >
            Nominal melebihi saldo sub-dana; akan dikonfirmasi bila saldo menjadi minus.
          </p>
        </div>
      </div>

      <div>
        <label :for="`${formId}-keterangan`" class="label">
          Keterangan <span class="text-rose-500">*</span>
        </label>
        <textarea
          :id="`${formId}-keterangan`"
          v-model="form.keterangan"
          rows="3"
          maxlength="1000"
          class="input resize-y"
          placeholder="Contoh: Pembelian ATK dari Dana Operasional"
          :disabled="submitting"
        />
        <div class="mt-1 flex items-center justify-between text-xs">
          <span v-if="errors.keterangan" class="text-rose-600">{{ errors.keterangan }}</span>
          <span v-else class="text-slate-400">Wajib diisi, maksimal 1000 karakter.</span>
          <span class="tabular-nums text-slate-400">{{ form.keterangan.length }}/1000</span>
        </div>
      </div>

      <p v-if="errors.subFund" class="text-xs text-rose-600">{{ errors.subFund }}</p>
    </form>

    <template #footer>
      <button type="button" class="btn btn-secondary" :disabled="submitting" @click="emit('close')">
        Batal
      </button>
      <button
        type="submit"
        :form="formId"
        class="btn btn-primary"
        :disabled="submitting || !subFund?.is_active"
      >
        <Loader2 v-if="submitting" class="h-4 w-4 animate-spin" />
        Simpan Kas Keluar
      </button>
    </template>
  </AppModal>
</template>
