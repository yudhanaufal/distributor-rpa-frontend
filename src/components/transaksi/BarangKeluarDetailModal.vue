<script setup lang="ts">
import { ref, watch } from 'vue'
import { Printer } from '@lucide/vue'
import AppModal from '@/components/common/AppModal.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import TransactionStatusBadge from '@/components/common/TransactionStatusBadge.vue'
import { ApiError } from '@/api/errors'
import { getSale } from '@/api/endpoints/transactions'
import type { SaleDetail } from '@/api/types/transactions'
import { formatDateTime, formatRupiah } from '@/utils/format'

const props = withDefaults(
  defineProps<{
    open: boolean
    saleId: string | null
    /** Mode lihat saja dari halaman Laporan: sembunyikan aksi cetak. */
    readonly?: boolean
  }>(),
  { readonly: false },
)

const emit = defineEmits<{ close: [] }>()

const sale = ref<SaleDetail | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)

async function load(): Promise<void> {
  if (!props.saleId) return
  loading.value = true
  error.value = null
  sale.value = null

  try {
    sale.value = await getSale(props.saleId)
  } catch (caught) {
    error.value =
      caught instanceof ApiError ? caught.message : 'Gagal memuat detail nota penjualan.'
  } finally {
    loading.value = false
  }
}

watch(
  () => [props.open, props.saleId],
  ([open]) => {
    if (open) void load()
  },
  { immediate: true },
)
</script>

<template>
  <AppModal
    :open="open"
    title="Detail Nota Penjualan"
    :description="
      readonly
        ? 'Detail nota bersifat read-only. Tampilan hanya untuk dilihat.'
        : 'Detail nota untuk operasional. Cetak nota memakai payload print khusus.'
    "
    size="xl"
    @close="emit('close')"
  >
    <div v-if="loading" class="space-y-3 py-6">
      <div v-for="n in 5" :key="n" class="h-10 animate-pulse rounded bg-slate-100" />
    </div>

    <InlineAlert v-else-if="error" :message="error" />

    <div v-else-if="sale" class="space-y-5">
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Nomor Invoice</p>
          <p class="mt-0.5 font-mono text-sm font-semibold text-slate-900">{{ sale.nomor_invoice }}</p>
        </div>
        <div>
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Tanggal</p>
          <p class="mt-0.5 text-sm text-slate-700">{{ formatDateTime(sale.tanggal) }}</p>
        </div>
        <div>
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Pelanggan</p>
          <p class="mt-0.5 text-sm text-slate-700">{{ sale.pelanggan?.nama }}</p>
        </div>
        <div>
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Status</p>
          <div class="mt-1"><TransactionStatusBadge :status="sale.status" /></div>
        </div>
        <div>
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Pemasar</p>
          <p class="mt-0.5 text-sm text-slate-700">{{ sale.pemasar?.nama || '—' }}</p>
        </div>
        <div>
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Kategori Harga</p>
          <p class="mt-0.5 text-sm text-slate-700">{{ sale.kategori_harga }}</p>
        </div>
        <div>
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Dibuat Oleh</p>
          <p class="mt-0.5 text-sm text-slate-700">{{ sale.created_by || '—' }}</p>
        </div>
        <div>
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Finalisasi</p>
          <p class="mt-0.5 text-sm text-slate-700">
            {{ sale.finalized_at ? formatDateTime(sale.finalized_at) : '—' }}
          </p>
        </div>
      </div>

      <InlineAlert
        v-if="sale.status === 'DIBATALKAN'"
        :message="`Nota dibatalkan${sale.cancelled_at ? ` pada ${formatDateTime(sale.cancelled_at)}` : ''}. Alasan: ${sale.cancel_reason || '—'}`"
      />

      <p v-if="sale.keterangan" class="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
        <span class="font-medium text-slate-700">Keterangan:</span> {{ sale.keterangan }}
      </p>

      <div class="overflow-x-auto rounded-lg border border-slate-200">
        <table class="min-w-full divide-y divide-slate-200 text-sm">
          <thead class="bg-slate-50">
            <tr>
              <th class="px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Barang</th>
              <th class="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Qty</th>
              <th class="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Harga Jual</th>
              <th class="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">Subtotal</th>
              <th class="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500">PPN</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 bg-white">
            <tr v-for="item in sale.items" :key="item.id ?? item.barang_id">
              <td class="px-3 py-2.5">
                <div class="flex items-center gap-2">
                  <p class="font-medium text-slate-800">{{ item.nama_barang }}</p>
                  <span
                    v-if="item.is_harga_manual"
                    class="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-200"
                  >
                    Manual
                  </span>
                </div>
                <p class="font-mono text-xs text-slate-400">{{ item.barcode }} · {{ item.satuan }}</p>
              </td>
              <td class="px-3 py-2.5 text-right tabular-nums text-slate-600">{{ item.qty }}</td>
              <td class="px-3 py-2.5 text-right tabular-nums text-slate-600">{{ formatRupiah(item.harga_jual) }}</td>
              <td class="px-3 py-2.5 text-right font-semibold tabular-nums text-slate-800">{{ formatRupiah(item.subtotal) }}</td>
              <td class="px-3 py-2.5 text-right tabular-nums text-slate-600">
                <template v-if="Number(item.tax_amount ?? 0) > 0">
                  <span class="block">{{ formatRupiah(item.tax_amount) }}</span>
                  <span class="text-[10px] text-slate-400">{{ item.tax_rate ?? 0 }}%</span>
                </template>
                <span v-else class="text-slate-400">—</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="flex justify-end">
        <div class="w-72 space-y-1.5 rounded-lg border border-brand-200 bg-brand-50 px-4 py-3 text-sm">
          <div class="flex items-center justify-between text-slate-600">
            <span>Subtotal (DPP)</span>
            <span class="tabular-nums">
              {{ formatRupiah(sale.items.reduce((sum, item) => sum + Number(item.subtotal ?? 0), 0)) }}
            </span>
          </div>
          <div class="flex items-center justify-between text-slate-600">
            <span>Total PPN</span>
            <span class="tabular-nums">{{ formatRupiah(sale.total_tax_amount ?? 0) }}</span>
          </div>
          <div class="flex items-center justify-between border-t border-brand-200 pt-1.5">
            <span class="font-semibold text-brand-800">Total Nominal</span>
            <span class="text-lg font-bold tabular-nums text-brand-900">{{ formatRupiah(sale.total_nominal) }}</span>
          </div>
        </div>
      </div>

      <div v-if="sale.piutang" class="rounded-lg border border-slate-200 px-4 py-3 text-sm">
        <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Piutang Pelanggan</p>
        <div class="mt-1.5 flex flex-wrap gap-x-6 gap-y-1 text-slate-600">
          <span>Tagihan: <strong class="tabular-nums">{{ formatRupiah(sale.piutang.total_tagihan) }}</strong></span>
          <span>Terbayar: <strong class="tabular-nums">{{ formatRupiah(sale.piutang.total_terbayar) }}</strong></span>
          <span>Sisa: <strong class="tabular-nums text-amber-700">{{ formatRupiah(sale.piutang.sisa_piutang) }}</strong></span>
        </div>
      </div>
    </div>

    <template #footer>
      <RouterLink
        v-if="sale && !readonly"
        :to="{ name: 'print-penjualan', params: { id: sale.id } }"
        class="btn btn-secondary"
      >
        <Printer class="h-4 w-4" />
        Cetak
      </RouterLink>
      <button type="button" class="btn btn-primary" @click="emit('close')">Tutup</button>
    </template>
  </AppModal>
</template>
