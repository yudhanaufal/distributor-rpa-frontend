<script setup lang="ts">
import type { GoodsInDetail } from '@/api/types/transactions'
import { formatDate, formatRupiah } from '@/utils/format'

defineProps<{
  note: GoodsInDetail
}>()
</script>

<template>
  <article class="mx-auto max-w-[210mm] bg-white p-8 text-slate-900 print:p-0">
    <header class="flex items-start justify-between gap-6 border-b-2 border-slate-900 pb-4">
      <div>
        <p class="text-lg font-bold tracking-wide">CV RPA FROST</p>
        <p class="mt-0.5 text-xs text-slate-600">Distributor Frozen Food</p>
      </div>
      <div class="text-right">
        <p class="text-sm font-bold uppercase tracking-widest">Nota Barang Masuk</p>
        <p class="mt-1 font-mono text-sm">{{ note.note_number }}</p>
        <p class="mt-0.5 text-xs text-slate-600">{{ formatDate(note.note_date) }}</p>
      </div>
    </header>

    <section class="mt-4 grid grid-cols-2 gap-6 text-sm">
      <div>
        <p class="text-[10px] font-semibold uppercase tracking-widest text-slate-500">Supplier</p>
        <p class="mt-1 font-semibold">{{ note.supplier?.name }}</p>
        <p v-if="note.supplier?.tax_category" class="mt-0.5 text-xs text-slate-600">
          Kategori: {{ note.supplier.tax_category }}
        </p>
      </div>
      <div class="text-right text-xs text-slate-600">
        <p>Dibuat oleh: {{ note.created_by || '—' }}</p>
        <p v-if="note.cancelled_at">Dibatalkan: {{ formatDate(note.cancelled_at) }}</p>
      </div>
    </section>

    <table class="mt-5 w-full border-collapse text-xs">
      <thead>
        <tr class="border-y border-slate-300 bg-slate-100">
          <th class="px-2 py-2 text-left font-semibold">No</th>
          <th class="px-2 py-2 text-left font-semibold">Barang</th>
          <th class="px-2 py-2 text-right font-semibold">Qty</th>
          <th class="px-2 py-2 text-left font-semibold">Satuan</th>
          <th class="px-2 py-2 text-right font-semibold">Harga Beli</th>
          <th class="px-2 py-2 text-right font-semibold">HPP Bersih</th>
          <th class="px-2 py-2 text-right font-semibold">Subtotal</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(item, index) in note.items" :key="item.id ?? index" class="border-b border-slate-200">
          <td class="px-2 py-2">{{ index + 1 }}</td>
          <td class="px-2 py-2">
            <p class="font-medium">{{ item.name }}</p>
            <p class="text-[10px] text-slate-500">{{ item.barcode }}</p>
          </td>
          <td class="px-2 py-2 text-right tabular-nums">{{ item.qty }}</td>
          <td class="px-2 py-2">{{ item.unit }}</td>
          <td class="px-2 py-2 text-right tabular-nums">{{ formatRupiah(item.buy_price) }}</td>
          <td class="px-2 py-2 text-right tabular-nums">{{ formatRupiah(item.net_unit_cost) }}</td>
          <td class="px-2 py-2 text-right tabular-nums">{{ formatRupiah(item.subtotal) }}</td>
        </tr>
      </tbody>
    </table>

    <section class="mt-4 flex justify-end">
      <div class="w-64 space-y-1.5 text-sm">
        <div class="flex justify-between">
          <span class="text-slate-600">Subtotal Kotor</span>
          <span class="tabular-nums">{{ formatRupiah(note.gross_total) }}</span>
        </div>
        <div class="flex justify-between text-slate-700">
          <span>Total Diskon</span>
          <span class="tabular-nums">− {{ formatRupiah(note.total_discount_amount) }}</span>
        </div>
        <div v-if="Number(note.total_tax_amount ?? 0) > 0" class="flex justify-between text-slate-700">
          <span>Total PPN</span>
          <span class="tabular-nums">{{ formatRupiah(note.total_tax_amount) }}</span>
        </div>
        <div class="flex justify-between border-t border-slate-900 pt-1.5 text-base font-bold">
          <span>Total Nota</span>
          <span class="tabular-nums">{{ formatRupiah(note.total_amount) }}</span>
        </div>
      </div>
    </section>

    <section v-if="note.notes" class="mt-5 rounded border border-slate-300 px-3 py-2 text-xs">
      <span class="font-semibold">Keterangan: </span>{{ note.notes }}
    </section>

    <section
      v-if="note.status === 'CANCELLED'"
      class="mt-5 border border-slate-900 px-3 py-2 text-center text-xs font-bold uppercase tracking-widest"
    >
      Nota Dibatalkan
      <span v-if="note.cancel_reason" class="mt-1 block font-normal normal-case tracking-normal text-slate-600">
        Alasan: {{ note.cancel_reason }}
      </span>
    </section>

    <footer class="mt-10 grid grid-cols-2 gap-10 text-center text-xs">
      <div>
        <p class="text-slate-600">Diterima oleh</p>
        <div class="mx-auto mt-12 w-40 border-t border-slate-400 pt-1 text-slate-500">
          Tanda tangan &amp; tanggal
        </div>
      </div>
      <div>
        <p class="text-slate-600">Hormat kami</p>
        <div class="mx-auto mt-12 w-40 border-t border-slate-400 pt-1 text-slate-500">
          CV RPA FROST
        </div>
      </div>
    </footer>
  </article>
</template>
