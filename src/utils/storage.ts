import type { UserProfile } from '@/api/types'

const TOKEN_KEY = 'rpafrost.access_token'
const USER_KEY = 'rpafrost.user'
const EXPIRES_AT_KEY = 'rpafrost.expires_at'

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // localStorage tidak tersedia (mode privat / kuota penuh) — abaikan.
  }
}

function remove(key: string): void {
  try {
    window.localStorage.removeItem(key)
  } catch {
    // abaikan
  }
}

function safeParse<T>(raw: string | null): T | null {
  if (!raw) return null
  try {
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

/**
 * Mengambil access token yang masih berlaku. Token kedaluwarsa langsung
 * dibersihkan agar tidak pernah dikirim ke backend.
 */
export function readAccessToken(): string | null {
  const token = read(TOKEN_KEY)
  if (!token) return null

  const expiresAt = Number(read(EXPIRES_AT_KEY) ?? 0)
  if (expiresAt > 0 && expiresAt <= Date.now()) {
    clearAuthStorage()
    return null
  }

  return token
}

export function readStoredUser(): UserProfile | null {
  return safeParse<UserProfile>(read(USER_KEY))
}

export function writeAuthStorage(
  token: string,
  user: UserProfile,
  expiresAt: number,
): void {
  write(TOKEN_KEY, token)
  write(USER_KEY, JSON.stringify(user))
  write(EXPIRES_AT_KEY, String(expiresAt))
}

export function updateStoredUser(user: UserProfile): void {
  write(USER_KEY, JSON.stringify(user))
}

export function clearAuthStorage(): void {
  remove(TOKEN_KEY)
  remove(USER_KEY)
  remove(EXPIRES_AT_KEY)
}
