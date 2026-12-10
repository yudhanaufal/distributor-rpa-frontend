/**
 * Event global yang dipancarkan Axios interceptor saat backend mengembalikan 401.
 * Listener di main.ts membersihkan sesi lalu mengarahkan pengguna ke /login.
 * Dipisahkan ke modul tersendiri untuk menghindari circular import client <-> router.
 */
export const AUTH_UNAUTHORIZED_EVENT = 'rpafrost:auth-unauthorized'

export interface AuthUnauthorizedDetail {
  requestId: string | null
  message: string
}

export function emitUnauthorized(detail: AuthUnauthorizedDetail): void {
  window.dispatchEvent(
    new CustomEvent<AuthUnauthorizedDetail>(AUTH_UNAUTHORIZED_EVENT, { detail }),
  )
}
