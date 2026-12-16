import { computed } from 'vue'

export interface TieredDiscountInput {
  buy_price: number
  qty: number
  bonus_qty?: number | null
  disc1?: number | null
  disc2?: number | null
  disc3?: number | null
  disc4?: number | null
  tax_rate?: number | null
}

export interface TieredDiscountResult {
  /** Jumlah unit yang dibayar (qty). */
  qty: number
  /** Total unit diterima (qty + bonus_qty). */
  totalQty: number
  /** Harga beli efektif setelah bonus: buy_price × qty / (qty + bonus_qty). */
  effectivePrice: number
  gross: number
  /** HPP bersih sebelum PPN (setelah diskon 1–4). */
  netUnitCost: number
  /** HPP bersih setelah ditambah PPN. */
  unitCostWithTax: number
  /** Subtotal sebelum PPN. */
  subtotal: number
  taxAmount: number
  /** Subtotal setelah ditambah PPN. */
  subtotalWithTax: number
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
 * Urutan perhitungan:
 * 1. Harga beli efektif = buy_price × qty / (qty + bonus_qty)
 * 2. Harga Bersih = Harga efektif × (1 - d1) × (1 - d2) × (1 - d3) × (1 - d4)
 * 3. HPP bersih setelah PPN = Harga Bersih × (1 + tax_rate / 100)
 * Subtotal dihitung atas seluruh unit diterima (qty + bonus_qty), sehingga
 * total yang dibayar tetap buy_price × qty dikali faktor diskon.
 */
export function computeTieredDiscount(input: TieredDiscountInput): TieredDiscountResult {
  const buyPrice = Math.max(toNumber(input.buy_price), 0)
  const qty = Math.max(toNumber(input.qty), 0)
  const bonusQty = Math.max(toNumber(input.bonus_qty), 0)
  const totalQty = qty + bonusQty

  const effectivePrice = totalQty > 0 ? (buyPrice * qty) / totalQty : buyPrice

  const factor =
    (1 - clampPercent(input.disc1) / 100) *
    (1 - clampPercent(input.disc2) / 100) *
    (1 - clampPercent(input.disc3) / 100) *
    (1 - clampPercent(input.disc4) / 100)

  const taxRate = clampPercent(input.tax_rate)
  const netUnitCost = effectivePrice * factor
  const gross = buyPrice * qty
  const netTotal = netUnitCost * totalQty
  const taxAmount = netTotal * (taxRate / 100)
  const netTotalWithTax = netTotal + taxAmount
  const unitCostWithTax = totalQty > 0 ? netTotalWithTax / totalQty : netUnitCost * (1 + taxRate / 100)

  return {
    qty,
    totalQty,
    effectivePrice: round2(effectivePrice),
    gross: round2(gross),
    netUnitCost: round2(netUnitCost),
    unitCostWithTax: round2(unitCostWithTax),
    subtotal: round2(netTotal),
    taxAmount: round2(taxAmount),
    subtotalWithTax: round2(netTotalWithTax),
    discountAmount: round2(gross - netTotal),
  }
}

/** Versi reaktif untuk pratinjau real-time. */
export function useTieredDiscount(getInput: () => TieredDiscountInput) {
  return computed(() => computeTieredDiscount(getInput()))
}
