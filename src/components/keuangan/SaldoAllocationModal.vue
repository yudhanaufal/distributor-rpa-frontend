<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Loader2, Wallet } from '@lucide/vue'
import AppModal from '@/components/common/AppModal.vue'
import CurrencyInput from '@/components/common/CurrencyInput.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import { ApiError } from '@/api/errors'
import {
  createPayableSaldoAllocation,
  createReceivableSaldoAllocation,
  getActivePayables,
  getActiveReceivables,
  getCustomerCredits,
  getSupplierCredits,
  updatePayableSaldoAllocation,
  updateReceivableSaldoAllocation,
} from '@/api/endpoints/finance'
import type {
  PayablePaymentData,
  ReceivablePaymentData,
} from '@/api/types/finance'
import { useFormErrors } from '@/composables/useFormErrors'
import { useToastStore } from '@/stores/toast'
import { isoToLocalDateTimeInput, localDateTimeToIso, nowLocalDateTimeInput } from '@/utils/date'
import { formatDate, formatRupiah } from '@/utils/format'

type Kind = 'piutang' | 'hutang'
type AllocationPayment = ReceivablePaymentData | PayablePaymentData

interface AllocBill {
  id: string
  label: string
  date?: string
  sisa: number
  max: number
  oldAmount: number
}

const props = withDefaults(
  defineProps<{
    open: boolean
    kind: Kind
    partyId: string
    partyName?: string
    editing?: AllocationPayment | null
  }>(),
  {
    partyName: '',
    editing: null,
  },
)

const emit = defineEmits<{ close: []; saved: [payment: AllocationPayment] }>()

const toast = useToastStore()
const { errors, reset: resetErrors, set: setError, hasErrors } = useFormErrors()

const formId = 'saldo-allocation-form'
const bills = ref<AllocBill[]>([])
const allocations = ref<Record<string, number | null>>({})
const availableSaldo = ref(0)
const loading = ref(false)
const loadError = ref<string | null>(null)
const submitting = ref(false)
const formError = ref<string | null>(null)

const dateTime = ref(nowLocalDateTimeInput())
const keterangan = ref('')

const isPiutang = computed(() => props.kind === 'piutang')
const isEditing = computed(() => Boolean(props.editing))
const title = computed(
  () => `${isEditing.value ? 'Ubah' : 'Alokasikan'} Saldo Lebih ${isPiutang.value ? 'Pelanggan' : 'Supplier'}`,
)
const oldTotal = computed(() =>
  (props.editing?.alokasi ?? []).reduce(
    (sum, row) => sum + Number((row as { nominal_dibayar?: number }).nominal_dibayar ?? 0),
    0,
  ),
)
const maxTotal = computed(() => availableSaldo.value + oldTotal.value)
const allocationTotal = computed(() =>
  bills.value.reduce((sum, bill) => sum + Number(allocations.value[bill.id] ?? 0), 0),
)
const remaining = computed(() => maxTotal.value - allocationTotal.value)

function resetState(): void {
  bills.value = []
  allocations.value = {}
  availableSaldo.value = 0
  loadError.value = null
  formError.value = null
  resetErrors()
  keterangan.value = props.editing?.keterangan ?? ''
  dateTime.value = props.editing?.tanggal
    ? isoToLocalDateTimeInput(props.editing.tanggal)
    : nowLocalDateTimeInput()
}

async function loadData(): Promise<void> {
  resetState()
  if (!props.open || !props.partyId) return

  loading.value = true
  try {
    const oldAllocations = (props.editing?.alokasi ?? []) as Array<{
      piutang_id?: string
      hutang_id?: string
      nomor_invoice?: string
      nomor_nota?: string
      nominal_dibayar: number
    }>
    const oldByBill = new Map<string, { amount: number; label?: string }>()
    for (const row of oldAllocations) {
      const billId = isPiutang.value ? row.piutang_id : row.hutang_id
      if (!billId) continue
      oldByBill.set(billId, {
        amount: Number(row.nominal_dibayar ?? 0),
        label: row.nomor_invoice ?? row.nomor_nota,
      })
    }

    if (isPiutang.value) {
      const [billsData, credits] = await Promise.all([
        getActiveReceivables(props.partyId),
        getCustomerCredits(props.partyId),
      ])
      availableSaldo.value = (credits.data ?? []).reduce(
        (sum, credit) => sum + Number(credit.sisa_saldo ?? 0),
        0,
      )
      bills.value = (billsData.tagihan ?? []).map((bill) => {
        const old = oldByBill.get(bill.id)
        return {
          id: bill.id,
          label: bill.nomor_invoice,
          date: bill.tanggal,
          sisa: Number(bill.sisa_piutang ?? 0),
          max: Number(bill.sisa_piutang ?? 0) + (old?.amount ?? 0),
          oldAmount: old?.amount ?? 0,
        }
      })
    } else {
      const [billsData, credits] = await Promise.all([
        getActivePayables(props.partyId),
        getSupplierCredits(props.partyId),
      ])
      availableSaldo.value = (credits.data ?? []).reduce(
        (sum, credit) => sum + Number(credit.sisa_saldo ?? 0),
        0,
      )
      bills.value = (billsData ?? []).map((bill) => {
        const old = oldByBill.get(bill.id)
        return {
          id: bill.id,
          label: bill.nomor_nota,
          date: bill.tanggal,
          sisa: Number(bill.sisa_hutang ?? 0),
          max: Number(bill.sisa_hutang ?? 0) + (old?.amount ?? 0),
          oldAmount: old?.amount ?? 0,
        }
      })
    }

    // Tagihan lama yang sudah lunas tidak muncul di daftar aktif — tetap tampilkan
    // sebagai baris sintetis bila sedang mengubah alokasi.
    const present = new Set(bills.value.map((bill) => bill.id))
    for (const [billId, old] of oldByBill) {
      if (present.has(billId)) continue
      bills.value.push({
        id: billId,
        label: old.label ?? billId,
        sisa: old.amount,
        max: old.amount,
        oldAmount: old.amount,
      })
    }

    const map: Record<string, number | null> = {}
    for (const bill of bills.value) {
      map[bill.id] = bill.oldAmount > 0 ? bill.oldAmount : null
    }
    allocations.value = map
  } catch (caught) {
    loadError.value =
      caught instanceof ApiError ? caught.message : 'Gagal memuat tagihan aktif dan saldo lebih.'
  } finally {
    loading.value = false
  }
}

