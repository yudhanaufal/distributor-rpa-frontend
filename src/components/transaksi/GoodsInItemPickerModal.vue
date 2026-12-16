<script lang="ts">
import type { Item } from '@/api/types/master'
import type { LastPurchaseData } from '@/api/types/transactions'

export type GoodsInPickerSelection =
  | { kind: 'item'; item: Item }
  | { kind: 'history'; purchase: LastPurchaseData }
</script>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { History, Loader2, PackageSearch, Search } from '@lucide/vue'
import AppModal from '@/components/common/AppModal.vue'
import { listItems } from '@/api/endpoints/master'
import { formatDate, formatRupiah } from '@/utils/format'

const props = withDefaults(
  defineProps<{
    open: boolean
    lastPurchases: LastPurchaseData[]
    historyLoading?: boolean
    hasSupplier?: boolean
  }>(),
  {
    historyLoading: false,
    hasSupplier: false,
  },
)

const emit = defineEmits<{ close: []; select: [selections: GoodsInPickerSelection[]] }>()

type Tab = 'items' | 'history'

interface SelectedEntry {
  key: string
  selection: GoodsInPickerSelection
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

function historyKey(purchase: LastPurchaseData): string {
  return `history:${purchase.goods_in_note_id}:${purchase.item_id}`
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
  if (!keyword) return props.lastPurchases
  return props.lastPurchases.filter((purchase) => {
    const haystack = `${purchase.name} ${purchase.barcode ?? ''} ${purchase.note_number}`.toLowerCase()
    return haystack.includes(keyword)
  })
})

/** Daftar entri yang sedang tampil sesuai tab aktif — dipakai untuk navigasi keyboard. */
const visibleEntries = computed<SelectedEntry[]>(() => {
  if (activeTab.value === 'items') {
    return results.value.map((item) => ({
      key: itemKey(item),
      selection: { kind: 'item', item },
    }))
  }
  if (!props.hasSupplier) return []
  return filteredHistory.value.map((purchase) => ({
    key: historyKey(purchase),
    selection: { kind: 'history', purchase },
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
    description="Cari barang atau pilih dari riwayat pembelian terakhir supplier. Centang barang yang ingin dimasukkan ke nota."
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
            Riwayat Pembelian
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
              : 'Cari nama barang, barcode, atau nomor nota…'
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
                  <template v-if="item.qty_per_carton > 0">
                    · 1 karton = {{ item.qty_per_carton }} {{ item.unit }}
                  </template>
                  · HPP {{ formatRupiah(item.master_hpp) }}
                </span>
              </span>
            </div>
          </li>
        </ul>
      </div>

      <!-- Tab: Riwayat Pembelian -->
      <div
        v-else
        ref="listContainer"
        class="max-h-80 overflow-y-auto rounded-lg border border-slate-200"
      >
        <div v-if="!hasSupplier" class="px-3 py-8 text-center text-sm text-slate-500">
          Pilih supplier terlebih dahulu untuk melihat riwayat pembelian.
        </div>

        <div v-else-if="historyLoading" class="space-y-2 p-3">
          <div v-for="n in 4" :key="n" class="h-11 animate-pulse rounded bg-slate-100" />
        </div>

        <p
          v-else-if="!filteredHistory.length"
          class="px-3 py-8 text-center text-sm text-slate-500"
        >
          {{ lastPurchases.length ? 'Tidak ada riwayat yang cocok.' : 'Belum ada riwayat pembelian.' }}
        </p>

        <ul v-else class="divide-y divide-slate-100">
          <li
            v-for="(purchase, index) in filteredHistory"
            :key="`${purchase.goods_in_note_id}-${purchase.item_id}`"
          >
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
                :checked="isSelected(historyKey(purchase))"
                :aria-label="`Pilih ${purchase.name}`"
              />
              <span class="min-w-0 flex-1">
                <span class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                  <span class="truncate text-sm font-medium text-slate-800">
                    {{ purchase.name }}
                  </span>
                  <span class="text-xs font-medium tabular-nums text-slate-700">
                    {{ formatRupiah(purchase.buy_price) }}
                  </span>
                </span>
                <span class="mt-0.5 block text-xs text-slate-500">
                  <span class="font-mono">{{ purchase.barcode }}</span>
                  · {{ purchase.note_number }} ({{ formatDate(purchase.note_date) }})
                </span>
                <span class="mt-0.5 block text-xs tabular-nums text-slate-400">
                  Diskon {{ purchase.disc1 }}% · {{ purchase.disc2 }}% · {{ purchase.disc3 }}% · {{ purchase.disc4 }}%
                  · HPP bersih {{ formatRupiah(purchase.net_unit_cost) }}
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
