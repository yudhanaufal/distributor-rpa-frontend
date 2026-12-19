<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { Loader2 } from '@lucide/vue'
import AppModal from '@/components/common/AppModal.vue'
import CurrencyInput from '@/components/common/CurrencyInput.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import NegativeBalanceNotice from './NegativeBalanceNotice.vue'
import { ApiError } from '@/api/errors'
import { listSubFunds } from '@/api/endpoints/centralFund'
import { payInventoryInstallment } from '@/api/endpoints/inventaris'
import type { InstallmentActionData, InventoryItemData } from '@/api/types/asset'
import type { SubFundData } from '@/api/types/centralFund'
import { useFormErrors } from '@/composables/useFormErrors'
import { useToastStore } from '@/stores/toast'
import { todayDateString } from '@/utils/date'
import { formatRupiah } from '@/utils/format'

const props = defineProps<{
  open: boolean
  item: InventoryItemData | null
}>()

const emit = defineEmits<{ close: []; saved: [data: InstallmentActionData] }>()

const toast = useToastStore()
const { errors, reset: resetErrors, set: setError, hasErrors } = useFormErrors()

const formId = 'angsuran-form'
const submitting = ref(false)
const formError = ref<string | null>(null)
const negativeWarning = ref<string | null>(null)

const subFunds = ref<SubFundData[]>([])
const loadingSubFunds = ref(false)

const form = reactive({
  tanggal: todayDateString(),
  nominal_bayar: null as number | null,
  sumber_dana_id: '',
  keterangan: '',
})

const selectedFund = computed(
  () => subFunds.value.find((fund) => fund.id === form.sumber_dana_id) ?? null,
)

async function loadSubFunds(): Promise<void> {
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
    if (!open) return
    Object.assign(form, {
      tanggal: todayDateString(),
      nominal_bayar: null,
      sumber_dana_id: '',
      keterangan: '',
    })
    resetErrors()
    formError.value = null
    negativeWarning.value = null
    void loadSubFunds()
  },
  { immediate: true },
)

watch(
  () => [form.tanggal, form.nominal_bayar, form.sumber_dana_id, form.keterangan],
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

  const remaining = Number(props.item?.sisa_kurang_bayar ?? 0)
  const amount = Number(form.nominal_bayar ?? NaN)
  if (form.nominal_bayar === null || !Number.isFinite(amount) || amount <= 0) {
    setError('nominal_bayar', 'Nominal bayar harus lebih dari 0.')
  } else if (props.item && amount > remaining) {
    setError(
      'nominal_bayar',
      `Nominal bayar tidak boleh melebihi sisa kurang bayar (${formatRupiah(remaining)}).`,
    )
  }

  if (!form.sumber_dana_id) {
    setError('sumber_dana_id', 'Sub-dana sumber dana wajib dipilih.')
  }

  if (form.keterangan.trim().length > 1000) {
    setError('keterangan', 'Keterangan maksimal 1000 karakter.')
  }

  return !hasErrors()
}

