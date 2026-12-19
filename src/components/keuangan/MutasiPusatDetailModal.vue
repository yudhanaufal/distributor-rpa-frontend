<script setup lang="ts">
import { ref, watch } from 'vue'
import { Loader2 } from '@lucide/vue'
import AppModal from '@/components/common/AppModal.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import { ApiError } from '@/api/errors'
import { getCentralMutation } from '@/api/endpoints/centralFund'
import type { CentralMutationData } from '@/api/types/centralFund'
import {
  mutationFundFlow,
  mutationStatusLabel,
  mutationStatusTone,
  mutationTypeLabel,
  mutationTypeTone,
} from '@/utils/centralFund'
import { formatDateTime, formatRupiah } from '@/utils/format'

const props = defineProps<{
  open: boolean
  mutationId: string | null
}>()

const emit = defineEmits<{ close: [] }>()

const loading = ref(false)
const error = ref<string | null>(null)
const mutation = ref<CentralMutationData | null>(null)
let requestId = 0

async function load(): Promise<void> {
  if (!props.mutationId) return
  const current = ++requestId
  loading.value = true
  error.value = null
  mutation.value = null
  try {
    const data = await getCentralMutation(props.mutationId)
    if (current !== requestId) return
    mutation.value = data
  } catch (caught) {
    if (current !== requestId) return
    error.value = caught instanceof ApiError ? caught.message : 'Gagal memuat detail mutasi.'
  } finally {
    if (current === requestId) loading.value = false
  }
}

watch(
  () => [props.open, props.mutationId] as const,
  ([open, id]) => {
    if (open && id) {
      void load()
    } else {
      requestId += 1
      mutation.value = null
      error.value = null
      loading.value = false
    }
  },
  { immediate: true },
)
</script>

