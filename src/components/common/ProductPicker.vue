<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { Loader2, PackageSearch, Plus, Search } from '@lucide/vue'
import { listItems } from '@/api/endpoints/master'
import type { Item } from '@/api/types/master'
import { formatRupiah } from '@/utils/format'

withDefaults(
  defineProps<{
    placeholder?: string
    disabled?: boolean
  }>(),
  {
    placeholder: 'Cari nama atau barcode barang…',
    disabled: false,
  },
)

const emit = defineEmits<{ select: [item: Item] }>()

const query = ref('')
const results = ref<Item[]>([])
const loading = ref(false)
const open = ref(false)

let searchTimer: ReturnType<typeof setTimeout> | undefined
let activeRequest = 0
let blurTimer: ReturnType<typeof setTimeout> | undefined

async function search(): Promise<void> {
  const requestId = ++activeRequest
  loading.value = true
  try {
    const response = await listItems({
      page: 1,
      limit: 20,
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
    if (open.value) void search()
  }, 300)
}

function onFocus(): void {
  if (blurTimer) clearTimeout(blurTimer)
  open.value = true
  if (!results.value.length) void search()
}

function onBlur(): void {
  blurTimer = setTimeout(() => {
    open.value = false
  }, 150)
}

function select(item: Item): void {
  emit('select', item)
  open.value = false
  query.value = ''
  results.value = []
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') open.value = false
}

watch(query, () => {
  if (!open.value) return
  scheduleSearch()
})

onBeforeUnmount(() => {
  activeRequest += 1
  if (searchTimer) clearTimeout(searchTimer)
  if (blurTimer) clearTimeout(blurTimer)
})
</script>

<template>
  <div class="relative">
    <Search
      class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
    />
    <input
      v-model="query"
      type="text"
      class="input pl-9 pr-9"
      :placeholder="placeholder"
      :disabled="disabled"
      role="combobox"
      aria-autocomplete="list"
      :aria-expanded="open"
      aria-label="Cari barang"
      @focus="onFocus"
      @blur="onBlur"
      @keydown="onKeydown"
    />
    <Loader2
      v-if="loading"
      class="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-brand-500"
    />

    <div
      v-if="open && !disabled"
      class="absolute left-0 right-0 z-40 mt-1 max-h-72 overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-xl"
      role="listbox"
    >
      <button
        v-for="item in results"
        :key="item.id"
        type="button"
        class="flex w-full items-start gap-3 px-3 py-2.5 text-left transition hover:bg-brand-50"
        role="option"
        @mousedown.prevent="select(item)"
      >
        <span
          class="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-500"
        >
          <PackageSearch class="h-4 w-4" />
        </span>
        <span class="min-w-0 flex-1">
          <span class="block truncate text-sm font-medium text-slate-800">
            {{ item.name }}
          </span>
          <span class="mt-0.5 block truncate text-xs text-slate-500">
            <span class="font-mono">{{ item.barcode }}</span>
            · {{ item.unit }}
            · HJ1 {{ formatRupiah(item.hj1) }}
          </span>
        </span>
        <Plus class="mt-1 h-4 w-4 shrink-0 text-brand-500" />
      </button>

      <p v-if="!loading && !results.length" class="px-3 py-6 text-center text-sm text-slate-500">
        Tidak ada barang aktif yang cocok.
      </p>
    </div>
  </div>
</template>
