import type {
  CentralMutationData,
  CentralMutationStatus,
  SubFundJenis,
  SubFundMutationCategory,
  SubFundMutationType,
} from '@/api/types/centralFund'

export {
  CENTRAL_MUTATION_STATUSES,
  CENTRAL_MUTATION_TYPES,
  SUB_FUND_JENIS_LIST,
  SUB_FUND_MUTATION_TYPES,
} from '@/api/types/centralFund'

export const mutationTypeLabels: Record<SubFundMutationType, string> = {
  MASUK: 'Kas Masuk',
  KELUAR: 'Kas Keluar',
  PEMBERIAN: 'Pemberian Dana',
  PINJAM: 'Pinjaman',
  KEMBALI: 'Pengembalian Pinjaman',
  PEMBALIKAN: 'Pembalikan',
  KELUAR_SUB_DANA: 'Kas Keluar Sub-Dana',
  ANGSURAN: 'Angsuran Inventaris',
  PEMBALIKAN_ANGSURAN: 'Pembalikan Angsuran',
}

export const mutationTypeTones: Record<SubFundMutationType, string> = {
  MASUK: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  KELUAR: 'bg-rose-50 text-rose-700 ring-rose-200',
  PEMBERIAN: 'bg-brand-50 text-brand-700 ring-brand-200',
  PINJAM: 'bg-amber-50 text-amber-700 ring-amber-200',
  KEMBALI: 'bg-sky-50 text-sky-700 ring-sky-200',
  PEMBALIKAN: 'bg-slate-100 text-slate-600 ring-slate-300',
  KELUAR_SUB_DANA: 'bg-rose-50 text-rose-700 ring-rose-200',
  ANGSURAN: 'bg-orange-50 text-orange-700 ring-orange-200',
  PEMBALIKAN_ANGSURAN: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
}

export const mutationCategoryLabels: Record<SubFundMutationCategory, string> = {
  MUTASI_PUSAT: 'Mutasi Pusat',
  ANGSURAN_INVENTARIS: 'Angsuran Inventaris',
}

export function mutationCategoryLabel(
  kategori?: string | null,
  type?: string,
): string {
  if (kategori) {
    return mutationCategoryLabels[kategori as SubFundMutationCategory] ?? kategori
  }
  if (type === 'ANGSURAN' || type === 'PEMBALIKAN_ANGSURAN') {
    return 'Angsuran Inventaris'
  }
  return 'Mutasi Pusat'
}

export const mutationStatusLabels: Record<CentralMutationStatus, string> = {
  AKTIF: 'Aktif',
  LUNAS: 'Lunas',
  DIBALIK: 'Dibalik',
}

export const mutationStatusTones: Record<CentralMutationStatus, string> = {
  AKTIF: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  LUNAS: 'bg-sky-50 text-sky-700 ring-sky-200',
  DIBALIK: 'bg-rose-50 text-rose-700 ring-rose-200',
}

export const subFundJenisLabels: Record<SubFundJenis, string> = {
  PAJAK: 'Pajak',
  FREEZER: 'Freezer',
  ANGSURAN: 'Angsuran',
  LAINNYA: 'Lainnya',
}

export const subFundJenisTones: Record<SubFundJenis, string> = {
  PAJAK: 'bg-violet-50 text-violet-700 ring-violet-200',
  FREEZER: 'bg-sky-50 text-sky-700 ring-sky-200',
  ANGSURAN: 'bg-amber-50 text-amber-700 ring-amber-200',
  LAINNYA: 'bg-slate-100 text-slate-600 ring-slate-200',
}

// Helper aman untuk template (nilai dari API bisa berupa string apa adanya).

export function mutationTypeLabel(type: string): string {
  return mutationTypeLabels[type as SubFundMutationType] ?? type
}

export function mutationTypeTone(type: string): string {
  return (
    mutationTypeTones[type as SubFundMutationType] ??
    'bg-slate-100 text-slate-600 ring-slate-200'
  )
}

export function mutationStatusLabel(status: string): string {
  return mutationStatusLabels[status as CentralMutationStatus] ?? status
}

export function mutationStatusTone(status: string): string {
  return (
    mutationStatusTones[status as CentralMutationStatus] ??
    'bg-slate-100 text-slate-600 ring-slate-200'
  )
}

export function subFundJenisLabel(jenis: string): string {
  return subFundJenisLabels[jenis as SubFundJenis] ?? jenis
}

export function subFundJenisTone(jenis: string): string {
  return (
    subFundJenisTones[jenis as SubFundJenis] ??
    'bg-slate-100 text-slate-600 ring-slate-200'
  )
}

/** Label alur dana: Bank Utama ↔ sub-dana, antar sub-dana, atau kas keluar sub-dana. */
export function mutationFundFlow(
  mutation: Pick<CentralMutationData, 'from_fund' | 'to_fund'> & { type: string },
): string {
  const from = mutation.from_fund?.nama
  const to = mutation.to_fund?.nama
  if (mutation.type === 'KELUAR_SUB_DANA') {
    return from ? `Kas keluar ${from}` : 'Kas keluar sub-dana'
  }
  if (mutation.type === 'ANGSURAN') {
    return from ? `${from} → Angsuran Inventaris` : 'Angsuran Inventaris'
  }
  if (mutation.type === 'PEMBALIKAN_ANGSURAN') {
    return to ? `Pembalikan Angsuran → ${to}` : 'Pembalikan Angsuran'
  }
  if (from && to) return `${from} → ${to}`
  if (to) return `Bank Utama → ${to}`
  if (from) return `${from} → Bank Utama`
  return 'Bank Utama'
}

/** Arah pengaruh terhadap Saldo Pusat. */
export function mutationCentralEffect(mutation: CentralMutationData): 'in' | 'out' | 'none' {
  const delta = Number(mutation.central_delta ?? 0)
  if (delta > 0) return 'in'
  if (delta < 0) return 'out'
  return 'none'
}
