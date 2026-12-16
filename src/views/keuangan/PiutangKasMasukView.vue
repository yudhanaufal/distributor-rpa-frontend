<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { Banknote, Info, Loader2, Pencil, RefreshCw, Wallet } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import CurrencyInput from '@/components/common/CurrencyInput.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import SaldoAllocationModal from '@/components/keuangan/SaldoAllocationModal.vue'
import { ApiError } from '@/api/errors'
import { listCashSources, listCustomers } from '@/api/endpoints/master'
import {
  createReceivablePayment,
  getActiveReceivables,
  getCustomerCredits,
} from '@/api/endpoints/finance'
import type { CashSource, Customer } from '@/api/types/master'
import type {
  ActiveReceivablesData,
  CustomerCredit,
  PayablePaymentData,
  ReceivableBill,
  ReceivablePaymentData,
  ReceivablePaymentMethod,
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

const canPay = computed(() => can('keuangan.piutang.create'))

const customers = ref<Customer[]>([])
const cashSources = ref<CashSource[]>([])

const customerId = ref('')
const activeData = ref<ActiveReceivablesData | null>(null)
const loadingBills = ref(false)
const billsError = ref<string | null>(null)
const allocations = ref<Record<string, number | null>>({})

const method = ref<ReceivablePaymentMethod>('KAS_BANK')
const cashSourceId = ref('')
const dateTime = ref(nowLocalDateTimeInput())
const keterangan = ref('')

const submitting = ref(false)
const formError = ref<string | null>(null)
const result = ref<ReceivablePaymentData | null>(null)

const credits = ref<CustomerCredit[]>([])
const creditSummary = ref(0)
const creditsLoading = ref(false)
const creditsError = ref<string | null>(null)
const allocationModalOpen = ref(false)
const allocationParty = ref({ id: '', name: '' })
const allocationEditing = ref<ReceivablePaymentData | null>(null)

let activeRequest = 0
let creditRequest = 0

const customersOptions = computed(() => customers.value)
const bills = computed<ReceivableBill[]>(() => activeData.value?.tagihan ?? [])
const saldoKredit = computed(() => Number(activeData.value?.saldo_kredit ?? 0))
const selectedCashSource = computed(
  () => cashSources.value.find((source) => source.id === cashSourceId.value) ?? null,
)

const allocationTotal = computed(() =>
  bills.value.reduce((sum, bill) => sum + Number(allocations.value[bill.id] ?? 0), 0),
)

const sisaKredit = computed(() => saldoKredit.value - allocationTotal.value)

onMounted(async () => {
  try {
    const [customerResponse, sourceResponse] = await Promise.all([
      listCustomers({ page: 1, limit: 100, is_active: true }),
      listCashSources({ page: 1, limit: 100, is_active: true }),
    ])
    customers.value = customerResponse.data
    cashSources.value = sourceResponse.data
    cashSourceId.value = sourceResponse.data[0]?.id ?? ''
    await loadCredits()
  } catch {
    customers.value = []
    cashSources.value = []
  }
})

watch(customerId, () => {
  result.value = null
  allocations.value = {}
  activeData.value = null
  if (customerId.value) void loadBills()
  void loadCredits()
})

async function loadCredits(): Promise<void> {
  const requested = customerId.value
  const requestId = ++creditRequest
  creditsLoading.value = true
  creditsError.value = null
  try {
    const response = await getCustomerCredits(requested || undefined)
    if (requestId !== creditRequest) return
    credits.value = response.data ?? []
    creditSummary.value = Number(
      response.summary?.total_saldo_lebih ??
        credits.value.reduce((sum, credit) => sum + Number(credit.sisa_saldo ?? 0), 0),
    )
  } catch (caught) {
    if (requestId !== creditRequest) return
    credits.value = []
    creditSummary.value = 0
    creditsError.value =
      caught instanceof ApiError ? caught.message : 'Gagal memuat saldo lebih pelanggan.'
  } finally {
    if (requestId === creditRequest) creditsLoading.value = false
  }
}

function sourceTypeLabel(sourceType: string): string {
  if (sourceType === 'OVERPAYMENT') return 'Kelebihan Bayar'
  if (sourceType.includes('CANCEL') || sourceType.includes('BATAL')) return 'Pembatalan Nota'
  return sourceType || '—'
}

function openAllocate(credit: CustomerCredit): void {
  allocationParty.value = {
    id: credit.pelanggan_id,
    name: credit.nama_pelanggan,
  }
  allocationEditing.value = null
  allocationModalOpen.value = true
}

function openEditAllocation(payment: ReceivablePaymentData): void {
  allocationParty.value = {
    id: payment.pelanggan.id,
    name: payment.pelanggan.nama,
  }
  allocationEditing.value = payment
  allocationModalOpen.value = true
}

async function handleAllocationSaved(
  payment: ReceivablePaymentData | PayablePaymentData,
): Promise<void> {
  const saved = payment as ReceivablePaymentData
  financeStore.upsertReceivableAllocation(saved)
  allocationModalOpen.value = false
  allocationEditing.value = null
  await loadCredits()
  if (customerId.value === saved.pelanggan.id) await loadBills()
}

watch(saldoKredit, (value) => {
  if (value <= 0 && method.value === 'SALDO_KREDIT') method.value = 'KAS_BANK'
})

async function refreshCashSources(): Promise<void> {
  try {
    const response = await listCashSources({ page: 1, limit: 100, is_active: true })
    cashSources.value = response.data
    if (!response.data.some((source) => source.id === cashSourceId.value)) {
      cashSourceId.value = response.data[0]?.id ?? ''
    }
  } catch {
    // Pertahankan daftar sumber uang lama bila refresh gagal.
  }
}

async function loadBills(): Promise<void> {
  const requestedCustomer = customerId.value
  const requestId = ++activeRequest
  loadingBills.value = true
  billsError.value = null

  try {
    const data = await getActiveReceivables(requestedCustomer)
    if (requestId !== activeRequest) return
    activeData.value = data
    allocations.value = Object.fromEntries(
      (data.tagihan ?? []).map((bill) => [bill.id, null]),
    )
  } catch (caught) {
    if (requestId !== activeRequest) return
    activeData.value = null
    billsError.value =
      caught instanceof ApiError ? caught.message : 'Gagal memuat tagihan aktif.'
  } finally {
    if (requestId === activeRequest) loadingBills.value = false
  }
}

function setFull(bill: ReceivableBill): void {
  allocations.value[bill.id] = Number(bill.sisa_piutang)
}

function allocationError(bill: ReceivableBill): string | null {
  const value = Number(allocations.value[bill.id] ?? 0)
  if (!Number.isFinite(value) || value < 0) return 'Nominal tidak valid.'
  // Metode KAS_BANK boleh melebihi sisa piutang; kelebihannya menjadi saldo lebih pelanggan.
  if (method.value === 'SALDO_KREDIT' && value > Number(bill.sisa_piutang)) {
    return `Maksimal ${formatRupiah(bill.sisa_piutang)}.`
  }
  return null
}

function validate(): boolean {
  resetErrors()

  if (!customerId.value) setError('pelanggan_id', 'Pelanggan wajib dipilih.')
  if (!dateTime.value) setError('tanggal', 'Tanggal pembayaran wajib diisi.')
  else if (!localDateTimeToIso(dateTime.value)) {
    setError('tanggal', 'Format tanggal & jam tidak valid.')
  }
  if (keterangan.value.trim().length > 2000) {
    setError('keterangan', 'Keterangan maksimal 2000 karakter.')
  }

  const allocationRows = bills.value.filter(
    (bill) => Number(allocations.value[bill.id] ?? 0) > 0,
  )
  if (!allocationRows.length) {
    setError('alokasi', 'Isi nominal pembayaran pada minimal satu tagihan.')
  }

  for (const bill of bills.value) {
    if (allocationError(bill)) setError('alokasi', allocationError(bill) ?? '')
  }

  if (method.value === 'KAS_BANK' && !cashSourceId.value) {
    setError('sumber_uang_id', 'Sumber uang wajib dipilih untuk metode kas/transfer.')
  }

  if (method.value === 'SALDO_KREDIT' && allocationTotal.value > saldoKredit.value) {
    setError(
      'alokasi',
      `Total pembayaran melebihi saldo kredit pelanggan (${formatRupiah(saldoKredit.value)}).`,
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
    const payment = await createReceivablePayment({
      pelanggan_id: customerId.value,
      metode: method.value,
      sumber_uang_id:
        method.value === 'KAS_BANK' ? cashSourceId.value : undefined,
      tanggal,
      keterangan: keterangan.value.trim() || undefined,
      alokasi: bills.value
        .filter((bill) => Number(allocations.value[bill.id] ?? 0) > 0)
        .map((bill) => ({
          piutang_id: bill.id,
          nominal_dibayar: Number(allocations.value[bill.id]),
        })),
    })

    result.value = payment
    keterangan.value = ''
    toast.success(
      'Pembayaran piutang disimpan',
      `${payment.nomor_transaksi} sebesar ${formatRupiah(payment.total_nominal)}.`,
    )
    await loadBills()
    await loadCredits()
    await refreshCashSources()
  } catch (caught) {
    formError.value =
      caught instanceof ApiError
        ? caught.message
        : 'Gagal menyimpan pembayaran piutang.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="Piutang (Kas Masuk)"
      description="Catat pembayaran piutang penuh/cicilan via kas/bank atau saldo kredit pelanggan."
    >
      <template #actions>
        <button
          v-if="customerId"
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
      message="Anda tidak memiliki izin input pembayaran piutang (keuangan.piutang.create). Tagihan aktif tetap dapat dilihat."
    />

    <section class="card p-5">
      <div class="grid gap-4 sm:grid-cols-2">
        <div>
          <label for="receivable-customer" class="label">Pelanggan</label>
          <select id="receivable-customer" v-model="customerId" class="input">
            <option value="">Pilih pelanggan</option>
            <option v-for="customer in customersOptions" :key="customer.id" :value="customer.id">
              {{ customer.name }}
            </option>
          </select>
          <p v-if="errors.pelanggan_id" class="mt-1 text-xs text-rose-600">
            {{ errors.pelanggan_id }}
          </p>
        </div>

        <div v-if="saldoKredit > 0" class="flex items-end">
          <div class="w-full rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
            <p class="text-[11px] font-semibold uppercase tracking-wide text-amber-700">
              Saldo Kredit Pelanggan
            </p>
            <p class="mt-0.5 text-lg font-bold tabular-nums text-amber-800">
              {{ formatRupiah(saldoKredit) }}
            </p>
          </div>
        </div>
      </div>
    </section>

    <section class="card overflow-hidden">
      <div class="card-header flex-wrap gap-2">
        <div>
          <h3 class="card-title">Saldo Lebih Pelanggan</h3>
          <p class="mt-0.5 text-xs text-slate-400">
            Deposit dari kelebihan bayar (KAS_BANK) atau pembatalan nota; dapat dialokasikan ke tagihan.
          </p>
        </div>
        <div class="flex items-center gap-3">
          <div class="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-right">
            <p class="text-[10px] font-semibold uppercase tracking-wide text-amber-700">Total Saldo Lebih</p>
            <p class="text-sm font-bold tabular-nums text-amber-900">{{ formatRupiah(creditSummary) }}</p>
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
      </div>

      <div v-if="creditsError" class="p-4">
        <InlineAlert :message="creditsError" />
      </div>
      <div v-else-if="creditsLoading" class="space-y-2 p-4">
        <div v-for="n in 2" :key="n" class="h-9 animate-pulse rounded bg-slate-100" />
      </div>
      <div v-else-if="!credits.length" class="p-4">
        <EmptyState
          title="Belum ada saldo lebih"
          description="Kelebihan pembayaran KAS_BANK atau pembatalan nota akan tampil di sini."
        />
      </div>
      <div v-else class="overflow-x-auto">
        <table class="min-w-full divide-y divide-slate-200 text-sm">
          <thead class="bg-slate-50">
            <tr>
              <th class="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Pelanggan</th>
              <th class="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Sumber</th>
              <th class="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Nominal</th>
              <th class="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Sisa Saldo</th>
              <th class="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Dibuat</th>
              <th v-if="canPay" class="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 bg-white">
            <tr v-for="credit in credits" :key="credit.id">
              <td class="px-4 py-3 font-medium text-slate-800">{{ credit.nama_pelanggan }}</td>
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
        <h3 class="card-title">Tagihan Aktif</h3>
        <span v-if="activeData" class="text-xs text-slate-400">
          {{ bills.length }} tagihan
        </span>
      </div>

      <div v-if="!customerId" class="p-4">
        <EmptyState
          title="Pilih pelanggan"
          description="Tagihan aktif akan dimuat setelah pelanggan dipilih."
        />
      </div>

      <div v-else-if="loadingBills" class="space-y-2 p-4">
        <div v-for="n in 3" :key="n" class="h-10 animate-pulse rounded bg-slate-100" />
      </div>

      <div v-else-if="billsError" class="p-4">
        <InlineAlert :message="billsError" />
        <button type="button" class="btn btn-secondary mt-3" @click="loadBills">
          Coba lagi
        </button>
      </div>

      <div v-else-if="!bills.length" class="p-4">
        <EmptyState
          title="Tidak ada tagihan aktif"
          description="Pelanggan ini tidak memiliki piutang BELUM_LUNAS atau CICILAN."
        />
      </div>

      <div v-else class="overflow-x-auto">
        <table class="min-w-full divide-y divide-slate-200 text-sm">
          <thead class="bg-slate-50">
            <tr>
              <th class="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Invoice</th>
              <th class="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Tanggal</th>
              <th class="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Total Tagihan</th>
              <th class="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Terbayar</th>
              <th class="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Sisa</th>
              <th v-if="canPay" class="w-44 px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Bayar</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 bg-white">
            <tr v-for="bill in bills" :key="bill.id">
              <td class="px-4 py-3">
                <p class="font-mono text-xs font-semibold text-slate-800">{{ bill.nomor_invoice }}</p>
                <span class="badge mt-1 bg-slate-100 text-slate-600">{{ bill.status }}</span>
              </td>
              <td class="px-4 py-3 text-slate-600">{{ formatDateTime(bill.tanggal) }}</td>
              <td class="px-4 py-3 text-right tabular-nums text-slate-600">{{ formatRupiah(bill.total_tagihan) }}</td>
              <td class="px-4 py-3 text-right tabular-nums text-slate-600">{{ formatRupiah(bill.total_terbayar) }}</td>
              <td class="px-4 py-3 text-right font-semibold tabular-nums text-amber-700">{{ formatRupiah(bill.sisa_piutang) }}</td>
              <td v-if="canPay" class="px-4 py-3">
                <div class="flex items-center gap-1.5">
                  <CurrencyInput
                    v-model="allocations[bill.id]"
                    :disabled="submitting"
                  />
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
      <h3 class="card-title">Form Pembayaran</h3>
      <p class="mt-0.5 text-xs text-slate-400">
        Metode Saldo Kredit tidak menambah kas dan tidak membuat entri Arus Kas.
      </p>

      <InlineAlert class="mt-4" :message="formError" />
      <p v-if="errors.alokasi" class="mt-3 text-xs text-rose-600">{{ errors.alokasi }}</p>

      <div class="mt-4 grid gap-4 lg:grid-cols-2">
        <div class="space-y-2">
          <span class="label">Metode Pembayaran</span>
          <div class="grid gap-2 sm:grid-cols-2">
            <label
              class="flex cursor-pointer items-start gap-2 rounded-lg border p-3 text-sm"
              :class="method === 'KAS_BANK' ? 'border-brand-400 bg-brand-50' : 'border-slate-200'"
            >
              <input v-model="method" type="radio" value="KAS_BANK" class="mt-0.5" />
              <span>
                <span class="flex items-center gap-1.5 font-medium text-slate-800">
                  <Banknote class="h-4 w-4" /> Kas / Transfer Bank
                </span>
                <span class="mt-0.5 block text-xs text-slate-500">Menambah saldo sumber uang.</span>
              </span>
            </label>

            <label
              v-if="saldoKredit > 0"
              class="flex cursor-pointer items-start gap-2 rounded-lg border p-3 text-sm"
              :class="method === 'SALDO_KREDIT' ? 'border-amber-400 bg-amber-50' : 'border-slate-200'"
            >
              <input v-model="method" type="radio" value="SALDO_KREDIT" class="mt-0.5" />
              <span>
                <span class="flex items-center gap-1.5 font-medium text-slate-800">
                  <Wallet class="h-4 w-4" /> Gunakan Saldo Kredit
                </span>
                <span class="mt-0.5 block text-xs text-slate-500">
                  Sisa kredit {{ formatRupiah(Math.max(sisaKredit, 0)) }}.
                </span>
              </span>
            </label>
          </div>
        </div>

        <div class="space-y-4">
          <div v-if="method === 'KAS_BANK'">
            <p class="mb-2 text-xs text-slate-500">
              Nominal alokasi boleh melebihi sisa piutang; kelebihannya otomatis dicatat
              sebagai saldo lebih pelanggan.
            </p>
            <label for="receivable-source" class="label">
              Sumber Uang <span class="text-rose-500">*</span>
            </label>
            <select id="receivable-source" v-model="cashSourceId" class="input" :disabled="submitting">
              <option value="" disabled>Pilih sumber uang</option>
              <option v-for="source in cashSources" :key="source.id" :value="source.id">
                {{ source.name }} · {{ formatRupiah(source.current_balance) }}
              </option>
            </select>
            <p v-if="errors.sumber_uang_id" class="mt-1 text-xs text-rose-600">
              {{ errors.sumber_uang_id }}
            </p>
          </div>

          <div v-else class="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
            Saldo kredit tersedia: <strong class="tabular-nums">{{ formatRupiah(saldoKredit) }}</strong>
          </div>

          <div class="grid gap-3 sm:grid-cols-2">
            <div>
              <label for="receivable-date" class="label">
                Tanggal &amp; Jam <span class="text-rose-500">*</span>
              </label>
              <input id="receivable-date" v-model="dateTime" type="datetime-local" class="input" :disabled="submitting" />
              <p v-if="errors.tanggal" class="mt-1 text-xs text-rose-600">{{ errors.tanggal }}</p>
            </div>
            <div>
              <label for="receivable-notes" class="label">Keterangan</label>
              <input id="receivable-notes" v-model="keterangan" type="text" class="input" maxlength="2000" placeholder="Cicilan pertama" :disabled="submitting" />
              <p v-if="errors.keterangan" class="mt-1 text-xs text-rose-600">{{ errors.keterangan }}</p>
            </div>
          </div>
        </div>
      </div>

      <div class="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Total Pembayaran</p>
          <p class="mt-0.5 text-xl font-bold tabular-nums text-brand-900">{{ formatRupiah(allocationTotal) }}</p>
        </div>
        <button type="button" class="btn btn-primary" :disabled="submitting" @click="submit">
          <Loader2 v-if="submitting" class="h-4 w-4 animate-spin" />
          Simpan Pembayaran
        </button>
      </div>
    </section>

    <section v-if="financeStore.receivableAllocations.length" class="card overflow-hidden">
      <div class="card-header">
        <div>
          <h3 class="card-title">Alokasi Saldo Lebih (Sesi Ini)</h3>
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
              <th class="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Pelanggan</th>
              <th class="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Total</th>
              <th class="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Keterangan</th>
              <th class="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 bg-white">
            <tr v-for="payment in financeStore.receivableAllocations" :key="payment.id">
              <td class="px-4 py-3 font-mono text-xs font-semibold text-slate-800">{{ payment.nomor_transaksi }}</td>
              <td class="px-4 py-3 text-slate-600">{{ formatDateTime(payment.tanggal) }}</td>
              <td class="px-4 py-3 text-slate-700">{{ payment.pelanggan?.nama }}</td>
              <td class="px-4 py-3 text-right tabular-nums text-slate-800">{{ formatRupiah(payment.total_nominal) }}</td>
              <td class="px-4 py-3 text-slate-600">{{ payment.keterangan || '—' }}</td>
              <td class="px-4 py-3 text-right">
                <button
                  v-can="'keuangan.piutang.create'"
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

    <section v-if="result" class="card border-emerald-200 bg-emerald-50/60 p-5">
      <div class="flex items-start gap-3">
        <Info class="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
        <div>
          <p class="text-sm font-semibold text-emerald-900">
            Pembayaran {{ result.nomor_transaksi }} tersimpan
          </p>
          <p class="mt-1 text-sm text-emerald-800">
            Total {{ formatRupiah(result.total_nominal) }} via
            {{ result.metode === 'SALDO_KREDIT' ? 'Saldo Kredit' : 'Kas / Transfer Bank' }}.
            {{ result.alokasi?.length ?? 0 }} alokasi tagihan.
          </p>
          <RouterLink
            :to="{ name: 'keuangan-arus-kas' }"
            class="mt-2 inline-block text-xs font-semibold text-emerald-700 hover:underline"
          >
            Lihat Arus Kas →
          </RouterLink>
        </div>
      </div>
    </section>

    <SaldoAllocationModal
      :open="allocationModalOpen"
      kind="piutang"
      :party-id="allocationParty.id"
      :party-name="allocationParty.name"
      :editing="allocationEditing"
      @close="allocationModalOpen = false"
      @saved="handleAllocationSaved"
    />
  </div>
</template>
