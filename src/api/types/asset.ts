import type { PageMeta } from './master'

// ---------------------------------------------------------------------------
// Enum & label
// ---------------------------------------------------------------------------

export type InventoryStatus = 'ANGSURAN' | 'LUNAS'

export type InstallmentStatus = 'AKTIF' | 'DIBALIK' | string

// ---------------------------------------------------------------------------
// Referensi
// ---------------------------------------------------------------------------

/** `asset.FundRefData` */
export interface InventoryFundRef {
  id: string
  nama: string
}

/** `asset.FundAfterData` */
export interface InventoryFundAfterData {
  id: string
  nama: string
  saldo_setelah: number
  saldo_minus: boolean
}

// ---------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------

/** `asset.PlacementData` */
export interface PlacementData {
  id: string
  lokasi: string
  tanggal: string
  keterangan?: string
  created_by?: string
  created_by_name?: string
  created_at?: string
}

/** `asset.InstallmentData` */
export interface InstallmentData {
  id: string
  inventory_item_id: string
  nomor_angsuran?: string
  tanggal: string
  nominal_bayar: number
  sisa_setelah_bayar: number
  status: InstallmentStatus
  keterangan?: string
  sumber_dana?: InventoryFundRef | null
  causes_negative?: boolean
  reversal_of_id?: string
  reversal_reason?: string
  reversed_at?: string
  reversed_by?: string
  created_by?: string
  created_by_name?: string
  created_at?: string
  updated_at?: string
}

/** `asset.ItemData` */
export interface InventoryItemData {
  id: string
  nama_barang: string
  nominal_barang: number
  diterima_dari: string
  lokasi: string
  status: InventoryStatus
  total_dibayar: number
  sisa_kurang_bayar: number
  created_by?: string
  created_by_name?: string
  created_at?: string
  updated_at?: string
}

/** `asset.ItemDetailData` */
export interface InventoryItemDetailData extends InventoryItemData {
  riwayat_penempatan: PlacementData[]
  riwayat_angsuran: InstallmentData[]
}

/** `asset.CreateItemData` */
export interface CreateInventoryItemData extends InventoryItemData {
  penempatan_awal?: PlacementData
}

// ---------------------------------------------------------------------------
// Request body
// ---------------------------------------------------------------------------

/** `asset.CreateItemRequest` */
export interface CreateInventoryItemRequest {
  nama_barang: string
  nominal_barang: number
  diterima_dari: string
}

/** `asset.AddPlacementRequest` */
export interface AddPlacementRequest {
  lokasi: string
  tanggal: string
  keterangan?: string
}

/** `asset.PayInstallmentRequest` */
export interface PayInstallmentRequest {
  tanggal: string
  nominal_bayar: number
  sumber_dana_id: string
  keterangan?: string
  confirm_negative?: boolean
}

/** `asset.ReverseInstallmentRequest` */
export interface ReverseInstallmentRequest {
  tanggal: string
  keterangan: string
}

// ---------------------------------------------------------------------------
// Response
// ---------------------------------------------------------------------------

/** `asset.ItemListResponse` */
export interface InventoryItemListResponse {
  success: boolean
  data: InventoryItemData[]
  meta: PageMeta
}

/** `asset.ItemDetailResponse` */
export interface InventoryItemDetailResponse {
  success: boolean
  data: InventoryItemDetailData
}

/** `asset.CreateItemResponse` */
export interface CreateInventoryItemResponse {
  success: boolean
  data: CreateInventoryItemData
}

/** `asset.PlacementActionData` */
export interface PlacementActionData {
  barang: InventoryItemData
  penempatan: PlacementData
}

/** `asset.PlacementResponse` */
export interface PlacementResponse {
  success: boolean
  data: PlacementActionData
}

/** `asset.InstallmentActionData` */
export interface InstallmentActionData {
  barang: InventoryItemData
  angsuran: InstallmentData
  sumber_dana: InventoryFundAfterData
  causes_negative: boolean
}

/** `asset.InstallmentActionResponse` */
export interface InstallmentActionResponse {
  success: boolean
  data: InstallmentActionData
}

// ---------------------------------------------------------------------------
// Query
// ---------------------------------------------------------------------------

export interface InventoryListQuery {
  status?: InventoryStatus
  lokasi?: string
  search?: string
  page?: number
  limit?: number
}
