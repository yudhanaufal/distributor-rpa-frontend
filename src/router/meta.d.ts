import 'vue-router'
import type { UserRole } from '@/api/types'
import type { PostCategory } from '@/api/types/master'
import type { PosTransactionKind } from '@/api/types/finance'

declare module 'vue-router' {
  interface RouteMeta {
    /** Kategori tetap untuk route Master Pos (POS_OP / POS_OP_OTHER / POS_INCOME_OTHER). */
    postCategory?: PostCategory
    /** Jenis transaksi tetap untuk route pos keuangan. */
    financeKind?: PosTransactionKind
    /** Judul halaman untuk header & document.title. */
    title?: string
    /** Halaman memerlukan sesi login. Diwarisi oleh route anak. */
    requiresAuth?: boolean
    /** Halaman publik yang tidak boleh diakses saat sudah login (mis. /login). */
    publicOnly?: boolean
    /** Permission yang wajib dimiliki (alias .view/.read ditangani auth store). */
    permission?: string
    /** Role yang diizinkan mengakses halaman. */
    roles?: UserRole[]
  }
}
