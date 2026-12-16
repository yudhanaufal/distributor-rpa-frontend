<script lang="ts">
import type { Item } from '@/api/types/master'
import type { PriceHistoryData } from '@/api/types/transactions'

export type SalesPickerSelection =
  | { kind: 'item'; item: Item }
  | { kind: 'history'; history: PriceHistoryData }
</script>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { History, Loader2, PackageSearch, Search } from '@lucide/vue'
import AppModal from '@/components/common/AppModal.vue'
import { listItems } from '@/api/endpoints/master'
import { formatDateTime, formatRupiah } from '@/utils/format'

const props = withDefaults(
  defineProps<{
    open: boolean
    priceHistory: PriceHistoryData[]
    historyLoading?: boolean
    hasCustomer?: boolean
    isWalkIn?: boolean
  }>(),
  {
    historyLoading: false,
    hasCustomer: false,
    isWalkIn: false,
  },
)

const emit = defineEmits<{ close: []; select: [selections: SalesPickerSelection[]] }>()

type Tab = 'items' | 'history'

interface SelectedEntry {
  key: string
  selection: SalesPickerSelection
}

const activeTab = ref<Tab>('items')
const query = ref('')
const results = ref<Item[]>([])
const loading = ref(false)
const selected = ref<SelectedEntry[]>([])
const activeIndex = ref(0)
const anchorKey = ref<string | null>(null)
const listContainer = ref<HTMLElement | null>(null)

let searchTimer: ReturnType<typeof setTimeout> | undefined
let activeRequest = 0

function itemKey(item: Item): string {
  return `item:${item.id}`
}

function historyKey(history: PriceHistoryData): string {
  return `history:${history.barang_id}`
}

function isSelected(key: string): boolean {
  return selected.value.some((entry) => entry.key === key)
}

function toggle(entry: SelectedEntry): void {
  if (isSelected(entry.key)) {
    selected.value = selected.value.filter((current) => current.key !== entry.key)
  } else {
    selected.value = [...selected.value, entry]
  }
}

async function searchItems(): Promise<void> {
  const requestId = ++activeRequest
  loading.value = true
  try {
    const response = await listItems({
      page: 1,
      limit: 50,
      search: query.value.trim() || undefined,
      is_active: true,
    })
    if (requestId === activeRequest) results.value = response.data
  } catch {
    if (requestId === activeRequest) results.value = []
  } finally {
    if (requestId === activeRequest) loading.value = false
  }
}

function scheduleSearch(): void {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    if (props.open && activeTab.value === 'items') void searchItems()
  }, 300)
}

const filteredHistory = computed(() => {
  const keyword = query.value.trim().toLowerCase()
  if (!keyword) return props.priceHistory
  return props.priceHistory.filter((history) => {
    const haystack = `${history.nama_barang} ${history.barcode ?? ''}`.toLowerCase()
    return haystack.includes(keyword)
  })
})

const historyAvailable = computed(() => props.hasCustomer && !props.isWalkIn)

/** Daftar entri yang sedang tampil sesuai tab aktif — dipakai untuk navigasi keyboard. */
const visibleEntries = computed<SelectedEntry[]>(() => {
  if (activeTab.value === 'items') {
    return results.value.map((item) => ({
      key: itemKey(item),
      selection: { kind: 'item', item },
    }))
  }
  if (!historyAvailable.value) return []
  return filteredHistory.value.map((history) => ({
    key: historyKey(history),
    selection: { kind: 'history', history },
  }))
})

const selectedCount = computed(() => selected.value.length)

function scrollActiveIntoView(): void {
  void nextTick(() => {
    listContainer.value
      ?.querySelector<HTMLElement>(`[data-row-index="${activeIndex.value}"]`)
      ?.scrollIntoView({ block: 'nearest' })
  })
}

function setActiveIndex(index: number): void {
  const max = visibleEntries.value.length - 1
  if (max < 0) {
    activeIndex.value = 0
    return
  }
  activeIndex.value = Math.min(Math.max(index, 0), max)
  scrollActiveIntoView()
}

function toggleAtIndex(index: number, range: boolean): void {
  const entry = visibleEntries.value[index]
  if (!entry) return

  if (range && anchorKey.value) {
    const anchorIndex = visibleEntries.value.findIndex((item) => item.key === anchorKey.value)
    if (anchorIndex !== -1) {
      const [from, to] = anchorIndex <= index ? [anchorIndex, index] : [index, anchorIndex]
      const additions = visibleEntries.value
        .slice(from, to + 1)
        .filter((item) => !isSelected(item.key))
      if (additions.length) selected.value = [...selected.value, ...additions]
      return
    }
  }

  toggle(entry)
  anchorKey.value = entry.key
}

