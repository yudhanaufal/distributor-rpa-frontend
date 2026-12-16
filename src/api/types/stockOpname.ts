import type { PageMeta, PaginationQuery } from './master'

export type OpnameType = 'FULL' | 'PARSIAL'
export type OpnameStatus = 'DRAFT' | 'COUNTING' | 'COMPLETED' | 'CANCELLED'

export interface OpnameFilterRequest {
  category_id?: string | null
  location_id?: string | null
  supplier_id?: string | null
  item_ids?: string[]
}

export interface OpnameCreateRequest {
  opname_date: string
  opname_type: OpnameType
  notes?: string
  filter?: OpnameFilterRequest
}

export interface OpnameItemData {
  id: string
  item_id: string
  barcode?: string
  name: string
  unit?: string
  system_qty: number
  physical_qty: number | null
  difference_qty: number | null
  last_buy_price?: number | null
  difference_value?: number | null
  notes?: string
  counted_at?: string
  counted_by?: string
  counted_by_name?: string
}

export interface OpnameSummaryData {
  diff_positive_items: number
  diff_negative_items: number
  diff_zero_items: number
  total_qty_in: number
  total_qty_out: number
  total_difference_qty: number
  total_value_in?: number
  total_value_out?: number
  total_value_difference?: number
}

export interface OpnameData {
  id: string
  opname_number: string
  opname_date: string
  opname_type: OpnameType
  status: OpnameStatus
  filter_snapshot?: Record<string, unknown>
  total_items: number
  total_difference_items: number
  total_difference_value?: number
  notes?: string
  created_by?: string
  created_by_name?: string
  completed_at?: string | null
  cancelled_at?: string
  cancel_reason?: string
  created_at?: string
  updated_at?: string
}

export interface OpnameDetailData extends OpnameData {
  items: OpnameItemData[]
  summary: OpnameSummaryData
}

export interface OpnameListQuery extends PaginationQuery {
  status?: OpnameStatus
  opname_type?: OpnameType
  start_date?: string
  end_date?: string
}

export interface OpnameListResponse {
  success: boolean
  data: OpnameData[]
  meta: PageMeta
}

export interface OpnameDetailResponse {
  success: boolean
  data: OpnameDetailData
}

export interface OpnameCountItemRequest {
  stock_opname_item_id: string
  physical_qty: number
  notes?: string
}

export interface OpnamePatchItemsRequest {
  items?: OpnameCountItemRequest[]
  add_items?: { item_id: string }[]
}

export interface OpnameReconcileRequest {
  notes?: string
}

export interface OpnameReconcileSummary {
  total_qty_in?: number
  total_qty_out?: number
  total_value_in?: number
  total_value_out?: number
  total_value_difference?: number
}

export interface OpnameReconcileData {
  id: string
  opname_number: string
  status: OpnameStatus
  total_items?: number
  total_difference_items?: number
  total_difference_value?: number
  summary?: OpnameReconcileSummary
}

export interface OpnameReconcileResponse {
  success: boolean
  data: OpnameReconcileData
}

export interface OpnameCancelRequest {
  cancel_reason: string
}
