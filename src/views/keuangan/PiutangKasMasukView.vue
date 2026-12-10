<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { Banknote, Info, Loader2, RefreshCw, Wallet } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import CurrencyInput from '@/components/common/CurrencyInput.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import { ApiError } from '@/api/errors'
import { listCashSources, listCustomers } from '@/api/endpoints/master'
import {
  createReceivablePayment,
  getActiveReceivables,
} from '@/api/endpoints/finance'
import type { CashSource, Customer } from '@/api/types/master'
import type {
  ActiveReceivablesData,
  ReceivableBill,
  ReceivablePaymentData,
  ReceivablePaymentMethod,
} from '@/api/types/finance'
import { useFormErrors } from '@/composables/useFormErrors'
import { usePermission } from '@/composables/usePermission'
import { useToastStore } from '@/stores/toast'
import { localDateTimeToIso, nowLocalDateTimeInput } from '@/utils/date'
import { formatDateTime, formatRupiah } from '@/utils/format'

const toast = useToastStore()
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

let activeRequest = 0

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
})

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
  if (value > Number(bill.sisa_piutang)) {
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
                    placeholder="0"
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
  </div>
</template>
