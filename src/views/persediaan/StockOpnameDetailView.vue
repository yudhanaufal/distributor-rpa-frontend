<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ArrowLeft, CheckCircle2, Loader2, Plus, RefreshCw } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import AppModal from '@/components/common/AppModal.vue'
import CancelReasonModal from '@/components/common/CancelReasonModal.vue'
import ProductPicker from '@/components/common/ProductPicker.vue'
import NumberInput from '@/components/common/NumberInput.vue'
import { ApiError } from '@/api/errors'
import {
  cancelStockOpname,
  getStockOpname,
  patchStockOpnameItems,
  reconcileStockOpname,
} from '@/api/endpoints/stockOpname'
import type { Item } from '@/api/types/master'
import type {
  OpnameDetailData,
  OpnameItemData,
  OpnameStatus,
  OpnameType,
} from '@/api/types/stockOpname'
import { usePermission } from '@/composables/usePermission'
import { useToastStore } from '@/stores/toast'
import { formatDate, formatDateTime, formatNumber, formatRupiah } from '@/utils/format'

interface ItemDraft {
  physical_qty: number | null
  notes: string
}

const route = useRoute()
const toast = useToastStore()
const { can } = usePermission()

const opnameId = computed(() => String(route.params.id ?? ''))

const detail = ref<OpnameDetailData | null>(null)
const drafts = ref<Record<string, ItemDraft>>({})
const loading = ref(false)
const error = ref<string | null>(null)
const actionError = ref<string | null>(null)
const saving = ref(false)
const addingItem = ref(false)

const canWrite = computed(() => can('persediaan.stock_opname.write'))
const canReconcile = computed(() => can('persediaan.stock_opname.reconcile'))
const canCancel = computed(() => can('persediaan.stock_opname.cancel'))

const isFinalized = computed(
  () => detail.value?.status === 'COMPLETED' || detail.value?.status === 'CANCELLED',
)
const editable = computed(() => Boolean(detail.value) && !isFinalized.value && canWrite.value)
const isParsial = computed(() => detail.value?.opname_type === 'PARSIAL')
const canAddItem = computed(
  () => editable.value && isParsial.value && !addingItem.value,
)

function initDrafts(data: OpnameDetailData): void {
  const map: Record<string, ItemDraft> = {}
  for (const item of data.items ?? []) {
    map[item.id] = {
      physical_qty: item.physical_qty,
      notes: item.notes ?? '',
    }
  }
  drafts.value = map
}

async function load(): Promise<void> {
  if (!opnameId.value) return
  loading.value = true
  error.value = null
  actionError.value = null

  try {
    const data = await getStockOpname(opnameId.value)
    detail.value = data
    initDrafts(data)
  } catch (caught) {
    detail.value = null
    error.value =
      caught instanceof ApiError ? caught.message : 'Gagal memuat detail stock opname.'
  } finally {
    loading.value = false
  }
}

onMounted(load)
watch(opnameId, () => {
  void load()
})

function statusConfig(status: OpnameStatus) {
  switch (status) {
    case 'DRAFT':
      return { label: 'Draft', classes: 'bg-slate-100 text-slate-600 ring-slate-200', dot: 'bg-slate-400' }
    case 'COUNTING':
      return { label: 'Penghitungan', classes: 'bg-amber-50 text-amber-700 ring-amber-200', dot: 'bg-amber-500' }
    case 'COMPLETED':
      return { label: 'Selesai', classes: 'bg-emerald-50 text-emerald-700 ring-emerald-200', dot: 'bg-emerald-500' }
    case 'CANCELLED':
      return { label: 'Dibatalkan', classes: 'bg-rose-50 text-rose-700 ring-rose-200', dot: 'bg-rose-500' }
    default:
      return { label: status, classes: 'bg-slate-100 text-slate-600 ring-slate-200', dot: 'bg-slate-400' }
  }
}

