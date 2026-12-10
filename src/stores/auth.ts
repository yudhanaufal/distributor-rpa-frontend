import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import * as authApi from '@/api/endpoints/auth'
import { pinia } from '@/stores'
import { useFinanceStore } from './finance'
import { ApiError } from '@/api/errors'
import type { LoginData, LoginRequest, UserProfile, UserRole } from '@/api/types'
import {
  clearAuthStorage,
  readAccessToken,
  readStoredUser,
  updateStoredUser,
  writeAuthStorage,
} from '@/utils/storage'

/**
 * Store sesi & otorisasi.
 *
 * - `token`/`user` dipulihkan dari localStorage agar refresh halaman tidak logout.
 * - `bootstrap()` menyinkronkan permission terbaru via GET /auth/me.
 * - Owner dianggap memiliki seluruh permission (sesuai deskripsi /auth/login).
 * - Nama permission pada guide memakai aksi `.view`, sedangkan contoh Swagger
 *   memakai `.read`; keduanya diperlakukan setara agar UI tetap adaptif
 *   terhadap katalog permission backend.
 */
export const useAuthStore = defineStore('auth', () => {
  const initialToken = readAccessToken()

  const token = ref<string | null>(initialToken)
  const user = ref<UserProfile | null>(initialToken ? readStoredUser() : null)
  const bootstrapped = ref(false)
  const isLoggingIn = ref(false)

  const isAuthenticated = computed(() => token.value !== null)
  const role = computed<UserRole | null>(() => user.value?.role ?? null)
  const isOwner = computed(() => role.value === 'owner')
  const permissions = computed<string[]>(() => user.value?.permissions ?? [])
  const permissionSet = computed(() => new Set(permissions.value))

  /**
   * Kode permission pada guide ≠ katalog backend untuk dua menu.
   * Dipetakan eksplisit agar menu tetap tampil untuk role non-owner,
   * sambil mempertahankan penamaan route/navigation sesuai guide.
   * (Diverifikasi terhadap permission efektif /auth/login.)
   */
  const permissionAliases: Record<string, string[]> = {
    'keuangan.mutasi.view': ['keuangan.mutasi_sumber_uang.read'],
    'keuangan.mutasi.read': ['keuangan.mutasi_sumber_uang.read'],
    'laporan.rekap_pos.view': ['laporan.operasional.read'],
    'laporan.rekap_pos.read': ['laporan.operasional.read'],
  }

  function matchesPermission(required: string): boolean {
    if (permissionSet.value.has(required)) return true

    const aliases = permissionAliases[required]
    if (aliases?.some((alias) => permissionSet.value.has(alias))) return true

    const segments = required.split('.')
    if (segments.length < 2) return false

    const action = segments.at(-1)
    const base = segments.slice(0, -1).join('.')

    if (action === 'view') return permissionSet.value.has(`${base}.read`)
    if (action === 'read') return permissionSet.value.has(`${base}.view`)
    return false
  }

  /**
   * Cek satu permission atau beberapa permission (semantik: salah satu / ANY).
   * Tanpa argumen -> true, memudahkan pemakaian pada menu opsional.
   */
  function hasPermission(required?: string | string[] | null): boolean {
    if (!required) return true
    const list = Array.isArray(required) ? required : [required]
    if (list.length === 0) return true
    if (isOwner.value) return true
    return list.some((permission) => matchesPermission(permission))
  }

  function hasAllPermissions(required?: string[] | null): boolean {
    if (!required || required.length === 0) return true
    if (isOwner.value) return true
    return required.every((permission) => matchesPermission(permission))
  }

  function hasRole(required?: UserRole | UserRole[] | null): boolean {
    if (!required) return true
    const list = Array.isArray(required) ? required : [required]
    if (list.length === 0) return true
    return role.value !== null && list.includes(role.value)
  }

  function applySession(data: LoginData): void {
    token.value = data.access_token
    user.value = data.user
    bootstrapped.value = true
    writeAuthStorage(
      data.access_token,
      data.user,
      Date.now() + Math.max(0, data.expires_in) * 1000,
    )
  }

  function clearSession(): void {
    token.value = null
    user.value = null
    bootstrapped.value = false
    clearAuthStorage()
    // Data pembayaran sesi (mis. riwayat hutang) tidak boleh terbawa antar-user.
    useFinanceStore(pinia).$reset()
  }

  async function login(credentials: LoginRequest): Promise<LoginData> {
    isLoggingIn.value = true
    try {
      const data = await authApi.login(credentials)
      applySession(data)
      return data
    } finally {
      isLoggingIn.value = false
    }
  }

  /**
   * Sinkronisasi profil & permission dari database sekali per pemuatan aplikasi.
   * Error 401/403 menghapus sesi; error jaringan dibiarkan agar pengguna tidak
   * ter-logout hanya karena koneksi sementara terputus.
   */
  async function bootstrap(force = false): Promise<void> {
    if (!token.value) {
      bootstrapped.value = true
      return
    }
    if (bootstrapped.value && !force) return

    try {
      const profile = await authApi.getMe()
      user.value = profile
      updateStoredUser(profile)
    } catch (error) {
      if (
        error instanceof ApiError &&
        (error.status === 401 || error.status === 403)
      ) {
        clearSession()
      }
      throw error
    } finally {
      bootstrapped.value = true
    }
  }

  async function logout(): Promise<void> {
    try {
      if (token.value) await authApi.logout()
    } catch {
      // Logout lokal tetap harus berhasil walau backend tidak dapat dihubungi.
    } finally {
      clearSession()
    }
  }

  return {
    token,
    user,
    role,
    permissions,
    isAuthenticated,
    isOwner,
    isLoggingIn,
    bootstrapped,
    login,
    logout,
    bootstrap,
    clearSession,
    hasPermission,
    hasAllPermissions,
    hasRole,
  }
})
