<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft, Loader2, Printer } from '@lucide/vue'
import NotaPembelianPrint from '@/components/print/NotaPembelianPrint.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import { ApiError } from '@/api/errors'
import { getGoodsIn } from '@/api/endpoints/transactions'
import type { GoodsInDetail } from '@/api/types/transactions'
import { usePrint } from '@/composables/usePrint'

const route = useRoute()
const router = useRouter()
const { print } = usePrint()

const note = ref<GoodsInDetail | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    note.value = await getGoodsIn(String(route.params.id))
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
        @click="router.push({ name: 'transaksi-barang-masuk' })"
      >
        <ArrowLeft class="h-4 w-4" />
        Kembali
      </button>
      <p class="text-sm font-semibold text-slate-700">Cetak Nota Barang Masuk</p>
      <button type="button" class="btn btn-primary" :disabled="!note" @click="print">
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

    <NotaPembelianPrint v-else-if="note" :note="note" />
  </div>
</template>
