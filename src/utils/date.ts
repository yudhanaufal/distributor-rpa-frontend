function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/** Tanggal lokal YYYY-MM-DD untuk input type="date". */
export function todayDateString(date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Tanggal N hari lalu (lokal) untuk default filter log. */
export function daysAgoDateString(days: number, date = new Date()): string {
  const result = new Date(date)
  result.setDate(result.getDate() - days)
  return todayDateString(result)
}

/** Hari pertama bulan berjalan (lokal) YYYY-MM-01. */
export function startOfMonthString(date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-01`
}

/** Waktu lokal YYYY-MM-DDTHH:mm untuk input type="datetime-local". */
export function nowLocalDateTimeInput(date = new Date()): string {
  return `${todayDateString(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function localDateTimeToIso(value: string): string | null {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

export function isoToLocalDateTimeInput(value?: string | null): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return `${todayDateString(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function isoToDateString(value?: string | null): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return todayDateString(date)
}
