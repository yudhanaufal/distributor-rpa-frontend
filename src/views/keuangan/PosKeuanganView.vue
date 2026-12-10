<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ArrowRight, Info, Loader2 } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import CurrencyInput from '@/components/common/CurrencyInput.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import { ApiError } from '@/api/errors'
import { listCashSources, listPosts } from '@/api/endpoints/master'
import { createPosTransaction } from '@/api/endpoints/finance'
import type { CashSource, MasterPost, PostCategory } from '@/api/types/master'
import type {
  PosTransactionData,
  PosTransactionKind,
} from '@/api/types/finance'
import { useFormErrors } from '@/composables/useFormErrors'
import { usePermission } from '@/composables/usePermission'
import { useToastStore } from '@/stores/toast'
import { localDateTimeToIso, nowLocalDateTimeInput } from '@/utils/date'
import { formatRupiah } from '@/utils/format'

interface KindConfig {
  label: string
  category: PostCategory
  permission: string
  masterRoute: string
  direction: 'keluar' | 'masuk'
  description: string
}

const configs: Record<PosTransactionKind, KindConfig> = {
  OPERASIONAL_RPA: {
    label: 'Operasional (RPA)',
    category: 'POS_OP',
    permission: 'keuangan.operasional.create',
    masterRoute: '/master/pos-op',
    direction: 'keluar',
    description: 'Catat pengeluaran operasional RPA; saldo sumber uang berkurang dan tercatat di Arus Kas.',
  },
  OPERASIONAL_LAIN: {
    label: 'Operasional Lain-lain',
    category: 'POS_OP_OTHER',
    permission: 'keuangan.operasional_lain.create',
    masterRoute: '/master/pos-operasional-lain',
    direction: 'keluar',
    description: 'Catat pengeluaran operasional lain-lain; saldo sumber uang berkurang dan tercatat di Arus Kas.',
  },
  PENDAPATAN_LAIN: {
    label: 'Pendapatan Lain-lain',
    category: 'POS_INCOME_OTHER',
    permission: 'keuangan.pendapatan_lain.create',
    masterRoute: '/master/pos-pendapatan-lain',
    direction: 'masuk',
    description: 'Catat pendapatan lain-lain; saldo sumber uang bertambah dan tercatat di Arus Kas.',
  },
}

const route = useRoute()
const toast = useToastStore()
const { can } = usePermission()
const { errors, reset: resetErrors, set: setError, hasErrors } = useFormErrors()

const kind = computed<PosTransactionKind>(
  () => route.meta.financeKind ?? 'OPERASIONAL_RPA',
)
const config = computed(() => configs[kind.value])
const canCreate = computed(() => can(config.value.permission))

const posts = ref<MasterPost[]>([])
const cashSources = ref<CashSource[]>([])
const posId = ref('')
const cashSourceId = ref('')
const nominal = ref<number | null>(null)
const dateTime = ref(nowLocalDateTimeInput())
const keterangan = ref('')

const loadingOptions = ref(true)
const loadingSources = ref(true)
const submitting = ref(false)
const formError = ref<string | null>(null)
const result = ref<PosTransactionData | null>(null)

const selectedSource = computed(
  () => cashSources.value.find((source) => source.id === cashSourceId.value) ?? null,
)

async function loadCashSources(): Promise<void> {
  loadingSources.value = true
  try {
    const response = await listCashSources({ page: 1, limit: 100, is_active: true })
    cashSources.value = response.data
    if (!response.data.some((source) => source.id === cashSourceId.value)) {
      cashSourceId.value = response.data[0]?.id ?? ''
    }
  } catch {
    cashSources.value = []
  } finally {
    loadingSources.value = false
  }
}

async function loadPosts(): Promise<void> {
  loadingOptions.value = true
  try {
    const response = await listPosts({
      page: 1,
      limit: 100,
      category_type: config.value.category,
      is_active: true,
    })
    posts.value = response.data
    if (!response.data.some((post) => post.id === posId.value)) {
      posId.value = ''
    }
  } catch {
    posts.value = []
  } finally {
    loadingOptions.value = false
  }
}

onMounted(async () => {
  await Promise.all([loadCashSources(), loadPosts()])
})

watch(kind, () => {
  posId.value = ''
  nominal.value = null
  keterangan.value = ''
  result.value = null
  formError.value = null
  resetErrors()
  void loadPosts()
})

