import { client } from '../client'
import type {
  ApiEnvelope,
  LoginData,
  LoginRequest,
  MessageData,
  UserProfile,
} from '../types'

/** POST /auth/login — endpoint publik. */
export async function login(payload: LoginRequest): Promise<LoginData> {
  const { data } = await client.post<ApiEnvelope<LoginData>>('/auth/login', payload)
  return data.data
}

/** POST /auth/logout — mencatat audit trail; token tetap harus dihapus client. */
export async function logout(): Promise<MessageData> {
  const { data } = await client.post<ApiEnvelope<MessageData>>('/auth/logout')
  return data.data
}

/**
 * GET /auth/me — profil + permission terbaru dari database, dipakai untuk
 * sinkronisasi menu/fitur saat halaman dimuat ulang.
 */
export async function getMe(): Promise<UserProfile> {
  const { data } = await client.get<ApiEnvelope<UserProfile>>('/auth/me')
  return data.data
}
