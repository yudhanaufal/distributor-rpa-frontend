import type { UserRole } from '../types'

export interface PublicUser {
  id: string
  username: string
  name: string
  email?: string
  role: UserRole
  is_active: boolean
  last_login_at?: string
  created_at?: string
  updated_at?: string
}

export interface UserListResponse {
  success: boolean
  data: PublicUser[]
}

export interface UserDetailResponse {
  success: boolean
  data: PublicUser
}

export interface UserCreateRequest {
  username: string
  name: string
  email?: string
  password: string
  role: UserRole
  permissions?: string[]
}

export interface UserPermissionsData {
  user_id: string
  role: UserRole
  permissions: string[]
}

export interface UserPermissionsResponse {
  success: boolean
  data: UserPermissionsData
}

export interface UpdateRoleRequest {
  role: UserRole
  apply_role_template?: boolean
}

export interface UpdateStatusRequest {
  is_active: boolean
}

export interface UpdatePermissionsRequest {
  permissions: string[]
}

export interface PermissionCatalogItem {
  code: string
  name: string
  module: string
  description?: string
}

export interface PermissionCatalogResponse {
  success: boolean
  data: PermissionCatalogItem[]
}
