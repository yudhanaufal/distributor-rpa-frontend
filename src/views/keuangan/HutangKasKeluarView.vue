<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { Ban, Info, Loader2, RefreshCw } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import CurrencyInput from '@/components/common/CurrencyInput.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import CancelReasonModal from '@/components/common/CancelReasonModal.vue'
import { ApiError } from '@/api/errors'
import { listCashSources, listSuppliers } from '@/api/endpoints/master'
import {
  cancelPayablePayment,
  createPayablePayment,
  getActivePayables,
} from '@/api/endpoints/finance'
import type { CashSource, Supplier } from '@/api/types/master'
import type { PayableBill, PayablePaymentData } from '@/api/types/finance'
import { useFormErrors } from '@/composables/useFormErrors'
import { usePermission } from '@/composables/usePermission'
import { useFinanceStore } from '@/stores/finance'
import { useToastStore } from '@/stores/toast'
import { localDateTimeToIso, nowLocalDateTimeInput } from '@/utils/date'
import { formatDateTime, formatRupiah } from '@/utils/format'

const toast = useToastStore()
const financeStore = useFinanceStore()
const { can } = usePermission()
const { errors, reset: resetErrors, set: setError, hasErrors } = useFormErrors()

const canPay = computed(() => can('keuangan.hutang.create'))

const suppliers = ref<Supplier[]>([])
const cashSources = ref<CashSource[]>([])
const supplierId = ref('')
const bills = ref<PayableBill[]>([])
const loadingBills = ref(false)
const billsError = ref<string | null>(null)
const allocations = ref<Record<string, number | null>>({})

const cashSourceId = ref('')
const dateTime = ref(nowLocalDateTimeInput())
const keterangan = ref('')
const totalNominal = ref<number | null>(0)

const submitting = ref(false)
const formError = ref<string | null>(null)

let activeRequest = 0
let autoTotal = 0

const allocationTotal = computed(() =>
  bills.value.reduce((sum, bill) => sum + Number(allocations.value[bill.id] ?? 0), 0),
)
const selectedCashSource = computed(
  () => cashSources.value.find((source) => source.id === cashSourceId.value) ?? null,
)
const excess = computed(() =>
  Math.max(Number(totalNominal.value ?? 0) - allocationTotal.value, 0),
)

onMounted(async () => {
  try {
    const [supplierResponse, sourceResponse] = await Promise.all([
      listSuppliers({ page: 1, limit: 100, is_active: true }),
      listCashSources({ page: 1, limit: 100, is_active: true }),
    ])
    suppliers.value = supplierResponse.data
    cashSources.value = sourceResponse.data
    cashSourceId.value = sourceResponse.data[0]?.id ?? ''
  } catch {
    suppliers.value = []
    cashSources.value = []
  }
})

watch(supplierId, () => {
  allocations.value = {}
  bills.value = []
  if (supplierId.value) void loadBills()
})

watch(allocationTotal, (value) => {
  if (totalNominal.value === null || totalNominal.value === autoTotal) {
    totalNominal.value = value
  }
  autoTotal = value
})

async function loadBills(): Promise<void> {
  const requestedSupplier = supplierId.value
  const requestId = ++activeRequest
  loadingBills.value = true
  billsError.value = null

  try {
    const data = await getActivePayables(requestedSupplier)
    if (requestId !== activeRequest) return
    bills.value = data ?? []
    allocations.value = Object.fromEntries(
      (data ?? []).map((bill) => [bill.id, null]),
    )
  } catch (caught) {
    if (requestId !== activeRequest) return
    bills.value = []
    billsError.value =
      caught instanceof ApiError ? caught.message : 'Gagal memuat tagihan hutang.'
  } finally {
    if (requestId === activeRequest) loadingBills.value = false
  }
}

function setFull(bill: PayableBill): void {
  allocations.value[bill.id] = Number(bill.sisa_hutang)
}

