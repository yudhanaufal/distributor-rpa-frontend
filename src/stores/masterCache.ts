import { defineStore } from 'pinia'

interface CacheEntry {
  value: unknown
  expiresAt: number
}

const DEFAULT_TTL_MS = 5 * 60 * 1000

/**
 * Cache ringan untuk dropdown master (Barang, Pelanggan, Supplier,
 * Sumber Uang, Pos). Modul API tinggal memanggil `remember(key, loader)`.
 */
export const useMasterCacheStore = defineStore('masterCache', {
  state: () => ({
    entries: {} as Record<string, CacheEntry>,
  }),
  actions: {
    get<T>(key: string): T | null {
      const entry = this.entries[key]
      if (!entry) return null
      if (entry.expiresAt <= Date.now()) {
        delete this.entries[key]
        return null
      }
      return entry.value as T
    },
    async remember<T>(
      key: string,
      loader: () => Promise<T>,
      ttlMs = DEFAULT_TTL_MS,
    ): Promise<T> {
      const cached = this.get<T>(key)
      if (cached !== null) return cached

      const value = await loader()
      this.entries[key] = { value, expiresAt: Date.now() + ttlMs }
      return value
    },
    forget(key: string): void {
      delete this.entries[key]
    },
    clear(): void {
      this.entries = {}
    },
  },
})
