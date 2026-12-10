<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Pencil, Plus, RefreshCw } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import SearchField from '@/components/common/SearchField.vue'
import DataTable from '@/components/common/DataTable.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import StatusBadge from '@/components/common/StatusBadge.vue'
import type { DataTableColumn } from '@/components/common/table'
import PostFormModal from '@/components/master/PostFormModal.vue'
import { listPosts } from '@/api/endpoints/master'
import type { MasterPost, PostCategory } from '@/api/types/master'
import { usePaginatedList } from '@/composables/usePaginatedList'

const route = useRoute()

const categoryLabels: Record<PostCategory, string> = {
  POS_OP: 'Pos OP',
  POS_OP_OTHER: 'Pos Operasional Lain-lain',
  POS_INCOME_OTHER: 'Pos Pendapatan Lain-lain',
}

const categoryType = computed<PostCategory>(
  () => route.meta.postCategory ?? 'POS_OP',
)
const categoryLabel = computed(() => categoryLabels[categoryType.value])

const activeFilter = ref<'' | 'true' | 'false'>('')
const formOpen = ref(false)
const editing = ref<MasterPost | null>(null)

const {
  items,
  meta,
  page,
  limit,
  search,
  loading,
  error,
  load,
  resetAndLoad,
  changePage,
  changeLimit,
} = usePaginatedList<MasterPost>((params) =>
  listPosts({
    page: params.page,
    limit: params.limit,
    search: params.search || undefined,
    category_type: categoryType.value,
    is_active: activeFilter.value === '' ? undefined : activeFilter.value === 'true',
  }),
)

watch(categoryType, () => {
  formOpen.value = false
  editing.value = null
  resetAndLoad()
})

watch(activeFilter, () => resetAndLoad())

function openCreate(): void {
  editing.value = null
  formOpen.value = true
}

function openEdit(post: MasterPost): void {
  editing.value = post
  formOpen.value = true
}

function handleSaved(): void {
  const wasEditing = Boolean(editing.value)
  formOpen.value = false
  editing.value = null
  if (wasEditing) void load()
  else resetAndLoad()
}

const columns: DataTableColumn[] = [
  { key: 'name', label: 'Nama Pos', width: '20rem' },
  { key: 'category', label: 'Kategori' },
  { key: 'status', label: 'Status' },
  { key: 'actions', label: 'Aksi', align: 'right', width: '5rem' },
]
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      :title="categoryLabel"
      :description="`Kelola daftar pos untuk kategori ${categoryLabel}. Kategori pos bersifat tetap setelah dibuat.`"
    >
      <template #actions>
        <button
          v-can="'master.pos.write'"
          type="button"
          class="btn btn-primary"
          @click="openCreate"
        >
          <Plus class="h-4 w-4" />
          Tambah Pos
        </button>
      </template>
    </PageHeader>

    <div class="card overflow-hidden">
      <div class="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center">
        <div class="lg:max-w-sm lg:flex-1">
          <SearchField v-model="search" placeholder="Cari nama pos…" />
        </div>

        <div class="flex items-center gap-2">
          <select
            v-model="activeFilter"
            class="input w-full sm:w-40"
            aria-label="Filter status pos"
          >
            <option value="">Semua status</option>
            <option value="true">Aktif</option>
            <option value="false">Nonaktif</option>
          </select>

          <button
            type="button"
            class="btn btn-secondary px-3"
            title="Muat ulang"
            :disabled="loading"
            @click="load"
          >
            <RefreshCw class="h-4 w-4" :class="loading ? 'animate-spin' : ''" />
          </button>
        </div>

        <p class="text-xs text-slate-400 lg:ml-auto">{{ meta.total }} pos</p>
      </div>

      <DataTable
        :columns="columns"
        :items="items"
        :loading="loading"
        :error="error"
        empty-title="Belum ada pos"
        empty-description="Tambahkan pos pertama untuk kategori ini atau ubah filter pencarian."
        @retry="load"
      >
        <template #row="{ item }">
          <td class="px-4 py-3 font-medium text-slate-800">{{ item.name }}</td>
          <td class="px-4 py-3">
            <span class="badge bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200">
              {{ categoryLabels[item.category_type] }}
            </span>
          </td>
          <td class="px-4 py-3">
            <StatusBadge :active="item.is_active" />
          </td>
          <td class="px-4 py-3 text-right">
            <button
              v-can="'master.pos.write'"
              type="button"
              class="btn btn-secondary px-2.5 py-1.5"
              :title="`Ubah ${item.name}`"
              @click="openEdit(item)"
            >
              <Pencil class="h-3.5 w-3.5" />
              <span class="sr-only">Ubah {{ item.name }}</span>
            </button>
          </td>
        </template>
      </DataTable>

      <PaginationBar
        :page="page"
        :limit="limit"
        :total="meta.total"
        :total-pages="meta.total_pages"
        :loading="loading"
        @update:page="changePage"
        @update:limit="changeLimit"
      />
    </div>

    <PostFormModal
      :open="formOpen"
      :post="editing"
      :category-type="categoryType"
      :category-label="categoryLabel"
      @close="formOpen = false"
      @saved="handleSaved"
    />
  </div>
</template>