function allocationError(bill: PayableBill): string | null {
  const value = Number(allocations.value[bill.id] ?? 0)
  if (!Number.isFinite(value) || value < 0) return 'Nominal tidak valid.'
  if (value > Number(bill.sisa_hutang)) {
    return `Maksimal ${formatRupiah(bill.sisa_hutang)}.`
  }
  return null
}

function useAllocationTotal(): void {
  totalNominal.value = allocationTotal.value
}

function validate(): boolean {
  resetErrors()

  if (!supplierId.value) setError('supplier_id', 'Supplier wajib dipilih.')
  if (!cashSourceId.value) setError('sumber_uang_id', 'Sumber uang wajib dipilih.')
  if (!dateTime.value) setError('tanggal', 'Tanggal pembayaran wajib diisi.')
  else if (!localDateTimeToIso(dateTime.value)) {
    setError('tanggal', 'Format tanggal & jam tidak valid.')
  }
  if (keterangan.value.trim().length > 2000) {
    setError('keterangan', 'Keterangan maksimal 2000 karakter.')
  }

  const allocatedBills = bills.value.filter(
    (bill) => Number(allocations.value[bill.id] ?? 0) > 0,
  )
  if (!allocatedBills.length) {
    setError('alokasi', 'Isi nominal pembayaran pada minimal satu tagihan.')
  }
  for (const bill of bills.value) {
    if (allocationError(bill)) setError('alokasi', allocationError(bill) ?? '')
  }

  const total = Number(totalNominal.value ?? 0)
  if (!Number.isFinite(total) || total <= 0) {
    setError('total_nominal', 'Total pembayaran harus lebih dari 0.')
  } else if (total < allocationTotal.value) {
    setError('total_nominal', 'Total pembayaran tidak boleh kurang dari total alokasi.')
  }

  return !hasErrors()
}

async function submit(): Promise<void> {
  if (submitting.value || !validate()) return

  const tanggal = localDateTimeToIso(dateTime.value)
  if (!tanggal) return

  submitting.value = true
  formError.value = null

  try {
    const payment = await createPayablePayment({
      supplier_id: supplierId.value,
      sumber_uang_id: cashSourceId.value,
      tanggal,
      total_nominal: Number(totalNominal.value),
      keterangan: keterangan.value.trim() || undefined,
      alokasi: bills.value
        .filter((bill) => Number(allocations.value[bill.id] ?? 0) > 0)
        .map((bill) => ({
          hutang_id: bill.id,
          nominal_dibayar: Number(allocations.value[bill.id]),
        })),
    })

    financeStore.upsertPayablePayment(payment)
    toast.success(
      'Pembayaran hutang disimpan',
      `${payment.nomor_transaksi} sebesar ${formatRupiah(payment.total_nominal)}.`,
    )
    keterangan.value = ''
    totalNominal.value = 0
    autoTotal = 0
    await loadBills()
    await loadCashSources()
  } catch (caught) {
    formError.value =
      caught instanceof ApiError
        ? caught.message
        : 'Gagal menyimpan pembayaran hutang.'
  } finally {
    submitting.value = false
  }
}

async function loadCashSources(): Promise<void> {
  try {
    const response = await listCashSources({ page: 1, limit: 100, is_active: true })
    cashSources.value = response.data
    if (!response.data.some((source) => source.id === cashSourceId.value)) {
      cashSourceId.value = response.data[0]?.id ?? ''
    }
  } catch {
    // Sumber uang lama tetap dipakai bila refresh gagal.
  }
}

const cancelOpen = ref(false)
const cancelTarget = ref<PayablePaymentData | null>(null)
const cancelSubmitting = ref(false)
const cancelError = ref<string | null>(null)

function openCancel(payment: PayablePaymentData): void {
  cancelTarget.value = payment
  cancelError.value = null
  cancelOpen.value = true
}