async function submit(forceNegative = false): Promise<void> {
  if (submitting.value || !validate() || !props.item) return

  submitting.value = true
  formError.value = null

  try {
    const notes = form.keterangan.trim()
    const result = await payInventoryInstallment(props.item.id, {
      tanggal: form.tanggal,
      nominal_bayar: Number(form.nominal_bayar),
      sumber_dana_id: form.sumber_dana_id,
      ...(notes ? { keterangan: notes } : {}),
      ...(forceNegative ? { confirm_negative: true } : {}),
    })
    const nomor = result.angsuran.nomor_angsuran
    toast.success(
      'Pembayaran angsuran tersimpan',
      `${nomor ? `${nomor} · ` : ''}${formatRupiah(result.angsuran.nominal_bayar)} dari ${result.angsuran.sumber_dana?.nama ?? 'sub-dana'} · sisa ${formatRupiah(result.barang.sisa_kurang_bayar)}.`,
    )
    negativeWarning.value = null
    emit('saved', result)
    emit('close')
  } catch (caught) {
    if (caught instanceof ApiError && caught.code === 'NEGATIVE_BALANCE_WARNING') {
      negativeWarning.value =
        caught.message ||
        'Saldo sub-dana sumber dana akan menjadi minus. Konfirmasi untuk tetap menyimpan.'
      return
    }
    formError.value =
      caught instanceof ApiError
        ? caught.message
        : 'Gagal menyimpan pembayaran angsuran. Silakan coba lagi.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <AppModal
    :open="open"
    title="Bayar Angsuran Inventaris"
    description="Pembayaran angsuran mengurangi saldo sub-dana aktif yang dipilih."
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

      <div v-if="item" class="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm sm:grid-cols-3">
        <div class="sm:col-span-3">
          <p class="font-medium text-slate-800">{{ item.nama_barang }}</p>
        </div>
        <div>
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Nominal</p>
          <p class="mt-0.5 tabular-nums text-slate-700">{{ formatRupiah(item.nominal_barang) }}</p>
        </div>
        <div>
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Total Dibayar
          </p>
          <p class="mt-0.5 tabular-nums text-slate-700">{{ formatRupiah(item.total_dibayar) }}</p>
        </div>
        <div>
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Sisa Kurang Bayar
          </p>
          <p class="mt-0.5 font-semibold tabular-nums text-amber-700">
            {{ formatRupiah(item.sisa_kurang_bayar) }}
          </p>
        </div>
      </div>

      <div class="grid gap-4 sm:grid-cols-2">
        <div>
          <label :for="`${formId}-tanggal`" class="label">
            Tanggal Pembayaran <span class="text-rose-500">*</span>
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
            Nominal Bayar <span class="text-rose-500">*</span>
          </label>
          <CurrencyInput
            :id="`${formId}-nominal`"
            v-model="form.nominal_bayar"
            :disabled="submitting"
          />
          <p v-if="errors.nominal_bayar" class="mt-1 text-xs text-rose-600">
            {{ errors.nominal_bayar }}
          </p>
        </div>
      </div>

      <div>
        <label :for="`${formId}-sumber`" class="label">
          Sumber Dana (Sub-Dana Aktif) <span class="text-rose-500">*</span>
        </label>
        <select
          :id="`${formId}-sumber`"
          v-model="form.sumber_dana_id"
          class="input"
          :disabled="submitting || loadingSubFunds"
        >
          <option value="" disabled>
            {{ loadingSubFunds ? 'Memuat sub-dana…' : 'Pilih sub-dana sumber dana' }}
          </option>
          <option v-for="fund in subFunds" :key="fund.id" :value="fund.id">
            {{ fund.nama }} · {{ formatRupiah(fund.saldo) }}
          </option>
        </select>
        <p v-if="errors.sumber_dana_id" class="mt-1 text-xs text-rose-600">
          {{ errors.sumber_dana_id }}
        </p>
        <p v-else-if="!loadingSubFunds && !subFunds.length" class="mt-1 text-xs text-rose-600">
          Belum ada sub-dana aktif. Tambahkan sub-dana terlebih dahulu.
        </p>
        <p v-else-if="selectedFund" class="mt-1 text-xs text-slate-400">
          Saldo sub-dana terpilih:
          <span
            class="tabular-nums"
            :class="Number(selectedFund.saldo) < Number(form.nominal_bayar ?? 0) ? 'font-semibold text-amber-600' : ''"
          >
            {{ formatRupiah(selectedFund.saldo) }}
          </span>
        </p>
      </div>

      <div>
        <label :for="`${formId}-keterangan`" class="label">
          Keterangan <span class="font-normal text-slate-400">(opsional)</span>
        </label>
        <textarea
          :id="`${formId}-keterangan`"
          v-model="form.keterangan"
          rows="3"
          maxlength="1000"
          class="input resize-y"
          placeholder="Contoh: Angsuran ke-1"
          :disabled="submitting"
        />
        <div class="mt-1 flex items-center justify-between text-xs">
          <span v-if="errors.keterangan" class="text-rose-600">{{ errors.keterangan }}</span>
          <span v-else class="text-slate-400">Maksimal 1000 karakter.</span>
          <span class="tabular-nums text-slate-400">{{ form.keterangan.length }}/1000</span>
        </div>
      </div>
    </form>

    <template #footer>
      <button type="button" class="btn btn-secondary" :disabled="submitting" @click="emit('close')">
        Batal
      </button>
      <button type="submit" :form="formId" class="btn btn-primary" :disabled="submitting">
        <Loader2 v-if="submitting" class="h-4 w-4 animate-spin" />
        Simpan Pembayaran
      </button>
    </template>
  </AppModal>
</template>
