import type { PaginatedResponse, PaginationQuery } from './master'

// ===========================================================================
// BARANG MASUK (goods-in)
// ===========================================================================

export type GoodsInStatus = 'ACTIVE' | 'CANCELLED'

export interface GoodsInItemRequest {
  item_id: string
  qty: number
  bonus_qty?: number
  buy_price: number
  disc1?: number
  disc2?: number
  disc3?: number
  disc4?: number
  tax_rate?: number
}

export interface GoodsInCreateRequest {
  supplier_id: string
  note_date: string
  notes?: string
  items: GoodsInItemRequest[]
}

export interface GoodsInCancelRequest {
  cancel_reason: string
}

export interface GoodsInSupplier {
  id: string
  name: string
  tax_category?: string
}

export interface GoodsInPayable {
  id?: string
  original_amount?: number
  paid_amount?: number
  remaining_amount?: number
  status?: string
}

export interface GoodsInItem {
  id?: string
  item_id: string
  barcode?: string
  name?: string
  unit?: string
  qty: number
  bonus_qty?: number
  buy_price: number
  disc1: number
  disc2: number
  disc3: number
  disc4: number
  net_unit_cost: number
  discount_amount: number
  subtotal: number
  tax_rate?: number
  tax_amount?: number
}

export interface GoodsInDetail {
  id: string
  note_number: string
  note_date: string
  status: GoodsInStatus
  supplier: GoodsInSupplier
  items: GoodsInItem[]
  notes?: string
  gross_total: number
  total_discount_amount: number
  total_tax_amount?: number
  total_amount: number
  tax_category_snapshot?: string
  payable?: GoodsInPayable
  cancel_reason?: string
  cancelled_at?: string
  cancelled_by?: string
  created_by?: string
  created_at?: string
  updated_at?: string
}

export interface GoodsInSummary {
  id: string
  note_number: string
  note_date: string
  status: GoodsInStatus
  supplier_id: string
  supplier_name: string
  item_count: number
  gross_total: number
  total_discount_amount: number
  total_tax_amount?: number
  total_amount: number
  tax_category_snapshot?: string
  cancel_reason?: string
  cancelled_at?: string
  created_at?: string
}

export interface GoodsInTotals {
  gross_total: number
  total_discount_amount: number
  total_tax_amount?: number
  total_amount: number
}

export interface GoodsInListResponse extends PaginatedResponse<GoodsInSummary> {
  summary?: GoodsInTotals
}

export interface GoodsInListQuery extends PaginationQuery {
  start_date?: string
  end_date?: string
  supplier_id?: string
  status?: GoodsInStatus
}

export interface LastPurchaseData {
  goods_in_note_id: string
  note_number: string
  note_date: string
  supplier_id: string
  supplier_name: string
  item_id: string
  name: string
  barcode?: string
  unit?: string
  qty: number
  bonus_qty?: number
  buy_price: number
  disc1: number
  disc2: number
  disc3: number
  disc4: number
  net_unit_cost: number
  discount_amount: number
  subtotal: number
  tax_rate?: number
  tax_amount?: number
}

export interface LastPurchasesResponse {
  success: boolean
  data: LastPurchaseData[]
  meta: {
    page: number
    limit: number
    total: number
    total_pages: number
  }
}

// ===========================================================================
// BARANG KELUAR (penjualan)
// ===========================================================================

export type SaleStatus = 'SEMENTARA' | 'FINAL' | 'DIBATALKAN'
export type PriceCategory = 'HJ1' | 'HJ2' | 'HJ3' | 'HJ4'

export interface SaleItemRequest {
  barang_id: string
  qty: number
  harga_jual: number
}

export interface SaleCreateRequest {
  pelanggan_id: string
  tanggal: string
  kategori_harga: PriceCategory
  keterangan?: string
  items: SaleItemRequest[]
}

export interface SaleUpdateRequest {
  items: SaleItemRequest[]
  kategori_harga?: PriceCategory
  keterangan?: string
  pelanggan_id?: string
  tanggal?: string
}

export interface SaleCancelRequest {
  reason?: string
}