watch(
  () => [props.open, props.partyId, props.editing?.id] as const,
  ([open]) => {
    if (open) void loadData()
    else resetState()
  },
  { immediate: true },
)

function setFull(bill: AllocBill): void {
  allocations.value[bill.id] = Number(bill.max)
}

function rowError(bill: AllocBill): string | null {
  const value = Number(allocations.value[bill.id] ?? 0)
  if (!Number.isFinite(value) || value < 0) return 'Nominal tidak valid.'
  if (value > bill.max) return `Maksimal ${formatRupiah(bill.max)}.`
  return null
}

function validate(): boolean {
  resetErrors()
  if (!dateTime.value) setError('tanggal', 'Tanggal alokasi wajib diisi.')
  else if (!localDateTimeToIso(dateTime.value)) {
    setError('tanggal', 'Format tanggal & jam tidak valid.')
  }
  if (keterangan.value.trim().length > 2000) {
    setError('keterangan', 'Keterangan maksimal 2000 karakter.')
  }
  for (const bill of bills.value) {
    const message = rowError(bill)
    if (message) setError('alokasi', message)
  }
  if (allocationTotal.value <= 0) {
    setError('alokasi', 'Isi nominal alokasi pada minimal satu tagihan.')
  } else if (allocationTotal.value > maxTotal.value) {
    setError(
      'alokasi',
      `Total alokasi melebihi saldo lebih tersedia (${formatRupiah(maxTotal.value)}).`,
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

  const alokasiPayload = bills.value
    .filter((bill) => Number(allocations.value[bill.id] ?? 0) > 0)
    .map((bill) => ({
      [isPiutang.value ? 'piutang_id' : 'hutang_id']: bill.id,
      nominal_dibayar: Number(allocations.value[bill.id]),
    })) as Array<{ piutang_id?: string; hutang_id?: string; nominal_dibayar: number }>

  try {
    let payment: AllocationPayment
    if (isPiutang.value) {
      const payload = {
        tanggal,
        pelanggan_id: props.partyId,
        keterangan: keterangan.value.trim() || undefined,
        alokasi: alokasiPayload.map((row) => ({
          piutang_id: row.piutang_id as string,
          nominal_dibayar: row.nominal_dibayar,
        })),
      }
      payment = props.editing
        ? await updateReceivableSaldoAllocation(props.editing.id, payload)
        : await createReceivableSaldoAllocation(payload)
    } else {
      const payload = {
        tanggal,
        supplier_id: props.partyId,
        keterangan: keterangan.value.trim() || undefined,
        alokasi: alokasiPayload.map((row) => ({
          hutang_id: row.hutang_id as string,
          nominal_dibayar: row.nominal_dibayar,
        })),
      }
      payment = props.editing
        ? await updatePayableSaldoAllocation(props.editing.id, payload)
        : await createPayableSaldoAllocation(payload)
    }

    toast.success(
      isEditing.value ? 'Alokasi saldo diperbarui' : 'Alokasi saldo disimpan',
      `${payment.nomor_transaksi} · ${formatRupiah(allocationTotal.value)}.`,
    )
    emit('saved', payment)
  } catch (caught) {
    formError.value =
      caught instanceof ApiError ? caught.message : 'Gagal menyimpan alokasi saldo.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <AppModal
    :open="open"
    :title="title"
    :description="`Gunakan saldo lebih ${isPiutang ? 'pelanggan' : 'supplier'} (FIFO) untuk memotong tagihan. Tidak menambah/mengurangi kas maupun Arus Kas.`"
    size="xl"
    :dismissible="!submitting"
    @close="emit('close')"
  >
    <form :id="formId" class="space-y-4" novalidate @submit.prevent="submit">
      <InlineAlert :message="formError" />
      <InlineAlert :message="loadError" />

      <div
        v-if="partyName"
        class="flex items-center justify-between gap-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3"
      >
        <div class="flex items-center gap-2 text-sm text-amber-900">
          <Wallet class="h-4 w-4" />
          <span class="font-medium">{{ partyName }}</span>
        </div>
        <div class="text-right">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-amber-700">
            Saldo Lebih Tersedia
          </p>
          <p class="text-lg font-bold tabular-nums text-amber-900">
            {{ formatRupiah(maxTotal) }}
          </p>
          <p v-if="isEditing && oldTotal > 0" class="text-[11px] text-amber-700">
            Termasuk pengembalian alokasi lama {{ formatRupiah(oldTotal) }}
          </p>
        </div>
      </div>

      <div v-if="loading" class="space-y-2">
        <div v-for="n in 3" :key="n" class="h-10 animate-pulse rounded bg-slate-100" />
      </div>

      <div v-else-if="!loadError && !bills.length" class="rounded-lg border border-slate-200">
        <EmptyState
          title="Tidak ada tagihan aktif"
          :description="`${isPiutang ? 'Pelanggan' : 'Supplier'} ini tidak memiliki tagihan yang belum lunas.`"
        />
      </div>

      <div v-else-if="!loadError" class="overflow-x-auto rounded-lg border border-slate-200">
        <table class="min-w-full divide-y divide-slate-200 text-sm">
          <thead class="bg-slate-50">
            <tr>
              <th class="px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {{ isPiutang ? 'Invoice' : 'Nota' }}
              </th>
              <th class="px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Tanggal</th>
              <th class="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Sisa Tagihan</th>
              <th class="w-52 px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Alokasi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 bg-white">
            <tr v-for="bill in bills" :key="bill.id">
              <td class="px-3 py-2.5">
                <p class="font-mono text-xs font-semibold text-slate-800">{{ bill.label }}</p>
                <p v-if="bill.oldAmount > 0" class="text-[11px] text-amber-600">
                  Alokasi lama: {{ formatRupiah(bill.oldAmount) }}
                </p>
              </td>
              <td class="px-3 py-2.5 text-slate-600">{{ formatDate(bill.date) }}</td>
              <td class="px-3 py-2.5 text-right tabular-nums text-slate-600">
                <span class="block font-semibold">{{ formatRupiah(bill.max) }}</span>
              </td>
              <td class="px-3 py-2.5">
                <div class="flex items-center gap-1.5">
                  <CurrencyInput v-model="allocations[bill.id]" :disabled="submitting" />
                  <button
                    type="button"
                    class="btn btn-secondary shrink-0 px-2 py-1.5 text-[11px]"
                    :disabled="submitting"
                    @click="setFull(bill)"
                  >
                    Penuh
                  </button>
                </div>
                <p v-if="rowError(bill)" class="mt-1 text-right text-xs text-rose-600">
                  {{ rowError(bill) }}
                </p>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <p v-if="errors.alokasi" class="text-xs text-rose-600">{{ errors.alokasi }}</p>

      <div class="grid gap-4 sm:grid-cols-2">
        <div>
          <label :for="`${formId}-date`" class="label">
            Tanggal &amp; Jam <span class="text-rose-500">*</span>
          </label>
          <input
            :id="`${formId}-date`"
            v-model="dateTime"
            type="datetime-local"
            class="input"
            :disabled="submitting"
          />
          <p v-if="errors.tanggal" class="mt-1 text-xs text-rose-600">{{ errors.tanggal }}</p>
        </div>
        <div>
          <label :for="`${formId}-notes`" class="label">Keterangan</label>
          <input
            :id="`${formId}-notes`"
            v-model="keterangan"
            type="text"
            class="input"
            maxlength="2000"
            placeholder="Alokasi saldo lebih"
            :disabled="submitting"
          />
          <p v-if="errors.keterangan" class="mt-1 text-xs text-rose-600">{{ errors.keterangan }}</p>
        </div>
      </div>
    </form>

    <template #footer>
      <div class="mr-auto text-left text-xs text-slate-500">
        <p>
          Total alokasi:
          <strong class="tabular-nums text-slate-800">{{ formatRupiah(allocationTotal) }}</strong>
        </p>
        <p :class="remaining < 0 ? 'text-rose-600' : ''">
          Sisa saldo lebih setelah alokasi:
          <strong class="tabular-nums">{{ formatRupiah(Math.max(remaining, 0)) }}</strong>
        </p>
      </div>
      <button type="button" class="btn btn-secondary" :disabled="submitting" @click="emit('close')">
        Batal
      </button>
      <button
        type="submit"
        :form="formId"
        class="btn btn-primary"
        :disabled="submitting || loading || Boolean(loadError) || !bills.length"
      >
        <Loader2 v-if="submitting" class="h-4 w-4 animate-spin" />
        Simpan Alokasi
      </button>
    </template>
  </AppModal>
</template>