async function confirmCancel(reason: string): Promise<void> {
  if (!cancelTarget.value) return
  cancelSubmitting.value = true
  cancelError.value = null

  try {
    const updated = await cancelPayablePayment(cancelTarget.value.id, { reason })
    financeStore.upsertPayablePayment(updated)
    toast.success('Pembayaran dibatalkan', `${updated.nomor_transaksi} berhasil dibatalkan.`)
    cancelOpen.value = false
    cancelTarget.value = null
    if (supplierId.value === updated.supplier?.id) await loadBills()
    await loadCashSources()
  } catch (caught) {
    cancelError.value =
      caught instanceof ApiError ? caught.message : 'Gagal membatalkan pembayaran.'
  } finally {
    cancelSubmitting.value = false
  }
}

function isCancelled(payment: PayablePaymentData): boolean {
  return Boolean(payment.cancelled_at) || payment.status === 'DIBATALKAN'
}
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="Hutang (Kas Keluar)"
      description="Catat pembayaran hutang supplier penuh/sebagian. Total boleh melebihi alokasi; selisih dicatat sebagai nominal kelebihan."
    >
      <template #actions>
        <button
          v-if="supplierId"
          type="button"
          class="btn btn-secondary"
          :disabled="loadingBills"
          @click="loadBills"
        >
          <RefreshCw class="h-4 w-4" :class="loadingBills ? 'animate-spin' : ''" />
          Muat Ulang Tagihan
        </button>
      </template>
    </PageHeader>

    <InlineAlert
      v-if="!canPay"
      tone="info"
      message="Anda tidak memiliki izin input pembayaran hutang (keuangan.hutang.create). Tagihan aktif tetap dapat dilihat."
    />

    <section class="card p-5">
      <div class="sm:max-w-sm">
        <label for="payable-supplier" class="label">Supplier</label>
        <select id="payable-supplier" v-model="supplierId" class="input">
          <option value="">Pilih supplier</option>
          <option v-for="supplier in suppliers" :key="supplier.id" :value="supplier.id">
            {{ supplier.name }}
          </option>
        </select>
        <p v-if="errors.supplier_id" class="mt-1 text-xs text-rose-600">
          {{ errors.supplier_id }}
        </p>
      </div>
    </section>

    <section class="card overflow-hidden">
      <div class="card-header">
        <h3 class="card-title">Tagihan Hutang Aktif</h3>
        <span v-if="supplierId" class="text-xs text-slate-400">{{ bills.length }} tagihan</span>
      </div>

      <div v-if="!supplierId" class="p-4">
        <EmptyState
          title="Pilih supplier"
          description="Tagihan UNPAID/PARTIAL akan dimuat setelah supplier dipilih."
        />
      </div>

      <div v-else-if="loadingBills" class="space-y-2 p-4">
        <div v-for="n in 3" :key="n" class="h-10 animate-pulse rounded bg-slate-100" />
      </div>

      <div v-else-if="billsError" class="p-4">
        <InlineAlert :message="billsError" />
        <button type="button" class="btn btn-secondary mt-3" @click="loadBills">Coba lagi</button>
      </div>

      <div v-else-if="!bills.length" class="p-4">
        <EmptyState
          title="Tidak ada tagihan aktif"
          description="Supplier ini tidak memiliki hutang UNPAID atau PARTIAL."
        />
      </div>

      <div v-else class="overflow-x-auto">
        <table class="min-w-full divide-y divide-slate-200 text-sm">
          <thead class="bg-slate-50">
            <tr>
              <th class="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Nota</th>
              <th class="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Tanggal</th>
              <th class="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Total Hutang</th>
              <th class="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Terbayar</th>
              <th class="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Sisa</th>
              <th v-if="canPay" class="w-44 px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Bayar</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 bg-white">
            <tr v-for="bill in bills" :key="bill.id">
              <td class="px-4 py-3">
                <p class="font-mono text-xs font-semibold text-slate-800">{{ bill.nomor_nota }}</p>
                <span class="badge mt-1 bg-slate-100 text-slate-600">{{ bill.status }}</span>
              </td>
              <td class="px-4 py-3 text-slate-600">{{ formatDateTime(bill.tanggal) }}</td>
              <td class="px-4 py-3 text-right tabular-nums text-slate-600">{{ formatRupiah(bill.total_hutang) }}</td>
              <td class="px-4 py-3 text-right tabular-nums text-slate-600">{{ formatRupiah(bill.total_terbayar) }}</td>
              <td class="px-4 py-3 text-right font-semibold tabular-nums text-rose-700">{{ formatRupiah(bill.sisa_hutang) }}</td>
              <td v-if="canPay" class="px-4 py-3">
                <div class="flex items-center gap-1.5">
                  <CurrencyInput v-model="allocations[bill.id]" :disabled="submitting" placeholder="0" />
                  <button
                    type="button"
                    class="btn btn-secondary shrink-0 px-2 py-1.5 text-[11px]"
                    :disabled="submitting"
                    @click="setFull(bill)"
                  >
                    Lunasi
                  </button>
                </div>
                <p v-if="allocationError(bill)" class="mt-1 text-right text-xs text-rose-600">
                  {{ allocationError(bill) }}
                </p>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section v-if="canPay && bills.length" class="card p-5">
      <h3 class="card-title">Form Pembayaran Hutang</h3>
      <InlineAlert class="mt-4" :message="formError" />
      <p v-if="errors.alokasi" class="mt-3 text-xs text-rose-600">{{ errors.alokasi }}</p>

      <div class="mt-4 grid gap-4 md:grid-cols-2">
        <div>
          <label for="payable-source" class="label">
            Sumber Uang <span class="text-rose-500">*</span>
          </label>
          <select id="payable-source" v-model="cashSourceId" class="input" :disabled="submitting">
            <option value="" disabled>Pilih sumber uang</option>
            <option v-for="source in cashSources" :key="source.id" :value="source.id">
              {{ source.name }} · {{ formatRupiah(source.current_balance) }}
            </option>
          </select>
          <p v-if="errors.sumber_uang_id" class="mt-1 text-xs text-rose-600">
            {{ errors.sumber_uang_id }}
          </p>
          <p v-if="selectedCashSource" class="mt-1 text-xs text-slate-400">
            Saldo saat ini: <span class="tabular-nums">{{ formatRupiah(selectedCashSource.current_balance) }}</span>
          </p>
        </div>

        <div>
          <label for="payable-date" class="label">
            Tanggal &amp; Jam <span class="text-rose-500">*</span>
          </label>
          <input id="payable-date" v-model="dateTime" type="datetime-local" class="input" :disabled="submitting" />
          <p v-if="errors.tanggal" class="mt-1 text-xs text-rose-600">{{ errors.tanggal }}</p>
        </div>

        <div>
          <div class="flex items-center justify-between">
            <label for="payable-total" class="label mb-0">
              Total Nominal Dibayar <span class="text-rose-500">*</span>
            </label>
            <button type="button" class="text-[11px] font-medium text-brand-600 hover:underline" @click="useAllocationTotal">
              Samakan dengan alokasi
            </button>
          </div>
          <CurrencyInput id="payable-total" v-model="totalNominal" :disabled="submitting" />
          <p v-if="errors.total_nominal" class="mt-1 text-xs text-rose-600">
            {{ errors.total_nominal }}
          </p>
          <p v-if="excess > 0" class="mt-1 text-xs text-amber-700">
            Nominal kelebihan: {{ formatRupiah(excess) }}
          </p>
        </div>

        <div>
          <label for="payable-notes" class="label">Keterangan</label>
          <input id="payable-notes" v-model="keterangan" type="text" class="input" maxlength="2000" placeholder="Pembayaran termin 1" :disabled="submitting" />
          <p v-if="errors.keterangan" class="mt-1 text-xs text-rose-600">{{ errors.keterangan }}</p>
        </div>
      </div>

      <div class="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex flex-wrap gap-x-8 gap-y-1 text-sm">
          <span class="text-slate-500">
            Alokasi: <strong class="tabular-nums text-slate-800">{{ formatRupiah(allocationTotal) }}</strong>
          </span>
          <span class="text-slate-500">
            Total bayar: <strong class="tabular-nums text-slate-800">{{ formatRupiah(totalNominal ?? 0) }}</strong>
          </span>
        </div>
        <button type="button" class="btn btn-primary" :disabled="submitting" @click="submit">
          <Loader2 v-if="submitting" class="h-4 w-4 animate-spin" />
          Simpan Pembayaran
        </button>
      </div>
    </section>

    <!-- Riwayat sesi: API belum menyediakan list payment hutang -->
    <section v-if="financeStore.payablePayments.length" class="card overflow-hidden">
      <div class="card-header">
        <div>
          <h3 class="card-title">Riwayat Pembayaran Hutang</h3>
          <p class="mt-0.5 text-xs text-slate-400">
            API belum menyediakan endpoint daftar riwayat; tabel ini menampilkan pembayaran yang dibuat pada sesi aplikasi ini.
          </p>
        </div>
      </div>

      <div class="overflow-x-auto">
        <table class="min-w-full divide-y divide-slate-200 text-sm">
          <thead class="bg-slate-50">
            <tr>
              <th class="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Nomor</th>
              <th class="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Tanggal</th>
              <th class="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Supplier</th>
              <th class="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Sumber Uang</th>
              <th class="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Total</th>
              <th class="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Status</th>
              <th class="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 bg-white">
            <tr v-for="payment in financeStore.payablePayments" :key="payment.id">
              <td class="px-4 py-3 font-mono text-xs font-semibold text-slate-800">
                {{ payment.nomor_transaksi }}
              </td>
              <td class="px-4 py-3 text-slate-600">{{ formatDateTime(payment.tanggal) }}</td>
              <td class="px-4 py-3 text-slate-700">{{ payment.supplier?.nama }}</td>
              <td class="px-4 py-3 text-slate-600">{{ payment.sumber_uang?.nama }}</td>
              <td class="px-4 py-3 text-right tabular-nums text-slate-800">
                {{ formatRupiah(payment.total_nominal) }}
                <span v-if="payment.nominal_kelebihan > 0" class="block text-[11px] text-amber-600">
                  lebih {{ formatRupiah(payment.nominal_kelebihan) }}
                </span>
              </td>
              <td class="px-4 py-3">
                <span
                  class="badge ring-1 ring-inset"
                  :class="
                    isCancelled(payment)
                      ? 'bg-rose-50 text-rose-700 ring-rose-200'
                      : 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                  "
                >
                  {{ isCancelled(payment) ? 'Dibatalkan' : 'Aktif' }}
                </span>
                <p v-if="isCancelled(payment) && payment.cancel_reason" class="mt-1 max-w-xs text-[11px] text-slate-400">
                  {{ payment.cancel_reason }}
                </p>
              </td>
              <td class="px-4 py-3 text-right">
                <button
                  v-if="!isCancelled(payment)"
                  v-can="'keuangan.hutang.create'"
                  type="button"
                  class="btn btn-secondary px-2.5 py-1.5 text-rose-600 hover:bg-rose-50"
                  title="Batalkan pembayaran"
                  @click="openCancel(payment)"
                >
                  <Ban class="h-3.5 w-3.5" />
                  Batalkan
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <div class="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-500">
      <Info class="mt-0.5 h-4 w-4 shrink-0" />
      <p>
        Pembatalan mengembalikan sisa hutang dan saldo sumber uang, serta menonaktifkan
        entri Arus Kas terkait. Pembayaran dari sesi/browser lain harus dibatalkan
        melalui modul yang menyediakan ID pembayaran.
      </p>
    </div>

    <CancelReasonModal
      :open="cancelOpen"
      title="Batalkan Pembayaran Hutang"
      description="Sisa hutang dan saldo sumber uang akan dikembalikan; entri Arus Kas terkait dinonaktifkan."
      :require-reason="true"
      :submitting="cancelSubmitting"
      :error-message="cancelError"
      confirm-label="Batalkan Pembayaran"
      @close="cancelOpen = false"
      @confirm="confirmCancel"
    />
  </div>
</template>