export interface SaleListItem {
  id: string
  nomor_invoice: string
  tanggal: string
  pelanggan_id: string
  nama_pelanggan: string
  pemasar_id?: string
  nama_pemasar?: string
  kategori_harga?: PriceCategory
  status: SaleStatus
  jumlah_item: number
  total_nominal: number
  total_tax_amount?: number
  finalized_at?: string
  cancelled_at?: string
  cancel_reason?: string
  created_at?: string
}

export interface SaleItem {
  id?: string
  barang_id: string
  barcode?: string
  nama_barang: string
  satuan?: string
  qty: number
  harga_jual: number
  subtotal: number
  tax_rate?: number
  tax_amount?: number
  is_harga_manual: boolean
}

export interface SaleCustomerRef {
  id: string
  nama: string
}

export interface SaleMarketerRef {
  id: string
  nama: string
}

export interface SalePiutang {
  id?: string
  total_tagihan?: number
  total_terbayar?: number
  sisa_piutang?: number
  status?: string
}

export interface SaleDetail {
  id: string
  nomor_invoice: string
  tanggal: string
  status: SaleStatus
  kategori_harga: PriceCategory
  keterangan?: string
  pelanggan: SaleCustomerRef
  pemasar?: SaleMarketerRef
  piutang?: SalePiutang | null
  items: SaleItem[]
  total_nominal: number
  total_tax_amount?: number
  finalized_at?: string
  cancelled_at?: string
  cancelled_by?: string
  cancel_reason?: string
  created_by?: string
  created_at?: string
}

export interface SaleListQuery extends PaginationQuery {
  status?: SaleStatus
  tanggal_awal?: string
  tanggal_akhir?: string
  pelanggan_id?: string
  pemasar_id?: string
}

export interface AvailabilityData {
  barang_id: string
  barcode?: string
  nama_barang: string
  satuan?: string
  stok_fisik: number
  stok_direservasi: number
  stok_tersedia: number
}

export interface PriceHistoryData {
  barang_id: string
  barcode?: string
  nama_barang: string
  satuan?: string
  harga_terakhir: number
  hj1: number
  hj2: number
  hj3: number
  hj4: number
  tanggal_transaksi_terakhir: string
}

export interface PriceHistoryResponse {
  success: boolean
  data: PriceHistoryData[]
  meta: {
    page: number
    limit: number
    total: number
    total_pages: number
  }
}

export interface SalePrintItem {
  nama_barang: string
  qty: number
  satuan?: string
  harga_jual: number
  subtotal: number
  /**
   * Bukan field kontrak backend `GET /penjualan/{id}/print`; diisi di klien
   * dari master barang (`qty_per_carton`) agar nota dapat menampilkan qty karton.
   */
  qty_per_carton?: number | null
}

export interface SalePrintData {
  nomor_invoice: string
  nama_pelanggan: string
  tanggal: string
  items: SalePrintItem[]
  total_nominal: number
  keterangan?: string
}

// ===========================================================================
// RETUR
// ===========================================================================

export interface ReturnItemRequest {
  barang_id: string
  qty: number
}

export interface ReturnItem {
  id?: string
  barang_id: string
  barcode?: string
  nama_barang: string
  satuan?: string
  qty: number
}

export interface ReturnPelangganRef {
  id: string
  nama: string
}

export interface ReturnSupplierRef {
  id: string
  nama: string
}

export interface CustomerReturn {
  id: string
  nomor_retur: string
  tanggal: string
  pelanggan: ReturnPelangganRef
  keterangan: string
  jumlah_item?: number
  items: ReturnItem[]
  dibuat_oleh?: string
  dibuat_pada?: string
}

export interface SupplierReturn {
  id: string
  tanggal: string
  supplier: ReturnSupplierRef
  keterangan: string
  jumlah_item?: number
  items: ReturnItem[]
  dibuat_oleh?: string
  dibuat_pada?: string
}

export interface CustomerReturnCreateRequest {
  pelanggan_id: string
  tanggal: string
  keterangan: string
  items: ReturnItemRequest[]
}

export interface SupplierReturnCreateRequest {
  supplier_id: string
  tanggal: string
  keterangan: string
  items: ReturnItemRequest[]
}

export interface CustomerReturnListQuery extends PaginationQuery {
  tanggal_awal?: string
  tanggal_akhir?: string
  pelanggan_id?: string
}

export interface SupplierReturnListQuery extends PaginationQuery {
  tanggal_awal?: string
  tanggal_akhir?: string
  supplier_id?: string
}