function onRowClick(index: number, event: MouseEvent): void {
  setActiveIndex(index)
  toggleAtIndex(index, event.shiftKey)
}

function onSearchKeydown(event: KeyboardEvent): void {
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    setActiveIndex(visibleEntries.value.length ? activeIndex.value + 1 : 0)
    return
  }
  if (event.key === 'ArrowUp') {
    event.preventDefault()
    setActiveIndex(activeIndex.value - 1)
    return
  }
  if (event.key === 'Enter') {
    event.preventDefault()
    if (event.metaKey || event.ctrlKey) {
      confirmSelection()
      return
    }
    if (visibleEntries.value.length) toggleAtIndex(activeIndex.value, event.shiftKey)
  }
}

function resetState(): void {
  activeTab.value = 'items'
  query.value = ''
  results.value = []
  selected.value = []
  activeIndex.value = 0
  anchorKey.value = null
  activeRequest += 1
  loading.value = false
  if (searchTimer) clearTimeout(searchTimer)
}

watch(
  () => props.open,
  (open) => {
    if (!open) return
    resetState()
    void searchItems()
  },
)

watch(query, () => {
  if (!props.open) return
  activeIndex.value = 0
  anchorKey.value = null
  if (activeTab.value === 'items') scheduleSearch()
})

watch(activeTab, (tab) => {
  if (!props.open) return
  activeIndex.value = 0
  anchorKey.value = null
  if (tab === 'items' && !results.value.length) void searchItems()
})

watch(
  () => visibleEntries.value.length,
  () => {
    if (activeIndex.value > visibleEntries.value.length - 1) {
      activeIndex.value = Math.max(visibleEntries.value.length - 1, 0)
    }
  },
)

function confirmSelection(): void {
  if (!selectedCount.value) return
  emit(
    'select',
    selected.value.map((entry) => entry.selection),
  )
  emit('close')
}

onBeforeUnmount(() => {
  activeRequest += 1
  if (searchTimer) clearTimeout(searchTimer)
})
</script>

