import type { InventoryStatus } from '@/api/types/asset'

export const inventoryStatusLabels: Record<InventoryStatus, string> = {
  ANGSURAN: 'Angsuran',
  LUNAS: 'Lunas',
}

export const inventoryStatusTones: Record<InventoryStatus, string> = {
  ANGSURAN: 'bg-amber-50 text-amber-700 ring-amber-200',
  LUNAS: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
}

export function installmentStatusConfig(status: string): {
  label: string
  classes: string
  dot: string
} {
  if (status === 'AKTIF') {
    return {
      label: 'Aktif',
      classes: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
      dot: 'bg-emerald-500',
    }
  }
  if (status === 'DIBALIK') {
    return {
      label: 'Dibalik',
      classes: 'bg-rose-50 text-rose-700 ring-rose-200',
      dot: 'bg-rose-500',
    }
  }
  return {
    label: status,
    classes: 'bg-slate-100 text-slate-600 ring-slate-200',
    dot: 'bg-slate-400',
  }
}
