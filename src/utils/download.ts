export interface DownloadedFile {
  blob: Blob
  filename: string
}

/** Memicu unduhan file dari Blob di browser. */
export function saveDownloadedFile(file: DownloadedFile): void {
  const url = URL.createObjectURL(file.blob)
  const link = document.createElement('a')
  link.href = url
  link.download = file.filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Membaca nama file dari header Content-Disposition (inline/attachment). */
export function filenameFromContentDisposition(
  header: string | string[] | undefined,
  fallback: string,
): string {
  const raw = Array.isArray(header) ? header[0] : header
  if (!raw) return fallback

  const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(raw)
  if (utf8?.[1]) {
    try {
      return decodeURIComponent(utf8[1].trim().replace(/^"|"$/g, ''))
    } catch {
      // lanjut ke pola filename biasa
    }
  }

  const plain = /filename="?([^";]+)"?/i.exec(raw)
  return plain?.[1]?.trim() || fallback
}