function typeLabel(type: OpnameType): string {
  return type === 'FULL' ? 'FULL — Semua SKU aktif' : 'PARSIAL — Berdasarkan filter'
}

function draftQty(item: OpnameItemData): number | null {
  const value = drafts.value[item.id]?.physical_qty
  if (value === null || value === undefined) return null
  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric : null
}

function previewDiff(item: OpnameItemData): number | null {
  if (!editable.value) {
    return item.difference_qty === null || item.difference_qty === undefined
      ? null
      : Number(item.difference_qty)
  }
  const qty = draftQty(item)
  if (qty === null) return null
  return qty - Number(item.system_qty ?? 0)
}

function formatDiff(value: number | null): string {
  if (value === null) return '—'
  if (value > 0) return `+${formatNumber(value)}`
  return formatNumber(value)
}

function previewDiffValue(item: OpnameItemData): number | null {
  if (!editable.value) {
    if (item.difference_value !== null && item.difference_value !== undefined) {
      return Number(item.difference_value)
    }
  }
  const diff = previewDiff(item)
  if (diff === null) return null
  if (item.last_buy_price === null || item.last_buy_price === undefined) return null
  const price = Number(item.last_buy_price)
  if (!Number.isFinite(price)) return null
  return diff * price
}

function formatSignedRupiah(value: number | null): string {
  if (value === null) return '—'
  if (value > 0) return `+ ${formatRupiah(value)}`
  return formatRupiah(value)
}

function diffClass(value: number | null): string {
  if (value === null || value === 0) return 'text-slate-600'
  return value > 0 ? 'text-emerald-700' : 'text-rose-700'
}

function onQtyChange(itemId: string, value: number | null): void {
  if (!drafts.value[itemId]) {
    drafts.value[itemId] = { physical_qty: null, notes: '' }
  }
  drafts.value[itemId].physical_qty = value
}

function isCounted(item: OpnameItemData): boolean {
  const value = item.physical_qty
  return value !== null && value !== undefined
}

function itemCountedLabel(item: OpnameItemData): string {
  if (!isCounted(item)) return 'Belum dihitung'
  if (item.counted_at) return `Dihitung ${formatDateTime(item.counted_at)}`
  return 'Sudah dihitung'
}

async function saveCount(): Promise<void> {
  if (!detail.value || saving.value) return
  actionError.value = null

  const items: {
    stock_opname_item_id: string
    physical_qty: number
    notes?: string
  }[] = []

  for (const item of detail.value.items ?? []) {
    const draft = drafts.value[item.id]
    if (!draft || draft.physical_qty === null) continue

    const qty = Number(draft.physical_qty)
    if (!Number.isFinite(qty) || qty < 0) {
      actionError.value = `Qty fisik ${item.name} tidak valid (wajib ≥ 0).`
      return
    }
    const notes = draft.notes.trim()
    if (notes.length > 500) {
      actionError.value = `Catatan ${item.name} maksimal 500 karakter.`
      return
    }
    items.push({
      stock_opname_item_id: item.id,
      physical_qty: qty,
      notes: notes || undefined,
    })
  }

  if (!items.length) {
    actionError.value = 'Isi minimal satu Qty Fisik sebelum menyimpan hasil hitung.'
    return
  }

  saving.value = true
  try {
    const updated = await patchStockOpnameItems(opnameId.value, { items })
    detail.value = updated
    initDrafts(updated)
    toast.success('Hasil hitung disimpan', `${items.length} item diperbarui.`)
  } catch (caught) {
    actionError.value =
      caught instanceof ApiError ? caught.message : 'Gagal menyimpan hasil hitung.'
  } finally {
    saving.value = false
  }
}

async function addItem(item: Item): Promise<void> {
  if (!detail.value || addingItem.value) return
  addingItem.value = true
  actionError.value = null
  try {
    const updated = await patchStockOpnameItems(opnameId.value, {
      add_items: [{ item_id: item.id }],
    })
    detail.value = updated
    initDrafts(updated)
    toast.success('Barang ditambahkan ke sesi', item.name)
  } catch (caught) {
    actionError.value =
      caught instanceof ApiError ? caught.message : 'Gagal menambah barang ke sesi.'
  } finally {
    addingItem.value = false
  }
}

