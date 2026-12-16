<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { Ban, Banknote, Info, Loader2, Pencil, RefreshCw, Wallet } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import CurrencyInput from '@/components/common/CurrencyInput.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import CancelReasonModal from '@/components/common/CancelReasonModal.vue'
import SaldoAllocationModal from '@/components/keuangan/SaldoAllocationModal.vue'
import { ApiError } from '@/api/errors'
import { listCashSources, listSuppliers } from '@/api/endpoints/master'
import {
  cancelPayablePayment,
  createPayablePayment,
  getActivePayables,
  getSupplierCredits,
} from '@/api/endpoints/finance'
import type { CashSource, Supplier } from '@/api/types/master'
import type {
  PayableBill,
  PayablePaymentData,
  PayablePaymentMethod,
  ReceivablePaymentData,
  SupplierCredit,
} from '@/api/types/finance'
import { useFormErrors } from '@/composables/useFormErrors'
import { usePermission } from '@/composables/usePermission'
import { useFinanceStore } from '@/stores/finance'
import { useToastStore } from '@/stores/toast'
import { localDateTimeToIso, nowLocalDateTimeInput } from '@/utils/date'
import { formatDate, formatDateTime, formatRupiah } from '@/utils/format'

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

const method = ref<PayablePaymentMethod>('KAS_BANK')
const cashSourceId = ref('')
const dateTime = ref(nowLocalDateTimeInput())
const keterangan = ref('')
const totalNominal = ref<number | null>(null)

const supplierCredits = ref<SupplierCredit[]>([])
const creditSummary = ref(0)
const creditsLoading = ref(false)
const creditsError = ref<string | null>(null)
const allocationModalOpen = ref(false)
const allocationParty = ref({ id: '', name: '' })
const allocationEditing = ref<PayablePaymentData | null>(null)

const submitting = ref(false)
const formError = ref<string | null>(null)

let activeRequest = 0
let creditRequest = 0
let autoTotal = 0

const allocationTotal = computed(() =>
  bills.value.reduce((sum, bill) => sum + Number(allocations.value[bill.id] ?? 0), 0),
)
const selectedCashSource = computed(
  () => cashSources.value.find((source) => source.id === cashSourceId.value) ?? null,
)
const excess = computed(() =>
  method.value === 'KAS_BANK'
    ? Math.max(Number(totalNominal.value ?? 0) - allocationTotal.value, 0)
    : 0,
)
const availableSaldo = computed(() =>
  supplierCredits.value.reduce((sum, credit) => sum + Number(credit.sisa_saldo ?? 0), 0),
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
    await loadCredits()
  } catch {
    suppliers.value = []
    cashSources.value = []
  }
})

watch(supplierId, () => {
  allocations.value = {}
  bills.value = []
  if (supplierId.value) void loadBills()
  void loadCredits()
})

watch(allocationTotal, (value) => {
  if (method.value === 'SALDO_KREDIT') {
    totalNominal.value = value > 0 ? value : null
  } else if (
    value > 0 &&
    (totalNominal.value === null || totalNominal.value === autoTotal)
  ) {
    totalNominal.value = value
  } else if (value === 0 && totalNominal.value === autoTotal) {
    totalNominal.value = null
  }
  autoTotal = value
})

watch(method, (value) => {
  if (value === 'SALDO_KREDIT') {
    totalNominal.value = allocationTotal.value > 0 ? allocationTotal.value : null
  }
})

watch(availableSaldo, (value) => {
  if (!creditsLoading.value && value <= 0 && method.value === 'SALDO_KREDIT') {
    method.value = 'KAS_BANK'
  }
})

async function loadCredits(): Promise<void> {
  const requested = supplierId.value
  const requestId = ++creditRequest
  creditsLoading.value = true
  creditsError.value = null
  try {
    const response = await getSupplierCredits(requested || undefined)
    if (requestId !== creditRequest) return
    supplierCredits.value = response.data ?? []
    creditSummary.value = Number(
      response.summary?.total_saldo_lebih ??
        supplierCredits.value.reduce((sum, credit) => sum + Number(credit.sisa_saldo ?? 0), 0),
    )
  } catch (caught) {
    if (requestId !== creditRequest) return
    supplierCredits.value = []
    creditSummary.value = 0
    creditsError.value =
      caught instanceof ApiError ? caught.message : 'Gagal memuat saldo lebih supplier.'
  } finally {
    if (requestId === creditRequest) creditsLoading.value = false
  }
}

