/**
 * Tipe master data — 100% mengikuti definitions pada docs/swagger.json.
 * Endpoint: /masters/items, /masters/suppliers, /masters/customers,
 * /masters/marketers, /masters/posts, /masters/cash-sources.
 */

export interface PageMeta {
  page: number
  limit: number
  total: number
  total_pages: number
}

export interface PaginatedResponse<T> {
  success: boolean
  data: T[]
  meta: PageMeta
}

export interface PaginationQuery {
  page?: number
  limit?: number
  search?: string
}

// ---------------------------------------------------------------------------
// Barang / Items
// ---------------------------------------------------------------------------

export interface Item {
  id: string
  barcode: string
  name: string
  unit: string
  qty_per_carton: number
  master_hpp: number
  hj1: number
  hj2: number
  hj3: number
  hj4: number
  tax_status: TaxStatus
  is_active: boolean
  created_at?: string
  updated_at?: string
}

export interface ItemCreateRequest {
  barcode: string
  name: string
  unit: string
  qty_per_carton?: number
  master_hpp?: number
  hj1?: number
  hj2?: number
  hj3?: number
  hj4?: number
  tax_status?: TaxStatus
  is_active?: boolean
}

export type ItemUpdateRequest = Partial<ItemCreateRequest>

export interface ItemListQuery extends PaginationQuery {
  is_active?: boolean
}

// ---------------------------------------------------------------------------
// Supplier
// ---------------------------------------------------------------------------

export type TaxCategory = 'PAJAK' | 'NON_PAJAK'

/** Klasifikasi pajak barang — nilai sama dengan {@link TaxCategory}. */
export type TaxStatus = TaxCategory

export interface Supplier {
  id: string
  name: string
  tax_category: TaxCategory
  address?: string
  is_active: boolean
  created_at?: string
  updated_at?: string
}

export interface SupplierCreateRequest {
  name: string
  tax_category: TaxCategory
  address?: string
  is_active?: boolean
}

export type SupplierUpdateRequest = Partial<SupplierCreateRequest>

export interface SupplierListQuery extends PaginationQuery {
  tax_category?: TaxCategory
  is_active?: boolean
}

// ---------------------------------------------------------------------------
// Pelanggan / Customers
// ---------------------------------------------------------------------------

export interface Customer {
  id: string
  name: string
  /** NIK 16 digit (string kosong bila belum diisi). */
  nik: string
  marketer_id: string
  marketer_name?: string
  phone?: string
  address?: string
  notes?: string
  is_active: boolean
  /** Pelanggan Biasa bawaan sistem — tidak dapat dinonaktifkan. */
  is_walk_in_default: boolean
  created_at?: string
  updated_at?: string
}

export interface CustomerCreateRequest {
  name: string
  marketer_id: string
  nik?: string
  phone?: string
  address?: string
  notes?: string
  is_active?: boolean
}

export type CustomerUpdateRequest = Partial<CustomerCreateRequest>

export interface CustomerListQuery extends PaginationQuery {
  marketer_id?: string
  is_active?: boolean
}

// ---------------------------------------------------------------------------
// Pemasar / Marketers
// ---------------------------------------------------------------------------

export interface Marketer {
  id: string
  area_name: string
  is_active: boolean
  created_at?: string
  updated_at?: string
}

export interface MarketerCreateRequest {
  area_name: string
  is_active?: boolean
}

export type MarketerUpdateRequest = Partial<MarketerCreateRequest>

export interface MarketerListQuery extends PaginationQuery {
  is_active?: boolean
}

// ---------------------------------------------------------------------------
// Master Pos
// ---------------------------------------------------------------------------

export type PostCategory = 'POS_OP' | 'POS_OP_OTHER' | 'POS_INCOME_OTHER'

export interface MasterPost {
  id: string
  name: string
  category_type: PostCategory
  is_active: boolean
  created_at?: string
  updated_at?: string
}

export interface PostCreateRequest {
  name: string
  category_type: PostCategory
  is_active?: boolean
}

/**
 * category_type bersifat tetap. Swagger menyertakannya hanya agar backend
 * dapat menolak perubahan kategori dengan jelas — jangan pernah dikirim.
 */
export interface PostUpdateRequest {
  name?: string
  is_active?: boolean
}

export interface PostListQuery extends PaginationQuery {
  category_type?: PostCategory
  is_active?: boolean
}

// ---------------------------------------------------------------------------
// Sumber Uang / Cash Sources
// ---------------------------------------------------------------------------

export interface CashSource {
  id: string
  name: string
  initial_balance: number
  current_balance: number
  is_active: boolean
  created_at?: string
  updated_at?: string
}

export interface CashSourceCreateRequest {
  name: string
  initial_balance?: number
  is_active?: boolean
}

/**
 * Saldo tidak dapat diubah lewat endpoint PATCH (ditolak 400).
 * Hanya nama dan status aktif yang boleh dikirim.
 */
export interface CashSourceUpdateRequest {
  name?: string
  is_active?: boolean
}

export interface CashSourceListQuery extends PaginationQuery {
  is_active?: boolean
}


// ---------------------------------------------------------------------------
// Import massal Excel (barang & pelanggan)
// ---------------------------------------------------------------------------

export interface ImportRowError {
  row: number
  message: string
}

export interface ImportSummary {
  total_rows: number
  success_rows: number
  failed_rows: number
  preview: boolean
  saved: boolean
  errors: ImportRowError[]
}