const reconcileOpen = ref(false)
const reconcileNotes = ref('')
const reconcileSubmitting = ref(false)
const reconcileError = ref<string | null>(null)

function openReconcile(): void {
  reconcileNotes.value = ''
  reconcileError.value = null
  reconcileOpen.value = true
}

async function submitReconcile(): Promise<void> {
  if (reconcileSubmitting.value) return
  reconcileSubmitting.value = true
  reconcileError.value = null
  try {
    const result = await reconcileStockOpname(opnameId.value, {
      notes: reconcileNotes.value.trim() || undefined,
    })
    toast.success(
      'Stock opname direkonsiliasi',
      `${result.opname_number} selesai. Stok fisik disesuaikan tanpa jurnal keuangan.`,
    )
    reconcileOpen.value = false
    await load()
  } catch (caught) {
    reconcileError.value =
      caught instanceof ApiError ? caught.message : 'Gagal merekonsiliasi stock opname.'
  } finally {
    reconcileSubmitting.value = false
  }
}

const cancelOpen = ref(false)
const cancelSubmitting = ref(false)
const cancelError = ref<string | null>(null)

function openCancel(): void {
  cancelError.value = null
  cancelOpen.value = true
}

async function confirmCancel(reason: string): Promise<void> {
  if (cancelSubmitting.value) return
  cancelSubmitting.value = true
  cancelError.value = null
  try {
    const updated = await cancelStockOpname(opnameId.value, { cancel_reason: reason })
    detail.value = updated
    initDrafts(updated)
    cancelOpen.value = false
    toast.success('Sesi stock opname dibatalkan', updated.opname_number)
  } catch (caught) {
    cancelError.value =
      caught instanceof ApiError ? caught.message : 'Gagal membatalkan sesi opname.'
  } finally {
    cancelSubmitting.value = false
  }
}

