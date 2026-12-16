import type { PaginatedResponse, PaginationQuery } from './master'

// ---------------------------------------------------------------------------
// Shared
// ---------------------------------------------------------------------------

export interface CashSourceRef {
  id: string
  nama: string
}

export interface PartyRef {
  id: string
  nama: string
}

// ---------------------------------------------------------------------------
// Piutang (kas masuk)
// ---------------------------------------------------------------------------

export type ReceivablePaymentMethod = 'KAS_BANK' | 'SALDO_KREDIT'

export interface ReceivableBill {
  id: string
  nomor_invoice: string
  tanggal: string
  total_tagihan: number
  total_terbayar: number
  sisa_piutang: number
  status: string
}

export interface ActiveReceivablesData {
  saldo_kredit: number
  tagihan: ReceivableBill[]
}

export interface ReceivableAllocationRequest {
  piutang_id: string
  nominal_dibayar: number
}

export interface CreateReceivablePaymentRequest {
  pelanggan_id: string
  metode: ReceivablePaymentMethod
  sumber_uang_id?: string
  tanggal: string
  keterangan?: string
  alokasi: ReceivableAllocationRequest[]
}

export interface ReceivableAllocationData {
  piutang_id: string
  nomor_invoice: string
  nominal_dibayar: number
}

export interface ReceivablePaymentData {
  id: string
  nomor_transaksi: string
  tanggal: string
  pelanggan: PartyRef
  metode: string
  sumber_uang?: CashSourceRef | null
  total_nominal: number
  keterangan?: string
  alokasi: ReceivableAllocationData[]
  dibuat_oleh?: string
  dibuat_pada?: string
}

// ---------------------------------------------------------------------------
// Hutang (kas keluar)
// ---------------------------------------------------------------------------

export interface PayableBill {
  id: string
  nomor_nota: string
  tanggal: string
  total_hutang: number
  total_terbayar: number
  sisa_hutang: number
  status: string
}

export interface PayableAllocationRequest {
  hutang_id: string
  nominal_dibayar: number
}

export type PayablePaymentMethod = ReceivablePaymentMethod

export interface CreatePayablePaymentRequest {
  supplier_id: string
  metode?: PayablePaymentMethod
  /** Wajib hanya untuk metode KAS_BANK; kosong untuk SALDO_KREDIT. */
  sumber_uang_id?: string
  tanggal: string
  total_nominal: number
  keterangan?: string
  alokasi: PayableAllocationRequest[]
}

export interface PayableAllocationData {
  hutang_id: string
  nomor_nota: string
  nominal_dibayar: number
}

export interface PayablePaymentData {
  id: string
  nomor_transaksi: string
  tanggal: string
  supplier: PartyRef
  metode?: string
  sumber_uang?: CashSourceRef | null
  total_nominal: number
  nominal_kelebihan: number
  keterangan?: string
  alokasi: PayableAllocationData[]
  status: string
  cancel_reason?: string
  cancelled_at?: string
  dibuat_oleh?: string
  dibuat_pada?: string
}

export interface CancelPayablePaymentRequest {
  reason: string
}

// ---------------------------------------------------------------------------
// Saldo lebih (deposit) & alokasi saldo
// ---------------------------------------------------------------------------

export interface CustomerCredit {
  id: string
  pelanggan_id: string
  nama_pelanggan: string
  source_type: string
  sale_note_id?: string | null
  source_payment_id?: string | null
  nominal: number
  sisa_saldo: number
  created_at?: string
}

export interface CustomerCreditListResponse {
  success: boolean
  data: CustomerCredit[]
  summary?: { total_saldo_lebih: number }
}

export interface SupplierCredit {
  id: string
  supplier_id: string
  nama_supplier: string
  source_type: string
  payable_payment_id?: string | null
  nominal: number
  sisa_saldo: number
  created_at?: string
}

export interface SupplierCreditListResponse {
  success: boolean
  data: SupplierCredit[]
  summary?: { total_saldo_lebih: number }
}

export interface CreateReceivableSaldoAllocationRequest {
  tanggal: string
  pelanggan_id: string
  keterangan?: string
  alokasi: ReceivableAllocationRequest[]
}

export interface CreatePayableSaldoAllocationRequest {
  tanggal: string
  supplier_id: string
  keterangan?: string
  alokasi: PayableAllocationRequest[]
}

// ---------------------------------------------------------------------------
// Pos transaksi (operasional RPA / operasional lain / pendapatan lain)
// ---------------------------------------------------------------------------

export type PosTransactionKind =
  | 'OPERASIONAL_RPA'
  | 'OPERASIONAL_LAIN'
  | 'PENDAPATAN_LAIN'

export interface CreatePosTransactionRequest {
  jenis: PosTransactionKind
  pos_id: string
  sumber_uang_id: string
  nominal: number
  tanggal: string
  keterangan?: string
}

export interface PosTransactionData {
  id: string
  nomor_transaksi: string
  tanggal: string
  jenis: string
  pos: { id: string; nama: string }
  sumber_uang: CashSourceRef
  nominal: number
  keterangan?: string
  dibuat_oleh?: string
  dibuat_pada?: string
}

// ---------------------------------------------------------------------------
// Mutasi antar sumber uang
// ---------------------------------------------------------------------------

export interface CreateCashTransferRequest {
  sumber_uang_asal_id: string
  sumber_uang_tujuan_id: string
  nominal: number
  tanggal: string
  keterangan?: string
}

export interface CashTransferData {
  id: string
  nomor_transaksi: string
  tanggal: string
  sumber_uang_asal: CashSourceRef
  sumber_uang_tujuan: CashSourceRef
  nominal: number
  keterangan?: string
  dibuat_oleh?: string
  dibuat_pada?: string
}

// ---------------------------------------------------------------------------
// Arus Kas
// ---------------------------------------------------------------------------

export type CashFlowType =
  | 'PENERIMAAN_PIUTANG'
  | 'PEMBAYARAN_HUTANG'
  | 'OPERASIONAL_RPA'
  | 'OPERASIONAL_LAIN'
  | 'PENDAPATAN_LAIN'
  | 'MUTASI_ANTAR_SUMBER_UANG'

export interface CashFlowRow {
  tanggal: string
  nomor_transaksi: string
  keterangan?: string
  jenis_transaksi: CashFlowType
  sumber_uang: CashSourceRef
  uang_masuk: number
  uang_keluar: number
}

export interface CashFlowSummary {
  saldo_sebelumnya: number
  total_uang_masuk: number
  total_uang_keluar: number
  saldo_akhir: number
}

export interface CashFlowListResponse extends PaginatedResponse<CashFlowRow> {
  summary?: CashFlowSummary
}

export interface CashFlowQuery extends PaginationQuery {
  tanggal_awal?: string
  tanggal_akhir?: string
  sumber_uang_id?: string
  jenis_transaksi?: CashFlowType
}
