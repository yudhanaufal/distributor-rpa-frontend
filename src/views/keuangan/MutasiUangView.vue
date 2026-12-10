<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { ArrowRight, Loader2, RefreshCw } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import CurrencyInput from '@/components/common/CurrencyInput.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import { ApiError } from '@/api/errors'
import { listCashSources } from '@/api/endpoints/master'
import { createCashTransfer } from '@/api/endpoints/finance'
import type { CashSource } from '@/api/types/master'
import type { CashTransferData } from '@/api/types/finance'
import { useFormErrors } from '@/composables/useFormErrors'
import { usePermission } from '@/composables/usePermission'
import { useToastStore } from '@/stores/toast'
import { localDateTimeToIso, nowLocalDateTimeInput } from '@/utils/date'
import { formatDateTime, formatRupiah } from '@/utils/format'

const toast = useToastStore()
const { can } = usePermission()
const { errors, reset: resetErrors, set: setError, hasErrors } = useFormErrors()

const canCreate = computed(() => can('keuangan.mutasi_sumber_uang.create'))

const cashSources = ref<CashSource[]>([])
const loadingSources = ref(true)
const originId = ref('')
const destinationId = ref('')
const nominal = ref<number | null>(null)
const dateTime = ref(nowLocalDateTimeInput())
const keterangan = ref('')

const submitting = ref(false)
const formError = ref<string | null>(null)
const result = ref<CashTransferData | null>(null)

const origin = computed(
  () => cashSources.value.find((source) => source.id === originId.value) ?? null,
)
const destination = computed(
  () => cashSources.value.find((source) => source.id === destinationId.value) ?? null,
)
const destinationOptions = computed(() =>
  cashSources.value.filter((source) => source.id !== originId.value),
)

async function loadCashSources(): Promise<void> {
  loadingSources.value = true
  try {
    const response = await listCashSources({ page: 1, limit: 100, is_active: true })
    cashSources.value = response.data

    if (!response.data.some((source) => source.id === originId.value)) {
      originId.value = response.data[0]?.id ?? ''
    }
    if (
      destinationId.value === originId.value ||
      !response.data.some((source) => source.id === destinationId.value)
    ) {
      destinationId.value =
        response.data.find((source) => source.id !== originId.value)?.id ?? ''
    }
  } catch {
    cashSources.value = []
  } finally {
    loadingSources.value = false
  }
}

onMounted(loadCashSources)

watch(originId, () => {
  if (destinationId.value === originId.value) destinationId.value = ''
})

