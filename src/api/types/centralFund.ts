import type { PageMeta } from './master'

// ---------------------------------------------------------------------------
// Enum
// ---------------------------------------------------------------------------

export type CentralMutationType =
  | 'MASUK'
  | 'KELUAR'
  | 'PEMBERIAN'
  | 'PINJAM'
  | 'KEMBALI'
  | 'PEMBALIKAN'
  | 'KELUAR_SUB_DANA'

/** Tipe pada riwayat mutasi sub-dana (termasuk entri angsuran inventaris). */
export type SubFundMutationType =
  | CentralMutationType
  | 'ANGSURAN'
  | 'PEMBALIKAN_ANGSURAN'

export type SubFundMutationCategory =
  | 'MUTASI_PUSAT'
  | 'ANGSURAN_INVENTARIS'

export type CentralMutationStatus = 'AKTIF' | 'LUNAS' | 'DIBALIK'

export type SubFundJenis = 'PAJAK' | 'FREEZER' | 'ANGSURAN' | 'LAINNYA'

export const CENTRAL_MUTATION_TYPES: CentralMutationType[] = [
  'MASUK',
  'KELUAR',
  'PEMBERIAN',
  'PINJAM',
  'KEMBALI',
  'PEMBALIKAN',
  'KELUAR_SUB_DANA',
]


export const SUB_FUND_MUTATION_TYPES: SubFundMutationType[] = [
  ...CENTRAL_MUTATION_TYPES,
  'ANGSURAN',
  'PEMBALIKAN_ANGSURAN',
]

export const CENTRAL_MUTATION_STATUSES: CentralMutationStatus[] = [
  'AKTIF',
  'LUNAS',
  'DIBALIK',
]

export const SUB_FUND_JENIS_LIST: SubFundJenis[] = [
  'PAJAK',
  'FREEZER',
  'ANGSURAN',
  'LAINNYA',
]

// ---------------------------------------------------------------------------
// Referensi dana
// ---------------------------------------------------------------------------

/** `centralfund.FundRefData` */
export interface CentralFundRef {
  id: string
  nama: string
}

// ---------------------------------------------------------------------------
// Mutasi pusat
// ---------------------------------------------------------------------------

/** `centralfund.MutationData` */
export interface CentralMutationData {
  id: string
  transaction_number?: string
  type: CentralMutationType
  status: CentralMutationStatus
  mutation_date: string
  amount: number
  central_delta: number
  source?: string
  notes?: string
  from_fund?: CentralFundRef | null
  to_fund?: CentralFundRef | null
  causes_negative?: boolean
  reference_number?: string
  reference_mutation_id?: string
  reversal_reason?: string
  reversed_at?: string
  reversed_by?: string
  created_by?: string
  created_by_name?: string
  created_at?: string
  updated_at?: string
  // Field tambahan berikut muncul pada respons aksi (create/kembali/pembalikan)
  // dan pada sebagian detail pinjaman.
  saldo_pusat_setelah?: number
  saldo_dana_asal_setelah?: number
  saldo_dana_tujuan_setelah?: number
  sisa_pinjaman?: number
  status_pinjaman?: string
}

/** `centralfund.MutationActionData` — respons create/kembali/pembalikan. */
export type CentralMutationActionData = CentralMutationData

/** `centralfund.MutationDetailResponse` */
export interface CentralMutationDetailResponse {
  success: boolean
  data: CentralMutationData
}

/** `centralfund.MutationActionResponse` */
export interface CentralMutationActionResponse {
  success: boolean
  data: CentralMutationActionData
}

/** `centralfund.MutationListResponse` */
export interface CentralMutationListResponse {
  success: boolean
  data: CentralMutationData[]
  meta: PageMeta
}

export interface CentralMutationListQuery {
  type?: CentralMutationType
  source?: string
  status?: CentralMutationStatus
  dana_id?: string
  tanggal_awal?: string
  tanggal_akhir?: string
  page?: number
  limit?: number
}

// --- Request body mutasi pusat ---------------------------------------------

/** `centralfund.CreateMasukRequest` */
export interface CreateCentralMasukRequest {
  tanggal: string
  sumber: string
  nominal: number
  keterangan: string
}

