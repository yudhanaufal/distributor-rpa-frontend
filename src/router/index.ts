import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { setupGuards } from './guards'

const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'login',
    component: () => import('@/views/auth/LoginView.vue'),
    meta: { title: 'Masuk', publicOnly: true },
  },
  {
    path: '/',
    component: () => import('@/layouts/MainLayout.vue'),
    meta: { requiresAuth: true },
    children: [
      {
        path: '',
        name: 'dashboard',
        component: () => import('@/views/dashboard/DashboardView.vue'),
        meta: { title: 'Dashboard' },
      },

      // ------------------------------------------------------------------
      // Master Data
      // ------------------------------------------------------------------
      {
        path: 'master/barang',
        name: 'master-barang',
        component: () => import('@/views/master/BarangView.vue'),
        meta: { title: 'Daftar Barang', permission: 'master.barang.view' },
      },
      {
        path: 'master/supplier',
        name: 'master-supplier',
        component: () => import('@/views/master/SupplierView.vue'),
        meta: { title: 'Supplier', permission: 'master.supplier.view' },
      },
      {
        path: 'master/pelanggan',
        name: 'master-pelanggan',
        component: () => import('@/views/master/PelangganView.vue'),
        meta: { title: 'Pelanggan', permission: 'master.pelanggan.view' },
      },
      {
        path: 'master/pemasar',
        name: 'master-pemasar',
        component: () => import('@/views/master/PemasarView.vue'),
        meta: { title: 'Pemasar', permission: 'master.pemasar.view' },
      },
      {
        path: 'master/pos-op',
        name: 'master-pos-op',
        component: () => import('@/views/master/MasterPosView.vue'),
        meta: {
          title: 'Pos OP',
          permission: 'master.pos.view',
          postCategory: 'POS_OP',
        },
      },
      {
        path: 'master/pos-operasional-lain',
        name: 'master-pos-operasional-lain',
        component: () => import('@/views/master/MasterPosView.vue'),
        meta: {
          title: 'Pos Operasional Lain-lain',
          permission: 'master.pos.view',
          postCategory: 'POS_OP_OTHER',
        },
      },
      {
        path: 'master/pos-pendapatan-lain',
        name: 'master-pos-pendapatan-lain',
        component: () => import('@/views/master/MasterPosView.vue'),
        meta: {
          title: 'Pos Pendapatan Lain-lain',
          permission: 'master.pos.view',
          postCategory: 'POS_INCOME_OTHER',
        },
      },
      {
        path: 'master/sumber-uang',
        name: 'master-sumber-uang',
        component: () => import('@/views/master/SumberUangView.vue'),
        meta: { title: 'Sumber Uang', permission: 'master.sumber_uang.view' },
      },

      // ------------------------------------------------------------------
      // Transaksi
      // ------------------------------------------------------------------
      {
        path: 'transaksi/barang-masuk',
        name: 'transaksi-barang-masuk',
        component: () => import('@/views/transaksi/BarangMasukView.vue'),
        meta: { title: 'Barang Masuk', permission: 'transaksi.barang_masuk.view' },
      },
      {
        path: 'transaksi/barang-masuk/baru',
        name: 'transaksi-barang-masuk-baru',
        component: () => import('@/views/transaksi/BarangMasukFormView.vue'),
        meta: {
          title: 'Buat Barang Masuk',
          permission: 'transaksi.barang_masuk.create',
        },
      },
      {
        path: 'transaksi/barang-keluar',
        name: 'transaksi-barang-keluar',
        component: () => import('@/views/transaksi/BarangKeluarView.vue'),
        meta: { title: 'Barang Keluar', permission: 'transaksi.barang_keluar.view' },
      },
      {
        path: 'transaksi/barang-keluar/baru',
        name: 'transaksi-barang-keluar-baru',
        component: () => import('@/views/transaksi/BarangKeluarFormView.vue'),
        meta: {
          title: 'Buat Barang Keluar',
          permission: 'transaksi.barang_keluar.create',
        },
      },
      {
        path: 'transaksi/barang-keluar/:id/edit',
        name: 'transaksi-barang-keluar-edit',
        component: () => import('@/views/transaksi/BarangKeluarFormView.vue'),
        meta: {
          title: 'Ubah Nota Sementara',
          permission: 'transaksi.barang_keluar.update',
        },
      },
      {
        path: 'transaksi/retur-pelanggan',
        name: 'transaksi-retur-pelanggan',
        component: () => import('@/views/transaksi/ReturPelangganView.vue'),
        meta: { title: 'Retur dari Pelanggan', permission: 'transaksi.retur_pelanggan.view' },
      },
      {
        path: 'transaksi/retur-supplier',
        name: 'transaksi-retur-supplier',
        component: () => import('@/views/transaksi/ReturSupplierView.vue'),
        meta: { title: 'Retur ke Supplier', permission: 'transaksi.retur_supplier.view' },
      },
      {
        path: 'persediaan/stock-opname',
        name: 'persediaan-stock-opname',
        component: () => import('@/views/persediaan/StockOpnameView.vue'),
        meta: { title: 'Stock Opname', permission: 'persediaan.stock_opname.read' },
      },
      {
        path: 'persediaan/stock-opname/:id',
        name: 'persediaan-stock-opname-detail',
        component: () => import('@/views/persediaan/StockOpnameDetailView.vue'),
        meta: { title: 'Detail Stock Opname', permission: 'persediaan.stock_opname.read' },
      },

      // ------------------------------------------------------------------
      // Keuangan
      // ------------------------------------------------------------------
      {
        path: 'keuangan/piutang',
        name: 'keuangan-piutang',
        component: () => import('@/views/keuangan/PiutangKasMasukView.vue'),
        meta: { title: 'Piutang (Kas Masuk)', permission: 'keuangan.piutang.view' },
      },
      {
        path: 'keuangan/hutang',
        name: 'keuangan-hutang',
        component: () => import('@/views/keuangan/HutangKasKeluarView.vue'),
        meta: { title: 'Hutang (Kas Keluar)', permission: 'keuangan.hutang.view' },
      },
      {
        path: 'keuangan/operasional',
        name: 'keuangan-operasional',
        component: () => import('@/views/keuangan/PosKeuanganView.vue'),
        meta: {
          title: 'Operasional (RPA)',
          permission: 'keuangan.operasional.view',
          financeKind: 'OPERASIONAL_RPA',
        },
      },
      {
        path: 'keuangan/operasional-lain',
        name: 'keuangan-operasional-lain',
        component: () => import('@/views/keuangan/PosKeuanganView.vue'),
        meta: {
          title: 'Operasional Lain-lain',
          permission: 'keuangan.operasional_lain.view',
          financeKind: 'OPERASIONAL_LAIN',
        },
      },
      {
        path: 'keuangan/pendapatan-lain',
        name: 'keuangan-pendapatan-lain',
        component: () => import('@/views/keuangan/PosKeuanganView.vue'),
        meta: {
          title: 'Pendapatan Lain-lain',
          permission: 'keuangan.pendapatan_lain.view',
          financeKind: 'PENDAPATAN_LAIN',
        },
      },
      {
        path: 'keuangan/mutasi-uang',
        name: 'keuangan-mutasi-uang',
        component: () => import('@/views/keuangan/MutasiUangView.vue'),
        meta: { title: 'Mutasi Antar Sumber Uang', permission: 'keuangan.mutasi.view' },
      },
      {
        path: 'keuangan/arus-kas',
        name: 'keuangan-arus-kas',
        component: () => import('@/views/keuangan/ArusKasView.vue'),
        meta: { title: 'Arus Kas', permission: 'keuangan.arus_kas.view' },
      },
      {
        path: 'keuangan/arus-kas-pusat',
        name: 'keuangan-arus-kas-pusat',
        component: () => import('@/views/keuangan/MutasiPusatView.vue'),
        meta: { title: 'Arus Kas Pusat', permission: 'keuangan.mutasi_pusat.read' },
      },
      {
        path: 'keuangan/sub-dana',
        name: 'keuangan-sub-dana',
        component: () => import('@/views/keuangan/SubDanaView.vue'),
        meta: { title: 'Sub-Dana', permission: 'keuangan.sub_dana.read' },
      },
      {
        path: 'keuangan/sub-dana/:id',
        name: 'keuangan-sub-dana-detail',
        component: () => import('@/views/keuangan/SubDanaDetailView.vue'),
        meta: { title: 'Detail Sub-Dana', permission: 'keuangan.sub_dana.read' },
      },
      {
        path: 'keuangan/inventaris',
        name: 'keuangan-inventaris',
        component: () => import('@/views/keuangan/InventarisView.vue'),
        meta: { title: 'Inventaris', permission: 'keuangan.inventaris.read' },
      },
      {
        path: 'keuangan/inventaris/:id',
        name: 'keuangan-inventaris-detail',
        component: () => import('@/views/keuangan/InventarisDetailView.vue'),
        meta: { title: 'Detail Inventaris', permission: 'keuangan.inventaris.read' },
      },

      // ------------------------------------------------------------------
      // Laporan
      // ------------------------------------------------------------------
      {
        path: 'laporan/barang-masuk',
        name: 'laporan-barang-masuk',
        component: () => import('@/views/laporan/LaporanBarangMasukView.vue'),
        meta: { title: 'Laporan Barang Masuk', permission: 'laporan.barang_masuk.view' },
      },
      {
        path: 'laporan/barang-keluar',
        name: 'laporan-barang-keluar',
        component: () => import('@/views/laporan/LaporanBarangKeluarView.vue'),
        meta: { title: 'Laporan Barang Keluar', permission: 'laporan.barang_keluar.view' },
      },
      {
        path: 'laporan/pajak-barang-keluar',
        name: 'laporan-pajak-barang-keluar',
        component: () => import('@/views/laporan/LaporanPajakBarangKeluarView.vue'),
        meta: {
          title: 'Laporan Pajak Barang Keluar',
          permission: 'laporan.pajak_barang_keluar.read',
        },
      },
      {
        path: 'laporan/kartu-hutang',
        name: 'laporan-kartu-hutang',
        component: () => import('@/views/laporan/KartuHutangView.vue'),
        meta: { title: 'Kartu Hutang', permission: 'laporan.kartu_hutang.view' },
      },
      {
        path: 'laporan/kartu-piutang',
        name: 'laporan-kartu-piutang',
        component: () => import('@/views/laporan/KartuPiutangView.vue'),
        meta: { title: 'Kartu Piutang', permission: 'laporan.kartu_piutang.view' },
      },
      {
        path: 'laporan/rekap-operasional',
        name: 'laporan-rekap-operasional',
        component: () => import('@/views/laporan/RekapPosView.vue'),
        meta: {
          title: 'Rekap Operasional',
          permission: 'laporan.rekap_pos.view',
          financeKind: 'OPERASIONAL_RPA',
        },
      },
      {
        path: 'laporan/rekap-operasional-lain',
        name: 'laporan-rekap-operasional-lain',
        component: () => import('@/views/laporan/RekapPosView.vue'),
        meta: {
          title: 'Rekap Operasional Lain-lain',
          permission: 'laporan.rekap_pos.view',
          financeKind: 'OPERASIONAL_LAIN',
        },
      },
      {
        path: 'laporan/rekap-pendapatan-lain',
        name: 'laporan-rekap-pendapatan-lain',
        component: () => import('@/views/laporan/RekapPosView.vue'),
        meta: {
          title: 'Rekap Pendapatan Lain-lain',
          permission: 'laporan.rekap_pos.view',
          financeKind: 'PENDAPATAN_LAIN',
        },
      },
      {
        path: 'laporan/stok',
        name: 'laporan-stok',
        component: () => import('@/views/laporan/LaporanStokView.vue'),
        meta: { title: 'Laporan Stok', permission: 'laporan.stok.view' },
      },
      {
        path: 'laporan/stok-nilai',
        name: 'laporan-stok-nilai',
        component: () => import('@/views/laporan/LaporanStokNilaiView.vue'),
        meta: { title: 'Stok Nilai', permission: 'laporan.stok_nilai.view' },
      },
      {
        path: 'laporan/produk-terlaris',
        name: 'laporan-produk-terlaris',
        component: () => import('@/views/laporan/ProdukTerlarisView.vue'),
        meta: { title: 'Produk Terlaris', permission: 'laporan.produk_terlaris.view' },
      },
      {
        path: 'laporan/mutasi-bank',
        name: 'laporan-mutasi-bank',
        component: () => import('@/views/laporan/MutasiBankView.vue'),
        meta: { title: 'Mutasi Bank', permission: 'laporan.mutasi_bank.view' },
      },
      {
        path: 'laporan/laba-rugi',
        name: 'laporan-laba-rugi',
        component: () => import('@/views/laporan/LabaRugiView.vue'),
        meta: { title: 'Laba Rugi', permission: 'laporan.laba_rugi.view' },
      },

      // ------------------------------------------------------------------
      // Administrasi — owner/manajer
      // ------------------------------------------------------------------
      {
        path: 'admin/users',
        name: 'admin-users',
        component: () => import('@/views/admin/UserManagementView.vue'),
        meta: { title: 'Manajemen User & Akses', roles: ['owner'] },
      },
      {
        path: 'admin/logs',
        name: 'admin-logs',
        component: () => import('@/views/admin/LogManagementView.vue'),
        meta: { title: 'Log Aktivitas & Error', roles: ['owner', 'manajer'] },
      },

      {
        path: 'forbidden',
        name: 'forbidden',
        component: () => import('@/views/errors/ForbiddenView.vue'),
        meta: { title: 'Akses Ditolak' },
      },
      {
        path: ':pathMatch(.*)*',
        name: 'not-found',
        component: () => import('@/views/errors/NotFoundView.vue'),
        meta: { title: 'Halaman Tidak Ditemukan' },
      },
    ],
  },
  {
    path: '/print',
    component: () => import('@/layouts/PrintLayout.vue'),
    meta: { requiresAuth: true },
    children: [
      {
        path: 'penjualan/:id',
        name: 'print-penjualan',
        component: () => import('@/views/print/NotaPenjualanPrintView.vue'),
        meta: {
          title: 'Cetak Nota Penjualan',
          permission: 'transaksi.barang_keluar.read',
        },
      },
      {
        path: 'barang-masuk/:id',
        name: 'print-barang-masuk',
        component: () => import('@/views/print/NotaPembelianPrintView.vue'),
        meta: {
          title: 'Cetak Nota Barang Masuk',
          permission: 'transaksi.barang_masuk.read',
        },
      },
    ],
  },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})

setupGuards(router)

export default router