function validate(): boolean {
  resetErrors()

  if (!originId.value) setError('origin', 'Sumber uang asal wajib dipilih.')
  if (!destinationId.value) setError('destination', 'Sumber uang tujuan wajib dipilih.')
  if (originId.value && originId.value === destinationId.value) {
    setError('destination', 'Sumber uang asal dan tujuan harus berbeda.')
  }

  const amount = Number(nominal.value ?? 0)
  if (!nominal.value || !Number.isFinite(amount) || amount <= 0) {
    setError('nominal', 'Nominal harus lebih dari 0.')
  } else if (origin.value && amount > Number(origin.value.current_balance)) {
    setError('nominal', 'Nominal melebihi saldo sumber uang asal.')
  }

  if (!dateTime.value) setError('tanggal', 'Tanggal mutasi wajib diisi.')
  else if (!localDateTimeToIso(dateTime.value)) {
    setError('tanggal', 'Format tanggal & jam tidak valid.')
  }

  if (keterangan.value.trim().length > 2000) {
    setError('keterangan', 'Keterangan maksimal 2000 karakter.')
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
    result.value = await createCashTransfer({
      sumber_uang_asal_id: originId.value,
      sumber_uang_tujuan_id: destinationId.value,
      nominal: Number(nominal.value),
      tanggal,
      keterangan: keterangan.value.trim() || undefined,
    })

    toast.success(
      'Mutasi sumber uang disimpan',
      `${result.value.nomor_transaksi} sebesar ${formatRupiah(result.value.nominal)}.`,
    )
    nominal.value = null
    keterangan.value = ''
    await loadCashSources()
  } catch (caught) {
    formError.value =
      caught instanceof ApiError ? caught.message : 'Gagal menyimpan mutasi sumber uang.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="Mutasi Antar Sumber Uang"
      description="Pindahkan dana antar kas/bank. Bukan pendapatan atau biaya; Arus Kas mencatat dua baris dengan nomor yang sama."
    >
      <template #actions>
        <RouterLink
          :to="{ name: 'keuangan-arus-kas', query: { jenis_transaksi: 'MUTASI_ANTAR_SUMBER_UANG' } }"
          class="btn btn-secondary"
        >
          Lihat Arus Kas
          <ArrowRight class="h-4 w-4" />
        </RouterLink>
      </template>
    </PageHeader>

    <InlineAlert
      v-if="!canCreate"
      tone="info"
      message="Anda tidak memiliki izin input mutasi sumber uang (keuangan.mutasi_sumber_uang.create)."
    />

    <InlineAlert
      v-if="!loadingSources && cashSources.length < 2"
      tone="info"
      message="Mutasi memerlukan minimal dua sumber uang aktif. Tambahkan sumber uang terlebih dahulu."
    />

    <form v-if="canCreate" class="card p-5" novalidate @submit.prevent="submit">
      <InlineAlert :message="formError" />

      <div class="mt-4 grid gap-4 md:grid-cols-2">
        <div>
          <label for="transfer-origin" class="label">
            Sumber Uang Asal <span class="text-rose-500">*</span>
          </label>
          <select id="transfer-origin" v-model="originId" class="input" :disabled="submitting || loadingSources">
            <option value="" disabled>Pilih sumber asal</option>
            <option v-for="source in cashSources" :key="source.id" :value="source.id">
              {{ source.name }} · {{ formatRupiah(source.current_balance) }}
            </option>
          </select>
          <p v-if="errors.origin" class="mt-1 text-xs text-rose-600">{{ errors.origin }}</p>
          <p v-if="origin" class="mt-1 text-xs text-slate-400">
            Saldo asal: <span class="tabular-nums">{{ formatRupiah(origin.current_balance) }}</span>
          </p>
        </div>

        <div>
          <label for="transfer-destination" class="label">
            Sumber Uang Tujuan <span class="text-rose-500">*</span>
          </label>
          <select id="transfer-destination" v-model="destinationId" class="input" :disabled="submitting || loadingSources">
            <option value="" disabled>Pilih sumber tujuan</option>
            <option v-for="source in destinationOptions" :key="source.id" :value="source.id">
              {{ source.name }} · {{ formatRupiah(source.current_balance) }}
            </option>
          </select>
          <p v-if="errors.destination" class="mt-1 text-xs text-rose-600">
            {{ errors.destination }}
          </p>
          <p v-if="destination" class="mt-1 text-xs text-slate-400">
            Saldo tujuan: <span class="tabular-nums">{{ formatRupiah(destination.current_balance) }}</span>
          </p>
        </div>

        <div>
          <label for="transfer-date" class="label">
            Tanggal &amp; Jam <span class="text-rose-500">*</span>
          </label>
          <input id="transfer-date" v-model="dateTime" type="datetime-local" class="input" :disabled="submitting" />
          <p v-if="errors.tanggal" class="mt-1 text-xs text-rose-600">{{ errors.tanggal }}</p>
        </div>

        <div>
          <label for="transfer-nominal" class="label">
            Nominal <span class="text-rose-500">*</span>
          </label>
          <CurrencyInput id="transfer-nominal" v-model="nominal" :disabled="submitting" />
          <p v-if="errors.nominal" class="mt-1 text-xs text-rose-600">{{ errors.nominal }}</p>
        </div>

        <div class="md:col-span-2">
          <label for="transfer-notes" class="label">Keterangan</label>
          <input id="transfer-notes" v-model="keterangan" type="text" class="input" maxlength="2000" placeholder="Setor tunai ke bank" :disabled="submitting" />
          <p v-if="errors.keterangan" class="mt-1 text-xs text-rose-600">{{ errors.keterangan }}</p>
        </div>
      </div>

      <div class="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
        <button type="button" class="btn btn-secondary" :disabled="loadingSources" @click="loadCashSources">
          <RefreshCw class="h-4 w-4" :class="loadingSources ? 'animate-spin' : ''" />
          Muat Saldo
        </button>
        <button type="submit" class="btn btn-primary" :disabled="submitting">
          <Loader2 v-if="submitting" class="h-4 w-4 animate-spin" />
          Simpan Mutasi
        </button>
      </div>
    </form>

    <section v-if="result" class="card border-emerald-200 bg-emerald-50/60 p-5">
      <p class="text-sm font-semibold text-emerald-900">
        {{ result.nomor_transaksi }} tersimpan
      </p>
      <p class="mt-1 text-sm text-emerald-800">
        {{ result.sumber_uang_asal?.nama }} → {{ result.sumber_uang_tujuan?.nama }} ·
        {{ formatRupiah(result.nominal) }}
      </p>
      <p class="mt-0.5 text-xs text-emerald-700">
        {{ formatDateTime(result.tanggal) }}
        <span v-if="result.keterangan"> · {{ result.keterangan }}</span>
      </p>
      <RouterLink
        :to="{ name: 'keuangan-arus-kas', query: { jenis_transaksi: 'MUTASI_ANTAR_SUMBER_UANG' } }"
        class="mt-2 inline-block text-xs font-semibold text-emerald-700 hover:underline"
      >
        Lihat di Arus Kas →
      </RouterLink>
    </section>
  </div>
</template>