function validate(): boolean {
  resetErrors()

  if (!posId.value) setError('pos_id', 'Pos wajib dipilih sesuai kategori.')
  if (!cashSourceId.value) setError('sumber_uang_id', 'Sumber uang wajib dipilih.')

  const amount = Number(nominal.value ?? 0)
  if (!nominal.value || !Number.isFinite(amount) || amount <= 0) {
    setError('nominal', 'Nominal harus lebih dari 0.')
  }

  if (!dateTime.value) setError('tanggal', 'Tanggal transaksi wajib diisi.')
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
    result.value = await createPosTransaction({
      jenis: kind.value,
      pos_id: posId.value,
      sumber_uang_id: cashSourceId.value,
      nominal: Number(nominal.value),
      tanggal,
      keterangan: keterangan.value.trim() || undefined,
    })

    toast.success(
      'Transaksi keuangan disimpan',
      `${result.value.nomor_transaksi} sebesar ${formatRupiah(result.value.nominal)}.`,
    )
    nominal.value = null
    keterangan.value = ''
    await loadCashSources()
  } catch (caught) {
    formError.value =
      caught instanceof ApiError
        ? caught.message
        : 'Gagal menyimpan transaksi keuangan.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="space-y-5">
    <PageHeader :title="config.label" :description="config.description">
      <template #actions>
        <RouterLink
          :to="{ name: 'keuangan-arus-kas', query: { jenis_transaksi: kind } }"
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
      :message="`Anda tidak memiliki izin input untuk ${config.label} (${config.permission}).`"
    />

    <InlineAlert
      v-if="!loadingOptions && !posts.length"
      tone="info"
      message="Belum ada pos aktif untuk kategori ini. Tambahkan melalui Master Pos terlebih dahulu."
    />

    <InlineAlert
      v-if="!loadingSources && !cashSources.length"
      tone="info"
      message="Belum ada sumber uang aktif. Tambahkan melalui master Sumber Uang terlebih dahulu."
    />

    <form v-if="canCreate" class="card p-5" novalidate @submit.prevent="submit">
      <InlineAlert :message="formError" />

      <div class="mt-4 grid gap-4 md:grid-cols-2">
        <div>
          <label for="pos-kind" class="label">Kategori Transaksi</label>
          <input id="pos-kind" :value="config.label" type="text" class="input bg-slate-50 text-slate-600" readonly tabindex="-1" />
        </div>

        <div>
          <label for="pos-id" class="label">
            Pos <span class="text-rose-500">*</span>
          </label>
          <select id="pos-id" v-model="posId" class="input" :disabled="submitting || loadingOptions">
            <option value="" disabled>Pilih pos</option>
            <option v-for="post in posts" :key="post.id" :value="post.id">
              {{ post.name }}
            </option>
          </select>
          <p v-if="errors.pos_id" class="mt-1 text-xs text-rose-600">{{ errors.pos_id }}</p>
          <RouterLink
            v-if="!posts.length"
            :to="config.masterRoute"
            class="mt-1 inline-block text-xs font-medium text-brand-600 hover:underline"
          >
            Buka master pos →
          </RouterLink>
        </div>

        <div>
          <label for="pos-source" class="label">
            Sumber Uang <span class="text-rose-500">*</span>
          </label>
          <select id="pos-source" v-model="cashSourceId" class="input" :disabled="submitting">
            <option value="" disabled>Pilih sumber uang</option>
            <option v-for="source in cashSources" :key="source.id" :value="source.id">
              {{ source.name }} · {{ formatRupiah(source.current_balance) }}
            </option>
          </select>
          <p v-if="errors.sumber_uang_id" class="mt-1 text-xs text-rose-600">
            {{ errors.sumber_uang_id }}
          </p>
          <p v-if="selectedSource" class="mt-1 text-xs text-slate-400">
            Saldo saat ini: <span class="tabular-nums">{{ formatRupiah(selectedSource.current_balance) }}</span>
          </p>
        </div>

        <div>
          <label for="pos-date" class="label">
            Tanggal &amp; Jam <span class="text-rose-500">*</span>
          </label>
          <input id="pos-date" v-model="dateTime" type="datetime-local" class="input" :disabled="submitting" />
          <p v-if="errors.tanggal" class="mt-1 text-xs text-rose-600">{{ errors.tanggal }}</p>
        </div>

        <div>
          <label for="pos-nominal" class="label">
            Nominal <span class="text-rose-500">*</span>
          </label>
          <CurrencyInput id="pos-nominal" v-model="nominal" :disabled="submitting" />
          <p v-if="errors.nominal" class="mt-1 text-xs text-rose-600">{{ errors.nominal }}</p>
        </div>

        <div>
          <label for="pos-notes" class="label">Keterangan</label>
          <input id="pos-notes" v-model="keterangan" type="text" class="input" maxlength="2000" placeholder="Pembayaran listrik" :disabled="submitting" />
          <p v-if="errors.keterangan" class="mt-1 text-xs text-rose-600">{{ errors.keterangan }}</p>
        </div>
      </div>

      <div class="mt-5 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p class="text-xs text-slate-400">
          <Info class="mr-1 inline h-3.5 w-3.5" />
          {{ config.direction === 'masuk' ? 'Transaksi ini menambah saldo sumber uang.' : 'Transaksi ini mengurangi saldo sumber uang.' }}
        </p>
        <button type="submit" class="btn btn-primary" :disabled="submitting">
          <Loader2 v-if="submitting" class="h-4 w-4 animate-spin" />
          Simpan Transaksi
        </button>
      </div>
    </form>

    <section v-if="result" class="card border-emerald-200 bg-emerald-50/60 p-5">
      <p class="text-sm font-semibold text-emerald-900">
        {{ result.nomor_transaksi }} tersimpan
      </p>
      <p class="mt-1 text-sm text-emerald-800">
        {{ result.pos?.nama }} · {{ formatRupiah(result.nominal) }} ·
        {{ result.sumber_uang?.nama }}
      </p>
      <RouterLink
        :to="{ name: 'keuangan-arus-kas', query: { jenis_transaksi: kind } }"
        class="mt-2 inline-block text-xs font-semibold text-emerald-700 hover:underline"
      >
        Lihat di Arus Kas →
      </RouterLink>
    </section>
  </div>
</template>
