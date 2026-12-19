import type { UserRole } from '@/api/types'

export type NavGroupIcon = 'master' | 'transaksi' | 'keuangan' | 'laporan' | 'admin'

export interface NavItem {
  label: string
  to: string
  /** Permission dari docs/frontend-vue-guide.md §3. */
  permission?: string
  /** Guard berbasis role (dipakai pada kelompok Administrasi). */
  roles?: UserRole[]
}

export interface NavGroup {
  title: string
  icon: NavGroupIcon
  items: NavItem[]
}

/**
 * Struktur sidebar wajib: Master Data, Transaksi, Keuangan, Laporan,
 * ditambah Administrasi (khusus owner/manajer). Urutan tidak boleh diubah.
 */
export const navigationGroups: NavGroup[] = [
  {
    title: 'Master Data',
    icon: 'master',
    items: [
      { label: 'Daftar Barang', to: '/master/barang', permission: 'master.barang.view' },
      { label: 'Supplier', to: '/master/supplier', permission: 'master.supplier.view' },
      { label: 'Pelanggan', to: '/master/pelanggan', permission: 'master.pelanggan.view' },
      { label: 'Pemasar', to: '/master/pemasar', permission: 'master.pemasar.view' },
      { label: 'Pos OP', to: '/master/pos-op', permission: 'master.pos.view' },
      {
        label: 'Pos Operasional Lain-lain',
        to: '/master/pos-operasional-lain',
        permission: 'master.pos.view',
      },
      {
        label: 'Pos Pendapatan Lain-lain',
        to: '/master/pos-pendapatan-lain',
        permission: 'master.pos.view',
      },
      { label: 'Sumber Uang', to: '/master/sumber-uang', permission: 'master.sumber_uang.view' },
    ],
  },
  {
    title: 'Transaksi',
    icon: 'transaksi',
    items: [
      {
        label: 'Barang Masuk',
        to: '/transaksi/barang-masuk',
        permission: 'transaksi.barang_masuk.view',
      },
      {
        label: 'Barang Keluar',
        to: '/transaksi/barang-keluar',
        permission: 'transaksi.barang_keluar.view',
      },
      {
        label: 'Retur dari Pelanggan',
        to: '/transaksi/retur-pelanggan',
        permission: 'transaksi.retur_pelanggan.view',
      },
      {
        label: 'Retur ke Supplier',
        to: '/transaksi/retur-supplier',
        permission: 'transaksi.retur_supplier.view',
      },
      {
        label: 'Stock Opname',
        to: '/persediaan/stock-opname',
        permission: 'persediaan.stock_opname.read',
      },
    ],
  },
  {
    title: 'Keuangan',
    icon: 'keuangan',
    items: [
      { label: 'Piutang (Kas Masuk)', to: '/keuangan/piutang', permission: 'keuangan.piutang.view' },
      { label: 'Hutang (Kas Keluar)', to: '/keuangan/hutang', permission: 'keuangan.hutang.view' },
      {
        label: 'Operasional (RPA)',
        to: '/keuangan/operasional',
        permission: 'keuangan.operasional.view',
      },
      {
        label: 'Operasional Lain-lain',
        to: '/keuangan/operasional-lain',
        permission: 'keuangan.operasional_lain.view',
      },
      {
        label: 'Pendapatan Lain-lain',
        to: '/keuangan/pendapatan-lain',
        permission: 'keuangan.pendapatan_lain.view',
      },
      {
        label: 'Mutasi Antar Sumber Uang',
        to: '/keuangan/mutasi-uang',
        permission: 'keuangan.mutasi.view',
      },
      { label: 'Arus Kas', to: '/keuangan/arus-kas', permission: 'keuangan.arus_kas.view' },
      {
        label: 'Arus Kas Pusat',
        to: '/keuangan/arus-kas-pusat',
        permission: 'keuangan.mutasi_pusat.read',
      },
      { label: 'Sub-Dana', to: '/keuangan/sub-dana', permission: 'keuangan.sub_dana.read' },
      {
        label: 'Inventaris',
        to: '/keuangan/inventaris',
        permission: 'keuangan.inventaris.read',
      },
    ],
  },
  {
    title: 'Laporan',
    icon: 'laporan',
    items: [
      {
        label: 'Laporan Barang Masuk',
        to: '/laporan/barang-masuk',
        permission: 'laporan.barang_masuk.view',
      },
      {
        label: 'Laporan Barang Keluar',
        to: '/laporan/barang-keluar',
        permission: 'laporan.barang_keluar.view',
      },
      {
        label: 'Laporan Pajak Barang Keluar',
        to: '/laporan/pajak-barang-keluar',
        permission: 'laporan.pajak_barang_keluar.read',
      },
      {
        label: 'Kartu Hutang',
        to: '/laporan/kartu-hutang',
        permission: 'laporan.kartu_hutang.view',
      },
      {
        label: 'Kartu Piutang',
        to: '/laporan/kartu-piutang',
        permission: 'laporan.kartu_piutang.view',
      },
      {
        label: 'Rekap Operasional',
        to: '/laporan/rekap-operasional',
        permission: 'laporan.rekap_pos.view',
      },
      {
        label: 'Rekap Operasional Lain-lain',
        to: '/laporan/rekap-operasional-lain',
        permission: 'laporan.rekap_pos.view',
      },
      {
        label: 'Rekap Pendapatan Lain-lain',
        to: '/laporan/rekap-pendapatan-lain',
        permission: 'laporan.rekap_pos.view',
      },
      { label: 'Stok', to: '/laporan/stok', permission: 'laporan.stok.view' },
      { label: 'Stok Nilai', to: '/laporan/stok-nilai', permission: 'laporan.stok_nilai.view' },
      {
        label: 'Produk Terlaris',
        to: '/laporan/produk-terlaris',
        permission: 'laporan.produk_terlaris.view',
      },
      {
        label: 'Mutasi Bank',
        to: '/laporan/mutasi-bank',
        permission: 'laporan.mutasi_bank.view',
      },
      { label: 'Laba Rugi', to: '/laporan/laba-rugi', permission: 'laporan.laba_rugi.view' },
    ],
  },
  {
    title: 'Administrasi',
    icon: 'admin',
    items: [
      {
        label: 'Manajemen User & Akses',
        to: '/admin/users',
        roles: ['owner'],
      },
      {
        label: 'Log Aktivitas & Error',
        to: '/admin/logs',
        roles: ['owner', 'manajer'],
      },
    ],
  },
]
