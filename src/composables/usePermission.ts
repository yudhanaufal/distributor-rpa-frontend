import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import type { UserRole } from '@/api/types'

/**
 * Helper RBAC untuk dipakai di template / logika komponen.
 *
 * Contoh:
 *   const { can, hasRole } = usePermission()
 *   <button v-if="can('transaksi.barang_keluar.finish')">Finish Nota</button>
 */
export function usePermission() {
  const auth = useAuthStore()
  const { user, role, permissions, isAuthenticated } = storeToRefs(auth)

  const isOwner = computed(() => role.value === 'owner')

  return {
    user,
    role,
    permissions,
    isAuthenticated,
    isOwner,
    /** Satu permission, atau array dengan semantik ANY. */
    can: (permission?: string | string[] | null) => auth.hasPermission(permission),
    /** Array permission dengan semantik ALL. */
    canAll: (required: string[]) => auth.hasAllPermissions(required),
    hasRole: (roles?: UserRole | UserRole[] | null) => auth.hasRole(roles),
  }
}