function sourceTypeLabel(sourceType: string): string {
  if (sourceType === 'OVERPAYMENT') return 'Kelebihan Bayar'
  if (sourceType.includes('CANCEL') || sourceType.includes('BATAL')) return 'Pembatalan Nota'
  return sourceType || '—'
}

function openAllocate(credit: SupplierCredit): void {
  allocationParty.value = { id: credit.supplier_id, name: credit.nama_supplier }
  allocationEditing.value = null
  allocationModalOpen.value = true
}

function openEditAllocation(payment: PayablePaymentData): void {
  allocationParty.value = {
    id: payment.supplier?.id ?? '',
    name: payment.supplier?.nama ?? '',
  }
  allocationEditing.value = payment
  allocationModalOpen.value = true
}

async function handleAllocationSaved(
  payment: PayablePaymentData | ReceivablePaymentData,
): Promise<void> {
  const saved = payment as PayablePaymentData
  financeStore.upsertPayableAllocation(saved)
  allocationModalOpen.value = false
  allocationEditing.value = null
  await loadCredits()
  if (supplierId.value === saved.supplier?.id) await loadBills()
}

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
  totalNominal.value = allocationTotal.value > 0 ? allocationTotal.value : null
}

function validate(): boolean {
  resetErrors()

  if (!supplierId.value) setError('supplier_id', 'Supplier wajib dipilih.')
  if (method.value === 'KAS_BANK' && !cashSourceId.value) {
    setError('sumber_uang_id', 'Sumber uang wajib dipilih.')
  }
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
  } else if (method.value === 'KAS_BANK' && total < allocationTotal.value) {
    setError('total_nominal', 'Total pembayaran tidak boleh kurang dari total alokasi.')
  } else if (method.value === 'SALDO_KREDIT' && allocationTotal.value > availableSaldo.value) {
    setError(
      'alokasi',
      `Total alokasi melebihi saldo lebih supplier (${formatRupiah(availableSaldo.value)}).`,
    )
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
      metode: method.value,
      sumber_uang_id: method.value === 'KAS_BANK' ? cashSourceId.value : undefined,
      tanggal,
      total_nominal:
        method.value === 'SALDO_KREDIT'
          ? allocationTotal.value
          : Number(totalNominal.value),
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
    totalNominal.value = null
    autoTotal = 0
    await loadBills()
    await loadCredits()
    if (method.value === 'KAS_BANK') await loadCashSources()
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
    await loadCredits()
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
      description="Catat pembayaran hutang via kas/bank atau saldo lebih supplier. Kelebihan bayar KAS_BANK otomatis menjadi saldo lebih supplier."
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
      <div class="grid gap-4 sm:grid-cols-2">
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
        <div class="flex items-end">
          <div class="w-full rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5">
            <p class="text-[11px] font-semibold uppercase tracking-wide text-amber-700">
              Saldo Lebih Supplier{{ supplierId ? '' : ' (Semua)' }}
            </p>
            <p class="mt-0.5 text-lg font-bold tabular-nums text-amber-900">
              {{ formatRupiah(creditSummary) }}
            </p>
          </div>
        </div>
      </div>
    </section>

    <section class="card overflow-hidden">
      <div class="card-header flex-wrap gap-2">
        <div>
          <h3 class="card-title">Saldo Lebih Supplier</h3>
          <p class="mt-0.5 text-xs text-slate-400">
            Deposit dari kelebihan bayar atau pembatalan nota; dapat dialokasikan ke tagihan hutang.
          </p>
        </div>
        <button
          type="button"
          class="btn btn-secondary"
          :disabled="creditsLoading"
          title="Muat ulang saldo lebih"
          @click="loadCredits"
        >
          <RefreshCw class="h-4 w-4" :class="creditsLoading ? 'animate-spin' : ''" />
        </button>
      </div>
      <div v-if="creditsError" class="p-4">
        <InlineAlert :message="creditsError" />
      </div>
      <div v-else-if="creditsLoading" class="space-y-2 p-4">
        <div v-for="n in 2" :key="n" class="h-9 animate-pulse rounded bg-slate-100" />
      </div>
      <div v-else-if="!supplierCredits.length" class="p-4">
        <EmptyState
          title="Belum ada saldo lebih"
          description="Kelebihan pembayaran KAS_BANK atau pembatalan nota tampil di sini."
        />
      </div>
      <div v-else class="overflow-x-auto">
        <table class="min-w-full divide-y divide-slate-200 text-sm">
          <thead class="bg-slate-50">
            <tr>
              <th class="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Supplier</th>
              <th class="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Sumber</th>
              <th class="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Nominal</th>
              <th class="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Sisa Saldo</th>
              <th class="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Dibuat</th>
              <th v-if="canPay" class="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 bg-white">
            <tr v-for="credit in supplierCredits" :key="credit.id">
              <td class="px-4 py-3 font-medium text-slate-800">{{ credit.nama_supplier }}</td>
              <td class="px-4 py-3">
                <span class="badge bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200">
                  {{ sourceTypeLabel(credit.source_type) }}
                </span>
              </td>
              <td class="px-4 py-3 text-right tabular-nums text-slate-600">{{ formatRupiah(credit.nominal) }}</td>
              <td class="px-4 py-3 text-right font-semibold tabular-nums text-amber-800">{{ formatRupiah(credit.sisa_saldo) }}</td>
              <td class="px-4 py-3 text-slate-600">{{ formatDate(credit.created_at) }}</td>
              <td v-if="canPay" class="px-4 py-3 text-right">
                <button
                  type="button"
                  class="btn btn-secondary px-2.5 py-1.5 text-xs"
                  :disabled="Number(credit.sisa_saldo) <= 0"
                  @click="openAllocate(credit)"
                >
                  <Wallet class="h-3.5 w-3.5" />
                  Alokasikan
                </button>
              </td>
            </tr>
          </tbody>
        </table>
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
                  <CurrencyInput v-model="allocations[bill.id]" :disabled="submitting" />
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
      <p class="mt-0.5 text-xs text-slate-400">
        Metode Saldo Kredit tidak mengurangi kas dan tidak membuat entri Arus Kas.
      </p>
      <InlineAlert class="mt-4" :message="formError" />
      <p v-if="errors.alokasi" class="mt-3 text-xs text-rose-600">{{ errors.alokasi }}</p>

      <div class="mt-4 space-y-2">
        <span class="label">Metode Pembayaran</span>
        <div class="grid gap-2 sm:grid-cols-2">
          <label
            class="flex cursor-pointer items-start gap-2 rounded-lg border p-3 text-sm"
            :class="method === 'KAS_BANK' ? 'border-brand-400 bg-brand-50' : 'border-slate-200'"
          >
            <input v-model="method" type="radio" value="KAS_BANK" class="mt-0.5" :disabled="submitting" />
            <span>
              <span class="flex items-center gap-1.5 font-medium text-slate-800">
                <Banknote class="h-4 w-4" /> Kas / Transfer Bank
              </span>
              <span class="mt-0.5 block text-xs text-slate-500">
                Mengurangi saldo sumber uang. Kelebihan bayar menjadi saldo lebih supplier.
              </span>
            </span>
          </label>

          <label
            class="flex cursor-pointer items-start gap-2 rounded-lg border p-3 text-sm"
            :class="[
              method === 'SALDO_KREDIT' ? 'border-amber-400 bg-amber-50' : 'border-slate-200',
              availableSaldo <= 0 ? 'opacity-60' : '',
            ]"
          >
            <input
              v-model="method"
              type="radio"
              value="SALDO_KREDIT"
              class="mt-0.5"
              :disabled="submitting || availableSaldo <= 0"
            />
            <span>
              <span class="flex items-center gap-1.5 font-medium text-slate-800">
                <Wallet class="h-4 w-4" /> Gunakan Saldo Lebih Supplier
              </span>
              <span class="mt-0.5 block text-xs text-slate-500">
                Tersedia {{ formatRupiah(availableSaldo) }}.
              </span>
            </span>
          </label>
        </div>
      </div>

      <div class="mt-4 grid gap-4 md:grid-cols-2">
        <div v-if="method === 'KAS_BANK'">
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
        <div v-else class="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
          Saldo lebih supplier tersedia:
          <strong class="tabular-nums">{{ formatRupiah(availableSaldo) }}</strong>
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
            <button
              v-if="method === 'KAS_BANK'"
              type="button"
              class="text-[11px] font-medium text-brand-600 hover:underline"
              @click="useAllocationTotal"
            >
              Samakan dengan alokasi
            </button>
          </div>
          <CurrencyInput
            id="payable-total"
            v-model="totalNominal"
            :disabled="submitting || method === 'SALDO_KREDIT'"
          />
          <p v-if="errors.total_nominal" class="mt-1 text-xs text-rose-600">
            {{ errors.total_nominal }}
          </p>
          <p v-if="method === 'SALDO_KREDIT'" class="mt-1 text-xs text-slate-400">
            Total mengikuti total alokasi saldo lebih.
          </p>
          <p v-if="excess > 0" class="mt-1 text-xs text-amber-700">
            Nominal kelebihan (menjadi saldo lebih): {{ formatRupiah(excess) }}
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
              <th class="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Metode</th>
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
              <td class="px-4 py-3">
                <span
                  class="badge ring-1 ring-inset"
                  :class="
                    payment.metode === 'SALDO_KREDIT'
                      ? 'bg-amber-50 text-amber-700 ring-amber-200'
                      : 'bg-slate-100 text-slate-600 ring-slate-200'
                  "
                >
                  {{ payment.metode === 'SALDO_KREDIT' ? 'Saldo Kredit' : (payment.metode || 'KAS_BANK') }}
                </span>
              </td>
              <td class="px-4 py-3 text-slate-600">{{ payment.sumber_uang?.nama || '—' }}</td>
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

    <section v-if="financeStore.payableAllocations.length" class="card overflow-hidden">
      <div class="card-header">
        <div>
          <h3 class="card-title">Alokasi Saldo Lebih Supplier (Sesi Ini)</h3>
          <p class="mt-0.5 text-xs text-slate-400">
            Alokasi yang dibuat pada sesi ini dapat diubah kembali (endpoint ubah alokasi saldo).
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
              <th class="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Total</th>
              <th class="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Keterangan</th>
              <th class="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 bg-white">
            <tr v-for="payment in financeStore.payableAllocations" :key="payment.id">
              <td class="px-4 py-3 font-mono text-xs font-semibold text-slate-800">{{ payment.nomor_transaksi }}</td>
              <td class="px-4 py-3 text-slate-600">{{ formatDateTime(payment.tanggal) }}</td>
              <td class="px-4 py-3 text-slate-700">{{ payment.supplier?.nama }}</td>
              <td class="px-4 py-3 text-right tabular-nums text-slate-800">{{ formatRupiah(payment.total_nominal) }}</td>
              <td class="px-4 py-3 text-slate-600">{{ payment.keterangan || '—' }}</td>
              <td class="px-4 py-3 text-right">
                <button
                  v-can="'keuangan.hutang.create'"
                  type="button"
                  class="btn btn-secondary px-2.5 py-1.5 text-xs"
                  @click="openEditAllocation(payment)"
                >
                  <Pencil class="h-3.5 w-3.5" />
                  Ubah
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

    <SaldoAllocationModal
      :open="allocationModalOpen"
      kind="hutang"
      :party-id="allocationParty.id"
      :party-name="allocationParty.name"
      :editing="allocationEditing"
      @close="allocationModalOpen = false"
      @saved="handleAllocationSaved"
    />
  </div>
</template>
