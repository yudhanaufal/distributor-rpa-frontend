import { client } from '../client'
import type { UserRole } from '../types'
import type {
  PermissionCatalogResponse,
  PublicUser,
  UpdatePermissionsRequest,
  UpdateRoleRequest,
  UpdateStatusRequest,
  UserCreateRequest,
  UserDetailResponse,
  UserListResponse,
  UserPermissionsResponse,
} from '../types/users'

export async function listUsers(params: {
  role?: UserRole
  is_active?: boolean
} = {}): Promise<UserListResponse> {
  const { data } = await client.get<UserListResponse>('/users', { params })
  return data
}

export async function createUser(payload: UserCreateRequest): Promise<PublicUser> {
  const { data } = await client.post<UserDetailResponse>('/users', payload)
  return data.data
}

export async function listPermissionCatalog(
  module?: string,
): Promise<PermissionCatalogResponse> {
  const { data } = await client.get<PermissionCatalogResponse>('/permissions', {
    params: module ? { module } : undefined,
  })
  return data
}

export async function getUserPermissions(userId: string): Promise<UserPermissionsResponse> {
  const { data } = await client.get<UserPermissionsResponse>(
    `/users/${userId}/permissions`,
  )
  return data
}

export async function updateUserPermissions(
  userId: string,
  payload: UpdatePermissionsRequest,
): Promise<UserPermissionsResponse> {
  const { data } = await client.put<UserPermissionsResponse>(
    `/users/${userId}/permissions`,
    payload,
  )
  return data
}

export async function resetUserPermissions(
  userId: string,
): Promise<UserPermissionsResponse> {
  const { data } = await client.post<UserPermissionsResponse>(
    `/users/${userId}/permissions/reset`,
  )
  return data
}

export async function updateUserRole(
  userId: string,
  payload: UpdateRoleRequest,
): Promise<PublicUser> {
  const { data } = await client.patch<UserDetailResponse>(
    `/users/${userId}/role`,
    payload,
  )
  return data.data
}

export async function updateUserStatus(
  userId: string,
  payload: UpdateStatusRequest,
): Promise<PublicUser> {
  const { data } = await client.patch<UserDetailResponse>(
    `/users/${userId}/status`,
    payload,
  )
  return data.data
}
