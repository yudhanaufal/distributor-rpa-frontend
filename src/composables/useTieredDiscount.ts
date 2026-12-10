import { computed } from 'vue'

export interface TieredDiscountInput {
  buy_price: number
  qty: number
  disc1?: number | null
  disc2?: number | null
  disc3?: number | null
  disc4?: number | null
}

export interface TieredDiscountResult {
  gross: number
  netUnitCost: number
  subtotal: number
  discountAmount: number
}

function toNumber(value: number | null | undefined): number {
  const numeric = Number(value ?? 0)
  return Number.isFinite(numeric) ? numeric : 0
}

function clampPercent(value: number | null | undefined): number {
  return Math.min(Math.max(toNumber(value), 0), 100)
}

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

/**
 * Harga Bersih = Harga × (1 - d1) × (1 - d2) × (1 - d3) × (1 - d4)
 * dengan diskon dalam persen yang dihitung berurutan.
 */
export function computeTieredDiscount(input: TieredDiscountInput): TieredDiscountResult {
  const buyPrice = Math.max(toNumber(input.buy_price), 0)
  const qty = Math.max(toNumber(input.qty), 0)

  const factor =
    (1 - clampPercent(input.disc1) / 100) *
    (1 - clampPercent(input.disc2) / 100) *
    (1 - clampPercent(input.disc3) / 100) *
    (1 - clampPercent(input.disc4) / 100)

  const netUnitCost = buyPrice * factor
  const gross = buyPrice * qty
  const netTotal = netUnitCost * qty

  return {
    gross: round2(gross),
    netUnitCost: round2(netUnitCost),
    subtotal: round2(netTotal),
    discountAmount: round2(gross - netTotal),
  }
}

/** Versi reaktif untuk pratinjau real-time. */
export function useTieredDiscount(getInput: () => TieredDiscountInput) {
  return computed(() => computeTieredDiscount(getInput()))
}
