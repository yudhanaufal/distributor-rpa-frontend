<script setup lang="ts">
import type { SalePrintData, SalePrintItem } from '@/api/types/transactions'
import { formatDateTime, formatRupiah } from '@/utils/format'

defineProps<{
  data: SalePrintData
}>()

const qtyFormatter = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 4 })

function formatQty(value: number): string {
  return qtyFormatter.format(Number(value))
}

/** Qty karton = qty pcs ÷ qty_per_carton; null bila konversi tidak tersedia. */
function cartonQty(item: SalePrintItem): number | null {
  const size = Number(item.qty_per_carton ?? 0)
  if (!Number.isFinite(size) || size <= 0) return null
  return Number(item.qty) / size
}
</script>

<template>
  <!--
    Format Nota Sementara dan Final identik karena payload print backend
    tidak menyertakan status. Dilarang menampilkan status, pemasar, atau PPN.
  -->
  <article class="mx-auto max-w-[210mm] bg-white p-8 text-slate-900 print:p-0">
    <header class="flex items-start justify-between gap-6 border-b-2 border-slate-900 pb-4">
      <div>
        <p class="text-lg font-bold tracking-wide">CV RPA FROST</p>
        <p class="mt-0.5 text-xs text-slate-600">Distributor Frozen Food</p>
      </div>
      <div class="text-right">
        <p class="text-sm font-bold uppercase tracking-widest">Nota Penjualan</p>
        <p class="mt-1 font-mono text-sm">{{ data.nomor_invoice }}</p>
        <p class="mt-0.5 text-xs text-slate-600">{{ formatDateTime(data.tanggal) }}</p>
      </div>
    </header>

    <section class="mt-4 text-sm">
      <p class="text-[10px] font-semibold uppercase tracking-widest text-slate-500">Pelanggan</p>
      <p class="mt-1 font-semibold">{{ data.nama_pelanggan }}</p>
    </section>

    <table class="mt-5 w-full border-collapse text-xs">
      <thead>
        <tr class="border-y border-slate-300 bg-slate-100">
          <th class="px-2 py-2 text-left font-semibold">No</th>
          <th class="px-2 py-2 text-left font-semibold">Barang</th>
          <th class="px-2 py-2 text-right font-semibold">Qty Pcs</th>
          <th class="px-2 py-2 text-right font-semibold">Qty Karton</th>
          <th class="px-2 py-2 text-left font-semibold">Satuan</th>
          <th class="px-2 py-2 text-right font-semibold">Harga Jual</th>
          <th class="px-2 py-2 text-right font-semibold">Subtotal</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(item, index) in data.items" :key="index" class="border-b border-slate-200">
          <td class="px-2 py-2">{{ index + 1 }}</td>
          <td class="px-2 py-2 font-medium">{{ item.nama_barang }}</td>
          <td class="px-2 py-2 text-right tabular-nums">{{ formatQty(item.qty) }}</td>
          <td class="px-2 py-2 text-right tabular-nums">
            {{ cartonQty(item) === null ? '—' : formatQty(cartonQty(item)!) }}
          </td>
          <td class="px-2 py-2">{{ item.satuan }}</td>
          <td class="px-2 py-2 text-right tabular-nums">{{ formatRupiah(item.harga_jual) }}</td>
          <td class="px-2 py-2 text-right tabular-nums">{{ formatRupiah(item.subtotal) }}</td>
        </tr>
      </tbody>
    </table>

    <section class="mt-4 flex justify-end">
      <div class="w-64">
        <div class="flex justify-between border-t border-slate-900 pt-1.5 text-base font-bold">
          <span>Total</span>
          <span class="tabular-nums">{{ formatRupiah(data.total_nominal) }}</span>
        </div>
      </div>
    </section>

    <section v-if="data.keterangan" class="mt-5 rounded border border-slate-300 px-3 py-2 text-xs">
      <span class="font-semibold">Keterangan: </span>{{ data.keterangan }}
    </section>

    <footer class="mt-10 grid grid-cols-3 gap-6 text-center text-xs">
      <div>
        <p class="text-slate-600">Diterima oleh</p>
        <div class="mx-auto mt-12 w-32 border-t border-slate-400 pt-1 text-slate-500">
          Tanda tangan &amp; tanggal
        </div>
      </div>
      <div>
        <p class="text-slate-600">Pengecek</p>
        <div class="mx-auto mt-12 w-32 border-t border-slate-400 pt-1 text-slate-500">
          Tanda tangan &amp; tanggal
        </div>
      </div>
      <div>
        <p class="text-slate-600">Hormat kami</p>
        <div class="mx-auto mt-12 w-32 border-t border-slate-400 pt-1 text-slate-500">
          CV RPA FROST
        </div>
      </div>
    </footer>
  </article>
</template>
