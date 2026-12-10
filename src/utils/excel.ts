import type { Cell } from 'write-excel-file/browser'

export interface ExcelColumn {
  key: string
  header: string
  width?: number
  /** Format angka Excel, mis. '#,##0' atau '#,##0.00"%"'. */
  format?: string
}

export interface ExcelRowsOptions {
  fileName: string
  sheetName: string
  title?: string
  subtitle?: string
  columns: ExcelColumn[]
  rows: Record<string, unknown>[]
}

function toCell(value: unknown, column: ExcelColumn): Cell {
  if (value === null || value === undefined) {
    return { value: '', type: String }
  }

  if (typeof value === 'number' && Number.isFinite(value)) {
    return {
      value,
      type: Number,
      format: column.format ?? '#,##0',
      align: 'right',
    }
  }

  return { value: String(value), type: String, align: 'left' }
}

/**
 * Menulis workbook .xlsx satu sheet. Library di-load lazy agar tidak
 * membebani bundle awal aplikasi.
 */
export async function exportRowsToExcel(options: ExcelRowsOptions): Promise<void> {
  const { default: writeXlsxFile } = await import('write-excel-file/browser')

  const data: Cell[][] = []

  if (options.title) {
    data.push([{ value: options.title, fontWeight: 'bold', fontSize: 14 }])
  }
  if (options.subtitle) {
    data.push([{ value: options.subtitle, fontSize: 10, textColor: '#64748B' }])
  }
  if (data.length) data.push([])

  data.push(
    options.columns.map((column) => ({
      value: column.header,
      fontWeight: 'bold' as const,
      backgroundColor: '#E2E8F0',
      borderStyle: 'thin' as const,
      borderColor: '#CBD5E1',
      align: 'center' as const,
      wrap: true,
    })),
  )

  for (const row of options.rows) {
    data.push(options.columns.map((column) => toCell(row[column.key], column)))
  }

  await writeXlsxFile(data, {
    sheet: options.sheetName,
    columns: options.columns.map((column) => ({ width: column.width ?? 18 })),
    showGridLines: false,
  }).toFile(options.fileName)
}

function sanitizeFilePart(value: string): string {
  return value
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80)
}

export function excelFileName(prefix: string, suffix?: string): string {
  const date = new Date()
  const stamp = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  const safePrefix = sanitizeFilePart(prefix)
  const tail = suffix ? `-${sanitizeFilePart(suffix)}` : ''
  return `${safePrefix}${tail}-${stamp}.xlsx`
}
