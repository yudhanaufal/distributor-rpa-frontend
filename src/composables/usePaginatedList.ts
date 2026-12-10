import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import { ApiError } from '@/api/errors'
import type { PageMeta, PaginatedResponse } from '@/api/types/master'

export interface ListRequestParams {
  page: number
  limit: number
  search: string
}

interface UsePaginatedListOptions {
  limit?: number
  searchDelayMs?: number
  /** Set false untuk memuat manual (mis. tab yang belum dibuka). Default true. */
  autoLoad?: boolean
}

const DEFAULT_LIMIT = 20
const DEFAULT_SEARCH_DELAY = 350

/**
 * Mengelola state daftar master: pencarian (debounced), pagination,
 * loading, error, dan proteksi respons usang.
 *
 * `fetcher` membaca filter reaktif milik halaman melalui closure; halaman
 * memanggil `resetAndLoad()` saat filter berubah.
 */
export function usePaginatedList<T>(
  fetcher: (params: ListRequestParams) => Promise<PaginatedResponse<T>>,
  options: UsePaginatedListOptions = {},
) {
  const initialLimit = options.limit ?? DEFAULT_LIMIT

  const items = ref([]) as Ref<T[]>
  const meta = ref<PageMeta>({
    page: 1,
    limit: initialLimit,
    total: 0,
    total_pages: 0,
  })
  const page = ref(1)
  const limit = ref(initialLimit)
  const search = ref('')
  const loading = ref(false)
  const error = ref<string | null>(null)

  let activeRequest = 0
  let searchTimer: ReturnType<typeof setTimeout> | undefined

  async function load(): Promise<void> {
    const requestId = ++activeRequest
    loading.value = true
    error.value = null

    try {
      const result = await fetcher({
        page: page.value,
        limit: limit.value,
        search: search.value.trim(),
      })

      if (requestId !== activeRequest) return

      items.value = result.data ?? []
      meta.value = result.meta ?? {
        page: page.value,
        limit: limit.value,
        total: items.value.length,
        total_pages: 1,
      }
    } catch (caught) {
      if (requestId !== activeRequest) return
      items.value = []
      error.value =
        caught instanceof ApiError ? caught.message : 'Gagal memuat data. Silakan coba lagi.'
    } finally {
      if (requestId === activeRequest) loading.value = false
    }
  }

  function resetAndLoad(): void {
    page.value = 1
    void load()
  }

  function changePage(nextPage: number): void {
    const maxPage = Math.max(meta.value.total_pages, 1)
    const target = Math.min(Math.max(nextPage, 1), maxPage)
    if (target === page.value) return
    page.value = target
    void load()
  }

  function changeLimit(nextLimit: number): void {
    if (nextLimit === limit.value) return
    limit.value = nextLimit
    page.value = 1
    void load()
  }

  watch(search, () => {
    if (searchTimer) clearTimeout(searchTimer)
    searchTimer = setTimeout(() => {
      page.value = 1
      void load()
    }, options.searchDelayMs ?? DEFAULT_SEARCH_DELAY)
  })

  if (options.autoLoad !== false) {
    onMounted(() => {
      void load()
    })
  }

  onBeforeUnmount(() => {
    activeRequest += 1
    if (searchTimer) clearTimeout(searchTimer)
  })

  return {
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
  }
}