<template>
  <AppModal
    :open="open"
    title="Detail Mutasi Pusat"
    :description="mutation?.transaction_number ?? 'Memuat data mutasi…'"
    size="lg"
    @close="emit('close')"
  >
    <div v-if="loading" class="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
      <Loader2 class="h-4 w-4 animate-spin" />
      Memuat detail mutasi…
    </div>

    <div v-else-if="error" class="space-y-3">
      <InlineAlert :message="error" />
      <button type="button" class="btn btn-secondary" @click="load">Coba lagi</button>
    </div>

    <div v-else-if="mutation" class="space-y-4">
      <div class="flex flex-wrap items-center gap-2">
        <span
          class="badge ring-1 ring-inset"
          :class="mutationTypeTone(mutation.type)"
        >
          {{ mutationTypeLabel(mutation.type) }}
        </span>
        <span
          class="badge ring-1 ring-inset"
          :class="mutationStatusTone(mutation.status)"
        >
          {{ mutationStatusLabel(mutation.status) }}
        </span>
        <span
          v-if="mutation.causes_negative"
          class="badge bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200"
        >
          Saldo minus
        </span>
        <span
          v-if="mutation.status_pinjaman"
          class="badge bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200"
        >
          Pinjaman: {{ mutation.status_pinjaman }}
        </span>
      </div>

      <dl class="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
        <div>
          <dt class="text-xs font-semibold uppercase tracking-wide text-slate-500">Tanggal Mutasi</dt>
          <dd class="mt-0.5 text-slate-800">{{ mutation.mutation_date }}</dd>
        </div>
        <div>
          <dt class="text-xs font-semibold uppercase tracking-wide text-slate-500">Nomor Transaksi</dt>
          <dd class="mt-0.5 font-mono text-xs font-semibold text-slate-800">
            {{ mutation.transaction_number || '—' }}
          </dd>
        </div>
        <div>
          <dt class="text-xs font-semibold uppercase tracking-wide text-slate-500">Nominal</dt>
          <dd class="mt-0.5 font-semibold tabular-nums text-slate-900">
            {{ formatRupiah(mutation.amount) }}
          </dd>
        </div>
        <div>
          <dt class="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Pengaruh Saldo Pusat
          </dt>
          <dd
            class="mt-0.5 font-semibold tabular-nums"
            :class="
              Number(mutation.central_delta) > 0
                ? 'text-emerald-700'
                : Number(mutation.central_delta) < 0
                  ? 'text-rose-700'
                  : 'text-slate-600'
            "
          >
            {{ Number(mutation.central_delta) > 0 ? '+' : '' }}
            {{ formatRupiah(mutation.central_delta) }}
          </dd>
        </div>
        <div class="sm:col-span-2">
          <dt class="text-xs font-semibold uppercase tracking-wide text-slate-500">Alur Dana</dt>
          <dd class="mt-0.5 text-slate-800">{{ mutationFundFlow(mutation) }}</dd>
        </div>
        <div v-if="mutation.source">
          <dt class="text-xs font-semibold uppercase tracking-wide text-slate-500">Sumber</dt>
          <dd class="mt-0.5 text-slate-800">{{ mutation.source }}</dd>
        </div>
        <div>
          <dt class="text-xs font-semibold uppercase tracking-wide text-slate-500">Dicatat Oleh</dt>
          <dd class="mt-0.5 text-slate-800">{{ mutation.created_by_name || '—' }}</dd>
        </div>
        <div class="sm:col-span-2">
          <dt class="text-xs font-semibold uppercase tracking-wide text-slate-500">Keterangan</dt>
          <dd class="mt-0.5 whitespace-pre-line text-slate-700">
            {{ mutation.notes || '—' }}
          </dd>
        </div>
        <div v-if="mutation.saldo_pusat_setelah !== undefined && mutation.saldo_pusat_setelah !== null">
          <dt class="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Saldo Pusat Setelah
          </dt>
          <dd class="mt-0.5 tabular-nums text-slate-800">
            {{ formatRupiah(mutation.saldo_pusat_setelah) }}
          </dd>
        </div>
        <div
          v-if="mutation.saldo_dana_asal_setelah !== undefined && mutation.saldo_dana_asal_setelah !== null"
        >
          <dt class="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Saldo Dana Asal Setelah
          </dt>
          <dd class="mt-0.5 tabular-nums text-slate-800">
            {{ formatRupiah(mutation.saldo_dana_asal_setelah) }}
          </dd>
        </div>
        <div
          v-if="mutation.saldo_dana_tujuan_setelah !== undefined && mutation.saldo_dana_tujuan_setelah !== null"
        >
          <dt class="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Saldo Dana Tujuan Setelah
          </dt>
          <dd class="mt-0.5 tabular-nums text-slate-800">
            {{ formatRupiah(mutation.saldo_dana_tujuan_setelah) }}
          </dd>
        </div>
        <div v-if="mutation.reference_number">
          <dt class="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Referensi
          </dt>
          <dd class="mt-0.5 font-mono text-xs text-slate-700">
            {{ mutation.reference_number }}
          </dd>
        </div>
        <div v-if="mutation.reversal_reason">
          <dt class="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Alasan Pembalikan
          </dt>
          <dd class="mt-0.5 text-slate-700">{{ mutation.reversal_reason }}</dd>
        </div>
        <div>
          <dt class="text-xs font-semibold uppercase tracking-wide text-slate-500">Dibuat Pada</dt>
          <dd class="mt-0.5 text-slate-700">{{ formatDateTime(mutation.created_at) }}</dd>
        </div>
        <div>
          <dt class="text-xs font-semibold uppercase tracking-wide text-slate-500">Diperbarui Pada</dt>
          <dd class="mt-0.5 text-slate-700">{{ formatDateTime(mutation.updated_at) }}</dd>
        </div>
      </dl>
    </div>

    <template #footer>
      <button type="button" class="btn btn-secondary" @click="emit('close')">Tutup</button>
    </template>
  </AppModal>
</template>
