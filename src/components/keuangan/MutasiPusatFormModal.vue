<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { Loader2 } from '@lucide/vue'
import AppModal from '@/components/common/AppModal.vue'
import CurrencyInput from '@/components/common/CurrencyInput.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import NegativeBalanceNotice from './NegativeBalanceNotice.vue'
import { ApiError } from '@/api/errors'
import {
  createCentralKeluar,
  createCentralMasuk,
  createCentralPemberian,
  listSubFunds,
} from '@/api/endpoints/centralFund'
import type { CentralMutationActionData, SubFundData } from '@/api/types/centralFund'
import { useFormErrors } from '@/composables/useFormErrors'
import { useToastStore } from '@/stores/toast'
import { todayDateString } from '@/utils/date'
import { formatRupiah } from '@/utils/format'

export type MutasiPusatFormMode = 'masuk' | 'keluar' | 'pemberian'

const props = defineProps<{
  open: boolean
  mode: MutasiPusatFormMode
  saldoPusat?: number | null
}>()

const emit = defineEmits<{
  close: []
  saved: [data: CentralMutationActionData]
}>()

const toast = useToastStore()
const { errors, reset: resetErrors, set: setError, hasErrors } = useFormErrors()

const formId = 'mutasi-pusat-form'
const submitting = ref(false)
const formError = ref<string | null>(null)
const negativeWarning = ref<string | null>(null)

const subFunds = ref<SubFundData[]>([])
const loadingSubFunds = ref(false)

const form = reactive({
  tanggal: todayDateString(),
  sumber: '',
  nominal: null as number | null,
  keterangan: '',
  dana_tujuan_id: '',
})

const config = computed(() => {
  switch (props.mode) {
    case 'masuk':
      return {
        title: 'Input Kas Masuk',
        description: 'Catat kas masuk ke Bank Utama dan menambah Saldo Pusat.',
        submitLabel: 'Simpan Kas Masuk',
      }
    case 'keluar':
      return {
        title: 'Input Kas Keluar',
        description: 'Catat kas keluar dari Bank Utama dan mengurangi Saldo Pusat.',
        submitLabel: 'Simpan Kas Keluar',
      }
    default:
      return {
        title: 'Pemberian Dana ke Sub-Dana',
        description:
          'Pindahkan dana dari Bank Utama ke sub-dana tujuan aktif (final/hibah).',
        submitLabel: 'Simpan Pemberian',
      }
  }
})

const needsSubFunds = computed(() => props.mode === 'pemberian')
const supportsConfirmNegative = computed(() => props.mode !== 'masuk')

const targetFund = computed(
  () => subFunds.value.find((fund) => fund.id === form.dana_tujuan_id) ?? null,
)

function resetForm(): void {
  Object.assign(form, {
    tanggal: todayDateString(),
    sumber: '',
    nominal: null,
    keterangan: '',
    dana_tujuan_id: '',
  })
  resetErrors()
  formError.value = null
  negativeWarning.value = null
}

async function loadSubFunds(): Promise<void> {
  if (!needsSubFunds.value) return
  loadingSubFunds.value = true
  try {
    const response = await listSubFunds({ page: 1, limit: 100, is_active: true })
    subFunds.value = response.data
  } catch {
    subFunds.value = []
  } finally {
    loadingSubFunds.value = false
  }
}

watch(
  () => props.open,
  (open) => {
    if (open) {
      resetForm()
      void loadSubFunds()
    }
  },
  { immediate: true },
)

watch(
  () => props.mode,
  () => {
    if (props.open) resetForm()
  },
)

watch(
  () => [form.tanggal, form.sumber, form.nominal, form.keterangan, form.dana_tujuan_id],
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

  const amount = Number(form.nominal ?? NaN)
  if (form.nominal === null || !Number.isFinite(amount) || amount <= 0) {
    setError('nominal', 'Nominal harus lebih dari 0.')
  }

  const notes = form.keterangan.trim()
  if (!notes) setError('keterangan', 'Keterangan wajib diisi.')
  else if (notes.length > 1000) {
    setError('keterangan', 'Keterangan maksimal 1000 karakter.')
  }

  if (props.mode === 'masuk') {
    const source = form.sumber.trim()
    if (!source) setError('sumber', 'Sumber kas masuk wajib diisi.')
    else if (source.length > 100) {
      setError('sumber', 'Sumber kas masuk maksimal 100 karakter.')
    }
  }

  if (props.mode === 'pemberian' && !form.dana_tujuan_id) {
    setError('dana_tujuan_id', 'Sub-dana tujuan wajib dipilih.')
  }

  return !hasErrors()
}

