<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft, Loader2, Printer } from '@lucide/vue'
import NotaPenjualanPrint from '@/components/print/NotaPenjualanPrint.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import { ApiError } from '@/api/errors'
import { getItem } from '@/api/endpoints/master'
import { getSale, getSalePrint } from '@/api/endpoints/transactions'
import type { SaleDetail, SalePrintData } from '@/api/types/transactions'
import { usePrint } from '@/composables/usePrint'

const route = useRoute()
const router = useRouter()
const { print } = usePrint()

const data = ref<SalePrintData | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)

/**
 * Payload print backend tidak menyertakan `qty_per_carton`. Ambil detail nota
 * (permission sama dengan print) lalu master barang per item untuk mengisi
 * konversi karton; kegagalan tambahan ini tidak menggagalkan cetak nota.
 */
async function loadCartonFactors(
  saleId: string,
): Promise<Map<string, number>> {
  const factors = new Map<string, number>()
  let detail: SaleDetail | null = null
  try {
    detail = await getSale(saleId)
  } catch {
    return factors
  }

  await Promise.all(
    detail.items.map(async (item) => {
      try {
        const master = await getItem(item.barang_id)
        const size = Number(master.qty_per_carton ?? 0)
        if (Number.isFinite(size) && size > 0) {
          factors.set(`${item.nama_barang}::${Number(item.qty)}`, size)
          if (!factors.has(item.nama_barang)) factors.set(item.nama_barang, size)
        }
      } catch {
        // Master barang tidak dapat dibaca; kolom karton tampil "—".
      }
    }),
  )

  return factors
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    const saleId = String(route.params.id)
    const [printData, factors] = await Promise.all([
      getSalePrint(saleId),
      loadCartonFactors(saleId),
    ])
    data.value = {
      ...printData,
      items: printData.items.map((item) => ({
        ...item,
        qty_per_carton:
          factors.get(`${item.nama_barang}::${Number(item.qty)}`) ??
          factors.get(item.nama_barang) ??
          null,
      })),
    }
  } catch (caught) {
    error.value =
      caught instanceof ApiError ? caught.message : 'Gagal memuat nota untuk dicetak.'
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <div>
    <div
      class="app-no-print sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3"
    >
      <button
        type="button"
        class="btn btn-secondary"
        @click="router.push({ name: 'transaksi-barang-keluar' })"
      >
        <ArrowLeft class="h-4 w-4" />
        Kembali
      </button>
      <p class="text-sm font-semibold text-slate-700">Cetak Nota Penjualan</p>
      <button type="button" class="btn btn-primary" :disabled="!data" @click="print">
        <Printer class="h-4 w-4" />
        Cetak
      </button>
    </div>

    <div v-if="loading" class="flex items-center justify-center gap-2 py-24 text-sm text-slate-500">
      <Loader2 class="h-5 w-5 animate-spin" />
      Memuat nota…
    </div>

    <div v-else-if="error" class="app-no-print mx-auto max-w-lg px-4 py-16">
      <InlineAlert :message="error" />
      <button type="button" class="btn btn-secondary mt-4" @click="load">Coba lagi</button>
    </div>

    <NotaPenjualanPrint v-else-if="data" :data="data" />
  </div>
</template>