const uncountedCount = computed(() =>
  (detail.value?.items ?? []).filter((item) => !isCounted(item)).length,
)
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      :title="detail ? `Stock Opname ${detail.opname_number}` : 'Detail Stock Opname'"
      description="Input hasil hitung fisik, tambah barang (khusus PARSIAL), lalu rekonsiliasi penyesuaian stok."
    >
      <template #actions>
        <button
          type="button"
          class="btn btn-secondary"
          :disabled="loading"
          @click="load"
        >
          <RefreshCw class="h-4 w-4" :class="loading ? 'animate-spin' : ''" />
          Muat Ulang
        </button>
        <button
          v-if="detail && !isFinalized"
          v-can="'persediaan.stock_opname.reconcile'"
          type="button"
          class="btn btn-primary"
          :disabled="loading"
          @click="openReconcile"
        >
          <CheckCircle2 class="h-4 w-4" />
          Rekonsiliasi
        </button>
        <button
          v-if="detail && !isFinalized"
          v-can="'persediaan.stock_opname.cancel'"
          type="button"
          class="btn btn-danger"
          :disabled="loading"
          @click="openCancel"
        >
          Batalkan Sesi
        </button>
        <RouterLink :to="{ name: 'persediaan-stock-opname' }" class="btn btn-secondary">
          <ArrowLeft class="h-4 w-4" />
          Kembali
        </RouterLink>
      </template>
    </PageHeader>

    <div v-if="loading && !detail" class="card space-y-3 p-5">
      <div v-for="n in 5" :key="n" class="h-10 animate-pulse rounded bg-slate-100" />
    </div>

    <div v-else-if="error" class="card p-6">
      <InlineAlert :message="error" />
      <div class="mt-4 flex gap-2">
        <button type="button" class="btn btn-secondary" @click="load">Coba Lagi</button>
        <RouterLink :to="{ name: 'persediaan-stock-opname' }" class="btn btn-secondary">
          Kembali ke Daftar
        </RouterLink>
      </div>
    </div>

    <template v-else-if="detail">
      <InlineAlert :message="actionError" />

      <InlineAlert
        v-if="detail.status === 'CANCELLED'"
        :message="`Sesi dibatalkan${detail.cancelled_at ? ` pada ${formatDateTime(detail.cancelled_at)}` : ''}. Alasan: ${detail.cancel_reason || '—'}. Stok tidak berubah.`"
      />

      <InlineAlert
        v-if="detail.status === 'COMPLETED'"
        tone="info"
        :message="`Sesi selesai${detail.completed_at ? ` pada ${formatDateTime(detail.completed_at)}` : ''}. Mutasi STOCK_OPNAME, penyesuaian batch FIFO, dan stok barang telah diterapkan.`"
      />

      <section class="card p-5">
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Nomor Opname</p>
            <p class="mt-0.5 font-mono text-sm font-semibold text-slate-900">{{ detail.opname_number }}</p>
          </div>
          <div>
            <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Tanggal Opname</p>
            <p class="mt-0.5 text-sm text-slate-700">{{ formatDate(detail.opname_date) }}</p>
          </div>
          <div>
            <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Tipe</p>
            <p class="mt-0.5 text-sm text-slate-700">{{ typeLabel(detail.opname_type) }}</p>
          </div>
          <div>
            <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Status</p>
            <div class="mt-1">
              <span class="badge ring-1 ring-inset" :class="statusConfig(detail.status).classes">
                <span class="h-1.5 w-1.5 rounded-full" :class="statusConfig(detail.status).dot" />
                {{ statusConfig(detail.status).label }}
              </span>
            </div>
          </div>
          <div>
            <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Dibuat Oleh</p>
            <p class="mt-0.5 text-sm text-slate-700">{{ detail.created_by_name || '—' }}</p>
          </div>
          <div class="sm:col-span-3">
            <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Catatan</p>
            <p class="mt-0.5 text-sm text-slate-700">{{ detail.notes || '—' }}</p>
          </div>
        </div>
      </section>

      <section class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <div class="card px-4 py-3">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Total Item</p>
          <p class="mt-1 text-lg font-semibold tabular-nums text-slate-800">
            {{ formatNumber(detail.total_items) }}
          </p>
        </div>
        <div class="card px-4 py-3">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Item Selisih</p>
          <p class="mt-1 text-lg font-semibold tabular-nums text-amber-700">
            {{ formatNumber(detail.total_difference_items) }}
          </p>
        </div>
        <div class="card px-4 py-3">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">Selisih Positif</p>
          <p class="mt-1 text-lg font-semibold tabular-nums text-emerald-800">
            {{ formatNumber(detail.summary?.diff_positive_items ?? 0) }}
          </p>
        </div>
        <div class="card px-4 py-3">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-rose-700">Selisih Negatif</p>
          <p class="mt-1 text-lg font-semibold tabular-nums text-rose-800">
            {{ formatNumber(detail.summary?.diff_negative_items ?? 0) }}
          </p>
        </div>
        <div class="card px-4 py-3">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Qty Masuk (Selisih +)</p>
          <p class="mt-1 text-lg font-semibold tabular-nums text-emerald-700">
            {{ formatNumber(detail.summary?.total_qty_in ?? 0) }}
          </p>
        </div>
        <div class="card px-4 py-3">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Qty Keluar (Selisih −)</p>
          <p class="mt-1 text-lg font-semibold tabular-nums text-rose-700">
            {{ formatNumber(detail.summary?.total_qty_out ?? 0) }}
          </p>
        </div>
      </section>

      <section class="card p-4">
        <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          Ringkasan Nilai (harga beli terakhir)
        </p>
        <div class="mt-3 grid gap-3 sm:grid-cols-3">
          <div class="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3">
            <p class="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">Nilai Selisih Positif</p>
            <p class="mt-1 text-lg font-bold tabular-nums text-emerald-800">
              {{ formatRupiah(detail.summary?.total_value_in ?? 0) }}
            </p>
          </div>
          <div class="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3">
            <p class="text-[11px] font-semibold uppercase tracking-wide text-rose-700">Nilai Selisih Negatif</p>
            <p class="mt-1 text-lg font-bold tabular-nums text-rose-800">
              {{ formatRupiah(detail.summary?.total_value_out ?? 0) }}
            </p>
          </div>
          <div class="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
            <p class="text-[11px] font-semibold uppercase tracking-wide text-amber-700">Total Nilai Selisih</p>
            <p class="mt-1 text-lg font-bold tabular-nums text-amber-900">
              {{ formatSignedRupiah(Number(detail.summary?.total_value_difference ?? detail.total_difference_value ?? 0)) }}
            </p>
          </div>
        </div>
      </section>

      <section class="card overflow-hidden">
        <div class="card-header flex-wrap gap-3">
          <div>
            <h3 class="card-title">Daftar Barang Dihitung</h3>
            <p class="mt-0.5 text-xs text-slate-400">
              {{ detail.items?.length ?? 0 }} item
              <span v-if="!isFinalized && uncountedCount > 0"> · {{ uncountedCount }} belum dihitung</span>
              <span v-if="isParsial && !isFinalized"> · Sesi PARSIAL dapat menambah barang</span>
            </p>
          </div>
          <div v-if="canAddItem" class="w-full sm:w-80">
            <ProductPicker
              placeholder="Tambah barang ke sesi PARSIAL…"
              :disabled="addingItem"
              @select="addItem"
            />
          </div>
        </div>

        <div v-if="!detail.items?.length" class="p-4">
          <EmptyState
            title="Belum ada item dalam sesi"
            description="Sesi PARSIAL dapat menambahkan barang melalui pencarian di atas."
          />
        </div>

        <div v-else class="overflow-x-auto">
          <table class="min-w-full divide-y divide-slate-200 text-sm">
            <thead class="bg-slate-50">
              <tr>
                <th class="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Barang</th>
                <th class="px-3 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Satuan</th>
                <th class="px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Stok Sistem</th>
                <th class="w-36 px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Qty Fisik</th>
                <th class="px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Selisih</th>
                <th class="px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Harga Beli Terakhir</th>
                <th class="px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Nilai Selisih</th>
                <th class="w-64 px-3 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Catatan</th>
                <th class="px-3 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Status Hitung</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <tr v-for="item in detail.items" :key="item.id">
                <td class="px-4 py-3">
                  <p class="font-medium text-slate-800">{{ item.name }}</p>
                  <p class="font-mono text-xs text-slate-400">{{ item.barcode }}</p>
                </td>
                <td class="px-3 py-3 text-slate-600">{{ item.unit || '—' }}</td>
                <td class="px-3 py-3 text-right tabular-nums text-slate-600">
                  {{ formatNumber(item.system_qty) }}
                </td>
                <td class="px-3 py-3">
                  <template v-if="editable">
                    <NumberInput
                      :model-value="drafts[item.id]?.physical_qty ?? null"
                      class="input px-2 py-1.5 text-right tabular-nums"
                      placeholder="—"
                      :disabled="saving"
                      :aria-label="`Qty fisik ${item.name}`"
                      @update:model-value="onQtyChange(item.id, $event)"
                    />
                  </template>
                  <template v-else>
                    <p class="text-right tabular-nums text-slate-700">
                      {{ isCounted(item) ? formatNumber(item.physical_qty) : '—' }}
                    </p>
                  </template>
                </td>
                <td class="px-3 py-3 text-right font-semibold tabular-nums" :class="diffClass(previewDiff(item))">
                  {{ formatDiff(previewDiff(item)) }}
                </td>
                <td class="px-3 py-3 text-right tabular-nums text-slate-600">
                  {{ item.last_buy_price === null || item.last_buy_price === undefined ? '—' : formatRupiah(item.last_buy_price) }}
                </td>
                <td class="px-3 py-3 text-right font-semibold tabular-nums" :class="diffClass(previewDiffValue(item))">
                  {{ formatSignedRupiah(previewDiffValue(item)) }}
                </td>
                <td class="px-3 py-3">
                  <template v-if="editable">
                    <input
                      v-model="drafts[item.id].notes"
                      type="text"
                      maxlength="500"
                      class="input px-2 py-1.5 text-xs"
                      placeholder="Mis. 2 pcs rusak"
                      :disabled="saving"
                    />
                  </template>
                  <template v-else>
                    <span class="text-xs text-slate-600">{{ item.notes || '—' }}</span>
                  </template>
                </td>
                <td class="px-3 py-3">
                  <span
                    class="badge ring-1 ring-inset"
                    :class="
                      isCounted(item)
                        ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                        : 'bg-slate-100 text-slate-500 ring-slate-200'
                    "
                  >
                    {{ itemCountedLabel(item) }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div
          v-if="editable"
          class="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <p class="text-xs text-slate-500">
            <span v-if="detail.status === 'DRAFT'">Menyimpan hasil hitung pertama akan mengubah status menjadi Penghitungan.</span>
            <span v-else>Qty fisik 0 tetap tersimpan sebagai hasil hitung. Isi minimal satu baris.</span>
          </p>
          <button
            v-can="'persediaan.stock_opname.write'"
            type="button"
            class="btn btn-primary"
            :disabled="saving || addingItem"
            @click="saveCount"
          >
            <Loader2 v-if="saving" class="h-4 w-4 animate-spin" />
            <Plus v-else class="h-4 w-4" />
            Simpan Hasil Hitung
          </button>
        </div>
      </section>
    </template>

    <AppModal
      :open="reconcileOpen"
      title="Rekonsiliasi Stock Opname"
      description="Semua item wajib sudah diisi Qty Fisik. Rekonsiliasi menyesuaikan stok & batch FIFO dan mengunci sesi."
      size="sm"
      :dismissible="!reconcileSubmitting"
      @close="reconcileOpen = false"
    >
      <div class="space-y-4">
        <InlineAlert :message="reconcileError" />
        <InlineAlert
          v-if="uncountedCount > 0"
          tone="info"
          :message="`Masih ada ${uncountedCount} item belum dihitung. Backend akan menolak rekonsiliasi bila daftar belum lengkap.`"
        />
        <div class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          Rekonsiliasi tidak membuat jurnal keuangan, hutang, atau piutang.
        </div>
        <div>
          <label for="reconcile-notes" class="label">Catatan Rekonsiliasi (opsional)</label>
          <textarea
            id="reconcile-notes"
            v-model="reconcileNotes"
            rows="3"
            maxlength="2000"
            class="input resize-y"
            placeholder="Hasil opname akhir tahun"
            :disabled="reconcileSubmitting"
          />
        </div>
      </div>
      <template #footer>
        <button
          type="button"
          class="btn btn-secondary"
          :disabled="reconcileSubmitting"
          @click="reconcileOpen = false"
        >
          Kembali
        </button>
        <button
          type="button"
          class="btn btn-primary"
          :disabled="reconcileSubmitting"
          @click="submitReconcile"
        >
          <Loader2 v-if="reconcileSubmitting" class="h-4 w-4 animate-spin" />
          Rekonsiliasi
        </button>
      </template>
    </AppModal>

    <CancelReasonModal
      :open="cancelOpen"
      title="Batalkan Sesi Stock Opname"
      description="Pembatalan tidak mengubah stok. Sesi yang sudah selesai/dibatalkan tidak dapat diubah."
      :require-reason="true"
      :submitting="cancelSubmitting"
      :error-message="cancelError"
      confirm-label="Batalkan Sesi"
      @close="cancelOpen = false"
      @confirm="confirmCancel"
    />
  </div>
</template>