/** `centralfund.CreateKeluarRequest` */
export interface CreateCentralKeluarRequest {
  tanggal: string
  nominal: number
  keterangan: string
  confirm_negative?: boolean
}

/** Body POST /sub-dana/{id}/keluar */
export interface CreateSubFundKeluarRequest {
  tanggal: string
  nominal: number
  keterangan: string
  confirm_negative?: boolean
}

/** `centralfund.CreatePemberianRequest` */
export interface CreateCentralPemberianRequest {
  tanggal: string
  dana_tujuan_id: string
  nominal: number
  keterangan: string
  confirm_negative?: boolean
}

/** `centralfund.CreatePinjamRequest` */
export interface CreateCentralPinjamRequest {
  tanggal: string
  dana_asal_id: string
  dana_tujuan_id: string
  nominal: number
  keterangan: string
  confirm_negative?: boolean
}

/** `centralfund.CreateKembaliRequest` */
export interface CreateCentralKembaliRequest {
  tanggal: string
  nominal: number
  keterangan: string
  confirm_negative?: boolean
}

/** `centralfund.ReverseMutationRequest` */
export interface ReverseCentralMutationRequest {
  tanggal: string
  keterangan: string
  confirm_negative?: boolean
}

// ---------------------------------------------------------------------------
// Ringkasan Bank Utama
// ---------------------------------------------------------------------------

/** `centralfund.SubFundData` */
export interface SubFundData {
  id: string
  nama: string
  jenis: SubFundJenis
  saldo: number
  saldo_minus: boolean
  is_active: boolean
  created_by?: string
  created_by_name?: string
  created_at?: string
  updated_at?: string
}

/** `centralfund.SummaryData` */
export interface CentralFundSummaryData {
  saldo_pusat: number
  saldo_pusat_minus: boolean
  total_dana: number
  sub_dana: SubFundData[]
}

/** `centralfund.SummaryResponse` */
export interface CentralFundSummaryResponse {
  success: boolean
  data: CentralFundSummaryData
}

// ---------------------------------------------------------------------------
// Master sub-dana
// ---------------------------------------------------------------------------

/** `centralfund.SubFundDetailData` */
export interface SubFundDetailData extends SubFundData {
  total_pemberian_dari_pusat: number
  total_pinjam_keluar: number
  total_pinjam_masuk: number
  pinjaman_aktif: number
}

/** `centralfund.SubFundListResponse` */
export interface SubFundListResponse {
  success: boolean
  data: SubFundData[]
  meta: PageMeta
}

/** `centralfund.SubFundResponse` */
export interface SubFundResponse {
  success: boolean
  data: SubFundData
}

/** `centralfund.SubFundDetailResponse` */
export interface SubFundDetailResponse {
  success: boolean
  data: SubFundDetailData
}

export interface SubFundListQuery {
  jenis?: SubFundJenis
  is_active?: boolean
  search?: string
  page?: number
  limit?: number
}

/** `centralfund.CreateSubFundRequest` */
export interface CreateSubFundRequest {
  nama: string
  jenis: SubFundJenis
}

/** `centralfund.UpdateSubFundRequest` */
export interface UpdateSubFundRequest {
  nama?: string
  jenis?: SubFundJenis
  is_active?: boolean
}

/** `centralfund.SubFundMutationData` */
export interface SubFundMutationData extends Omit<CentralMutationData, 'type'> {
  type: SubFundMutationType
  kategori?: SubFundMutationCategory | string
  arah?: 'MASUK' | 'KELUAR' | string
  /** Hanya untuk entri angsuran / pembalikan angsuran inventaris. */
  nama_barang?: string
  inventory_item_id?: string
  reversal_of_id?: string
}

/** `centralfund.SubFundMutationListResponse` */
export interface SubFundMutationListResponse {
  success: boolean
  data: SubFundMutationData[]
  meta: PageMeta
}

export interface SubFundMutationListQuery {
  type?: SubFundMutationType
  source?: string
  status?: CentralMutationStatus
  tanggal_awal?: string
  tanggal_akhir?: string
  page?: number
  limit?: number
}