async function submit(forceNegative = false): Promise<void> {
  if (submitting.value || !validate()) return

  const nominal = Number(form.nominal)
  const keterangan = form.keterangan.trim()
  submitting.value = true
  formError.value = null

  try {
    let result: CentralMutationActionData

    if (props.mode === 'masuk') {
      result = await createCentralMasuk({
        tanggal: form.tanggal,
        sumber: form.sumber.trim(),
        nominal,
        keterangan,
      })
    } else if (props.mode === 'keluar') {
      result = await createCentralKeluar({
        tanggal: form.tanggal,
        nominal,
        keterangan,
        ...(forceNegative ? { confirm_negative: true } : {}),
      })
    } else {
      result = await createCentralPemberian({
        tanggal: form.tanggal,
        dana_tujuan_id: form.dana_tujuan_id,
        nominal,
        keterangan,
        ...(forceNegative ? { confirm_negative: true } : {}),
      })
    }

    negativeWarning.value = null
    toast.success(
      `${config.value.title} tersimpan`,
      `${result.transaction_number ?? 'Mutasi'} sebesar ${formatRupiah(result.amount ?? nominal)}.`,
    )
    emit('saved', result)
    emit('close')
  } catch (caught) {
    if (
      supportsConfirmNegative.value &&
      caught instanceof ApiError &&
      caught.code === 'NEGATIVE_BALANCE_WARNING'
    ) {
      negativeWarning.value =
        caught.message ||
        'Transaksi ini membuat saldo terkait menjadi minus. Konfirmasi untuk melanjutkan.'
      return
    }
    formError.value =
      caught instanceof ApiError
        ? caught.message
        : 'Gagal menyimpan mutasi pusat. Silakan coba lagi.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <AppModal
    :open="open"
    :title="config.title"
    :description="config.description"
    size="lg"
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
            v-if="mode === 'keluar' && saldoPusat !== null && saldoPusat !== undefined"
            class="mt-1 text-xs text-slate-400"
          >
            Saldo Pusat saat ini:
            <span class="tabular-nums">{{ formatRupiah(saldoPusat) }}</span>
          </p>
        </div>
      </div>

      <div v-if="mode === 'masuk'">
        <label :for="`${formId}-sumber`" class="label">
          Sumber Kas Masuk <span class="text-rose-500">*</span>
        </label>
        <input
          :id="`${formId}-sumber`"
          v-model="form.sumber"
          type="text"
          class="input"
          placeholder="Contoh: Setoran Produksi"
          maxlength="100"
          :disabled="submitting"
        />
        <p v-if="errors.sumber" class="mt-1 text-xs text-rose-600">{{ errors.sumber }}</p>
        <p v-else class="mt-1 text-xs text-slate-400">
          Teks bebas, wajib diisi, maksimal 100 karakter.
        </p>
      </div>

      <div v-if="needsSubFunds" class="space-y-3">
        <InlineAlert
          v-if="!loadingSubFunds && !subFunds.length"
          tone="info"
          message="Belum ada sub-dana aktif. Tambahkan sub-dana terlebih dahulu di menu Sub-Dana."
        />

        <div>
          <label :for="`${formId}-tujuan`" class="label">
            Sub-Dana Tujuan <span class="text-rose-500">*</span>
          </label>
          <select
            :id="`${formId}-tujuan`"
            v-model="form.dana_tujuan_id"
            class="input"
            :disabled="submitting || loadingSubFunds"
          >
            <option value="" disabled>
              {{ loadingSubFunds ? 'Memuat sub-dana…' : 'Pilih sub-dana tujuan' }}
            </option>
            <option v-for="fund in subFunds" :key="fund.id" :value="fund.id">
              {{ fund.nama }} · {{ formatRupiah(fund.saldo) }}
            </option>
          </select>
          <p v-if="errors.dana_tujuan_id" class="mt-1 text-xs text-rose-600">
            {{ errors.dana_tujuan_id }}
          </p>
          <p v-if="targetFund" class="mt-1 text-xs text-slate-400">
            Saldo tujuan:
            <span class="tabular-nums">{{ formatRupiah(targetFund.saldo) }}</span>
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
          placeholder="Tuliskan keterangan mutasi"
          :disabled="submitting"
        />
        <div class="mt-1 flex items-center justify-between text-xs">
          <span v-if="errors.keterangan" class="text-rose-600">{{ errors.keterangan }}</span>
          <span v-else class="text-slate-400">Wajib diisi, maksimal 1000 karakter.</span>
          <span class="tabular-nums text-slate-400">{{ form.keterangan.length }}/1000</span>
        </div>
      </div>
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
        {{ config.submitLabel }}
      </button>
    </template>
  </AppModal>
</template>