<template>
  <AppModal
    :open="open"
    title="Pilih Barang"
    description="Cari barang atau pilih dari riwayat harga pelanggan. Centang barang yang ingin dimasukkan ke nota penjualan."
    size="xl"
    @close="emit('close')"
  >
    <div class="space-y-4">
      <!-- Tab -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition"
            :class="
              activeTab === 'items'
                ? 'bg-white text-brand-700 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            "
            @click="activeTab = 'items'"
          >
            <PackageSearch class="h-3.5 w-3.5" />
            Cari Barang
          </button>
          <button
            type="button"
            class="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition"
            :class="
              activeTab === 'history'
                ? 'bg-white text-brand-700 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            "
            @click="activeTab = 'history'"
          >
            <History class="h-3.5 w-3.5" />
            Riwayat Harga Pelanggan
          </button>
        </div>
        <span class="text-xs text-slate-500">
          Dipilih: <strong class="text-slate-700">{{ selectedCount }}</strong>
        </span>
      </div>

      <!-- Search -->
      <div class="relative">
        <Search
          class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
        />
        <input
          v-model="query"
          type="text"
          class="input pl-9"
          :placeholder="
            activeTab === 'items'
              ? 'Cari nama atau barcode barang…'
              : 'Cari nama atau barcode barang…'
          "
          aria-label="Cari barang"
          @keydown="onSearchKeydown"
        />
        <Loader2
          v-if="activeTab === 'items' && loading"
          class="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-brand-500"
        />
      </div>

      <p class="text-[11px] text-slate-400">
        ↑/↓ pilih baris · Enter centang · Shift+Enter atau Shift+klik pilih rentang ·
        Ctrl/⌘+Enter tambahkan ke nota
      </p>

      <!-- Tab: Cari Barang -->
      <div
        v-if="activeTab === 'items'"
        ref="listContainer"
        class="max-h-80 overflow-y-auto rounded-lg border border-slate-200"
      >
        <div v-if="loading && !results.length" class="space-y-2 p-3">
          <div v-for="n in 4" :key="n" class="h-11 animate-pulse rounded bg-slate-100" />
        </div>

        <p
          v-else-if="!results.length"
          class="px-3 py-8 text-center text-sm text-slate-500"
        >
          Tidak ada barang aktif yang cocok.
        </p>

        <ul v-else class="divide-y divide-slate-100">
          <li v-for="(item, index) in results" :key="item.id">
            <div
              :data-row-index="index"
              class="flex cursor-pointer items-start gap-3 px-3 py-2.5 transition"
              :class="
                index === activeIndex
                  ? 'bg-brand-50 ring-1 ring-inset ring-brand-200'
                  : 'hover:bg-brand-50/60'
              "
              @mouseenter="activeIndex = index"
              @click="onRowClick(index, $event)"
            >
              <input
                type="checkbox"
                tabindex="-1"
                class="pointer-events-none mt-1 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                :checked="isSelected(itemKey(item))"
                :aria-label="`Pilih ${item.name}`"
              />
              <span class="min-w-0 flex-1">
                <span class="block truncate text-sm font-medium text-slate-800">
                  {{ item.name }}
                </span>
                <span class="mt-0.5 block truncate text-xs text-slate-500">
                  <span class="font-mono">{{ item.barcode }}</span>
                  · {{ item.unit }}
                  · HJ1 {{ formatRupiah(item.hj1) }}
                  · HJ2 {{ formatRupiah(item.hj2) }}
                  · HJ3 {{ formatRupiah(item.hj3) }}
                  · HJ4 {{ formatRupiah(item.hj4) }}
                </span>
              </span>
            </div>
          </li>
        </ul>
      </div>

      <!-- Tab: Riwayat Harga Pelanggan -->
      <div
        v-else
        ref="listContainer"
        class="max-h-80 overflow-y-auto rounded-lg border border-slate-200"
      >
        <div v-if="!hasCustomer" class="px-3 py-8 text-center text-sm text-slate-500">
          Pilih pelanggan terlebih dahulu untuk melihat riwayat harga.
        </div>

        <div v-else-if="isWalkIn" class="px-3 py-8 text-center text-sm text-slate-500">
          Pelanggan biasa tidak memiliki riwayat harga.
        </div>

        <div v-else-if="historyLoading" class="space-y-2 p-3">
          <div v-for="n in 4" :key="n" class="h-11 animate-pulse rounded bg-slate-100" />
        </div>

        <p
          v-else-if="!filteredHistory.length"
          class="px-3 py-8 text-center text-sm text-slate-500"
        >
          {{ priceHistory.length ? 'Tidak ada riwayat yang cocok.' : 'Belum ada riwayat harga.' }}
        </p>

        <ul v-else class="divide-y divide-slate-100">
          <li v-for="(history, index) in filteredHistory" :key="history.barang_id">
            <div
              :data-row-index="index"
              class="flex cursor-pointer items-start gap-3 px-3 py-2.5 transition"
              :class="
                index === activeIndex
                  ? 'bg-brand-50 ring-1 ring-inset ring-brand-200'
                  : 'hover:bg-brand-50/60'
              "
              @mouseenter="activeIndex = index"
              @click="onRowClick(index, $event)"
            >
              <input
                type="checkbox"
                tabindex="-1"
                class="pointer-events-none mt-1 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                :checked="isSelected(historyKey(history))"
                :aria-label="`Pilih ${history.nama_barang}`"
              />
              <span class="min-w-0 flex-1">
                <span class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                  <span class="truncate text-sm font-medium text-slate-800">
                    {{ history.nama_barang }}
                  </span>
                  <span class="text-xs font-semibold tabular-nums text-brand-700">
                    {{ formatRupiah(history.harga_terakhir) }}
                  </span>
                </span>
                <span class="mt-0.5 block text-xs text-slate-500">
                  <span class="font-mono">{{ history.barcode }}</span>
                  · {{ history.satuan }}
                  · Terakhir {{ formatDateTime(history.tanggal_transaksi_terakhir) }}
                </span>
                <span class="mt-0.5 block text-xs tabular-nums text-slate-400">
                  HJ1 {{ formatRupiah(history.hj1) }}
                  · HJ2 {{ formatRupiah(history.hj2) }}
                  · HJ3 {{ formatRupiah(history.hj3) }}
                  · HJ4 {{ formatRupiah(history.hj4) }}
                </span>
              </span>
            </div>
          </li>
        </ul>
      </div>
    </div>

    <template #footer>
      <button type="button" class="btn btn-secondary" @click="emit('close')">Batal</button>
      <button
        type="button"
        class="btn btn-primary"
        :disabled="!selectedCount"
        @click="confirmSelection"
      >
        Tambahkan ke Nota ({{ selectedCount }})
      </button>
    </template>
  </AppModal>
</template>
