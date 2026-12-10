import type { Router } from 'vue-router'
import { pinia } from '@/stores'
import { useAuthStore } from '@/stores/auth'

/**
 * Guard autentikasi & RBAC.
 *
 * - Route publik (login) tidak boleh dibuka saat sudah login.
 * - Route terproteksi: wajib token -> sinkronisasi profil -> cek role -> cek permission.
 * - Pelanggaran RBAC diarahkan ke /forbidden (bukan logout).
 */
export function setupGuards(router: Router): void {
  router.beforeEach(async (to) => {
    const auth = useAuthStore(pinia)

    if (to.meta.publicOnly) {
      return auth.isAuthenticated ? { name: 'dashboard' } : true
    }

    const requiresAuth = to.matched.some((record) => record.meta.requiresAuth)
    if (!requiresAuth) return true

    if (!auth.isAuthenticated) {
      return { name: 'login', query: { redirect: to.fullPath } }
    }

    if (!auth.bootstrapped) {
      try {
        await auth.bootstrap()
      } catch {
        // Interceptor sudah menampilkan notifikasi; keputusan lanjut ada di bawah.
      }
    }

    // Token bisa saja dibersihkan oleh bootstrap (401/403).
    if (!auth.isAuthenticated || !auth.user) {
      return { name: 'login', query: { redirect: to.fullPath } }
    }

    if (to.meta.roles?.length && !auth.hasRole(to.meta.roles)) {
      return { name: 'forbidden' }
    }

    if (to.meta.permission && !auth.hasPermission(to.meta.permission)) {
      return { name: 'forbidden' }
    }

    return true
  })

  router.afterEach((to) => {
    const appName = import.meta.env.VITE_APP_NAME || 'CV RPA FROST'
    document.title = to.meta.title
      ? `${to.meta.title} · ${appName}`
      : `${appName} — Sistem Distributor`
  })
}
