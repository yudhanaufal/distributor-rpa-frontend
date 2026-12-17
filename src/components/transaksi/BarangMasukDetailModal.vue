<script setup lang="ts">
import { ref, watch } from 'vue'
import { Printer, XCircle } from '@lucide/vue'
import AppModal from '@/components/common/AppModal.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import TransactionStatusBadge from '@/components/common/TransactionStatusBadge.vue'
import { ApiError } from '@/api/errors'
import { getGoodsIn } from '@/api/endpoints/transactions'
import type { GoodsInDetail } from '@/api/types/transactions'
import { formatDate, formatDateTime, formatRupiah } from '@/utils/format'

const props = withDefaults(
  defineProps<{
    open: boolean
    noteId: string | null
    /** Mode lihat saja dari halaman Laporan: sembunyikan aksi cetak & batal. */
    readonly?: boolean
  }>(),
  { readonly: false },
)

const emit = defineEmits<{ close: []; cancel: [note: GoodsInDetail] }>()

const note = ref<GoodsInDetail | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)

async function load(): Promise<void> {
  if (!props.noteId) return
  loading.value = true
  error.value = null
  note.value = null

  try {
    note.value = await getGoodsIn(props.noteId)
  } catch (caught) {
    error.value =
      caught instanceof ApiError ? caught.message : 'Gagal memuat detail nota.'
  } finally {
    loading.value = false
  }
}

watch(
  () => [props.open, props.noteId],
  ([open]) => {
    if (open) void load()
  },
  { immediate: true },
)
</script>

<template>
  <AppModal
    :open="open"
    title="Detail Nota Barang Masuk"
    :description="
      readonly
        ? 'Nota tersimpan bersifat read-only. Tampilan hanya untuk dilihat.'
        : 'Nota tersimpan bersifat read-only. Hanya cetak atau pembatalan yang tersedia.'
    "
    size="xl"
    @close="emit('close')"
  >
    <div v-if="loading" class="space-y-3 py-6">
      <div v-for="n in 5" :key="n" class="h-10 animate-pulse rounded bg-slate-100" />
    </div>

    <InlineAlert v-else-if="error" :message="error" />

    <div v-else-if="note" class="space-y-5">
      <InlineAlert
        v-if="note.status === 'CANCELLED'"
        :message="`Nota dibatalkan${note.cancelled_at ? ` pada ${formatDateTime(note.cancelled_at)}` : ''}. Alasan: ${note.cancel_reason || '—'}`"
      />

      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Nomor Nota</p>
          <p class="mt-0.5 font-mono text-sm font-semibold text-slate-900">{{ note.note_number }}</p>
        </div>
        <div>
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Tanggal</p>
          <p class="mt-0.5 text-sm text-slate-700">{{ formatDate(note.note_date) }}</p>
        </div>
        <div>
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Supplier</p>
          <p class="mt-0.5 text-sm text-slate-700">{{ note.supplier?.name }}</p>
        </div>
        <div>
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Status</p>
          <div class="mt-1"><TransactionStatusBadge :status="note.status" /></div>
        </div>
      </div>

      <p v-if="note.notes" class="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
        <span class="font-medium text-slate-700">Catatan:</span> {{ note.notes }}
      </p>

      <div class="overflow-x-auto rounded-lg border border-slate-200">
        <table class="min-w-full divide-y divide-slate-200 text-sm">
          <thead class="bg-slate-50">
            <tr>
              <th class="px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Barang</th>
              <th class="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Qty</th>
              <th class="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Harga Beli</th>
              <th class="px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Diskon 1–4</th>
              <th class="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">HPP Bersih</th>
              <th class="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Diskon Rp</th>
              <th class="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">PPN</th>
              <th class="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Subtotal</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 bg-white">
            <tr v-for="item in note.items" :key="item.id ?? item.item_id">
              <td class="px-3 py-2.5">
                <p class="font-medium text-slate-800">{{ item.name }}</p>
                <p class="font-mono text-xs text-slate-400">{{ item.barcode }} · {{ item.unit }}</p>
              </td>
              <td class="px-3 py-2.5 text-right tabular-nums text-slate-600">{{ item.qty }}</td>
              <td class="px-3 py-2.5 text-right tabular-nums text-slate-600">{{ formatRupiah(item.buy_price) }}</td>
              <td class="px-3 py-2.5 text-xs tabular-nums text-slate-500">
                {{ item.disc1 }}% · {{ item.disc2 }}% · {{ item.disc3 }}% · {{ item.disc4 }}%
              </td>
              <td class="px-3 py-2.5 text-right tabular-nums text-slate-600">{{ formatRupiah(item.net_unit_cost) }}</td>
              <td class="px-3 py-2.5 text-right tabular-nums text-rose-600">{{ formatRupiah(item.discount_amount) }}</td>
              <td class="px-3 py-2.5 text-right tabular-nums text-slate-600">
                <template v-if="Number(item.tax_amount ?? 0) > 0">
                  <span class="block">{{ formatRupiah(item.tax_amount) }}</span>
                  <span class="text-[10px] text-slate-400">{{ item.tax_rate ?? 0 }}%</span>
                </template>
                <span v-else class="text-slate-400">—</span>
              </td>
              <td class="px-3 py-2.5 text-right font-semibold tabular-nums text-slate-800">{{ formatRupiah(item.subtotal) }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Subtotal Kotor</p>
          <p class="mt-0.5 text-sm font-semibold tabular-nums text-slate-800">{{ formatRupiah(note.gross_total) }}</p>
        </div>
        <div class="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-rose-600">Total Diskon</p>
          <p class="mt-0.5 text-sm font-semibold tabular-nums text-rose-700">{{ formatRupiah(note.total_discount_amount) }}</p>
        </div>
        <div class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Total PPN</p>
          <p class="mt-0.5 text-sm font-semibold tabular-nums text-slate-800">{{ formatRupiah(note.total_tax_amount ?? 0) }}</p>
        </div>
        <div class="rounded-lg border border-brand-200 bg-brand-50 px-3 py-2.5">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-brand-700">Total Nota</p>
          <p class="mt-0.5 text-sm font-bold tabular-nums text-brand-900">{{ formatRupiah(note.total_amount) }}</p>
        </div>
      </div>

      <div v-if="note.payable" class="rounded-lg border border-slate-200 px-4 py-3 text-sm">
        <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Hutang Supplier</p>
        <div class="mt-1.5 flex flex-wrap gap-x-6 gap-y-1 text-slate-600">
          <span>Tagihan: <strong class="tabular-nums">{{ formatRupiah(note.payable.original_amount) }}</strong></span>
          <span>Dibayar: <strong class="tabular-nums">{{ formatRupiah(note.payable.paid_amount) }}</strong></span>
          <span>Sisa: <strong class="tabular-nums text-amber-700">{{ formatRupiah(note.payable.remaining_amount) }}</strong></span>
        </div>
      </div>
    </div>

    <template #footer>
      <template v-if="note && !readonly">
        <RouterLink
          :to="{ name: 'print-barang-masuk', params: { id: note.id } }"
          class="btn btn-secondary"
        >
          <Printer class="h-4 w-4" />
          Cetak
        </RouterLink>
        <button
          v-if="note.status === 'ACTIVE'"
          v-can="'transaksi.barang_masuk.cancel'"
          type="button"
          class="btn btn-danger"
          @click="emit('cancel', note)"
        >
          <XCircle class="h-4 w-4" />
          Batalkan Nota
        </button>
      </template>
      <button type="button" class="btn btn-primary" @click="emit('close')">Tutup</button>
    </template>
  </AppModal>
</template>
