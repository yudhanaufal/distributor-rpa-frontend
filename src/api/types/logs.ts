import type { PageMeta, PaginationQuery } from './master'

export type AuditModule =
  | 'AUTH'
  | 'MASTER'
  | 'BARANG_MASUK'
  | 'BARANG_KELUAR'
  | 'RETUR'
  | 'KEUANGAN'

export interface AuditRow {
  id: string
  user_id?: string
  user_name?: string
  user_role?: string
  module?: string
  action?: string
  entity_type?: string
  entity_id?: string
  entity_label?: string
  description?: string
  ip_address?: string
  request_id?: string
  created_at?: string
}

export interface AuditDetail extends AuditRow {
  old_values?: Record<string, unknown> | null
  new_values?: Record<string, unknown> | null
  user_agent?: string
}

export interface AuditListResponse {
  success: boolean
  data: AuditRow[]
  meta: PageMeta
}

export interface AuditDetailResponse {
  success: boolean
  data: AuditDetail
}

export interface AuditListQuery extends PaginationQuery {
  tanggal_awal?: string
  tanggal_akhir?: string
  user_id?: string
  module?: AuditModule | ''
  action?: string
}

export type ErrorSeverity = 'WARNING' | 'ERROR' | 'CRITICAL'

export interface ErrorRow {
  id: string
  created_at?: string
  severity?: ErrorSeverity | string
  status_code?: number
  error_code?: string
  error_message?: string
  endpoint?: string
  http_method?: string
  request_id?: string
  user_id?: string
  is_resolved?: boolean
  resolved_at?: string
  resolved_by?: string
}

export interface ErrorDetail extends ErrorRow {
  request_payload?: Record<string, unknown> | null
  stack_trace?: string
}

export interface ErrorListResponse {
  success: boolean
  data: ErrorRow[]
  meta: PageMeta
}

export interface ErrorDetailResponse {
  success: boolean
  data: ErrorDetail
}

export interface ErrorListQuery extends PaginationQuery {
  tanggal_awal?: string
  tanggal_akhir?: string
  severity?: ErrorSeverity | ''
  status_code?: number | null
  user_id?: string
  request_id?: string
  is_resolved?: boolean | null
}
