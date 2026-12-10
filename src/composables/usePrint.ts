import { nextTick, ref } from 'vue'

/**
 * Memicu dialog cetak browser setelah DOM siap.
 * Halaman cetak memakai PrintLayout + `.app-no-print` untuk toolbar.
 */
export function usePrint() {
  const isPrinting = ref(false)

  async function print(): Promise<void> {
    if (isPrinting.value) return
    isPrinting.value = true
    try {
      await nextTick()
      window.print()
    } finally {
      isPrinting.value = false
    }
  }

  return { isPrinting, print }
}
