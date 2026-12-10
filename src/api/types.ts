export type UserRole = 'owner' | 'manajer' | 'admin' | 'staff'

/**
 * Profil pengguna sesuai `auth.UserProfileDTO` pada docs/swagger.json.
 * `permissions` berisi permission efektif (owner menerima seluruh katalog).
 */
export interface UserProfile {
  id: string
  username: string
  name: string
  email: string
  role: UserRole
  permissions: string[]
}

/** `auth.LoginRequest` */
export interface LoginRequest {
  username: string
  password: string
}

/** `auth.LoginData` */
export interface LoginData {
  access_token: string
  token_type: string
  expires_in: number
  user: UserProfile
}

/** `httpx.MessageData` */
export interface MessageData {
  message: string
}

/** Envelope sukses standar: { success: true, data: ... } */
export interface ApiEnvelope<T> {
  success: boolean
  data: T
}

/** Envelope error standar: { success: false, error, request_id } */
export interface ApiErrorEnvelope {
  success?: boolean
  error?: {
    code?: string
    message?: string
  }
  request_id?: string
}
