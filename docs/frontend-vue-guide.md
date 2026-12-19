# Frontend Architecture & UI Specification (Vue.js)

**File Spesifikasi:** `docs/specs/frontend-vue-guide.md`  
**Sistem:** Sistem Distributor CV RPA FROST  
**Referensi Utama:** swagger.json (Swagger Backend) + Dokumen Workflow 

---

## 1. Tujuan Dokumen
Dokumen ini menjadi jembatan antara spesifikasi API pada **Swagger (`openapi.json`)** dengan kebutuhan **UX, alur layar, kalkulasi klien, dan aturan visibilitas data** pada aplikasi Frontend **Vue 3**. Swagger mendefinisikan *apa* payload yang dikirim/diterima, sedangkan dokumen ini mendefinisikan *bagaimana* antarmuka harus berperilaku sesuai aturan bisnis CV RPA FROST.

---

## 2. Rekomendasi Tech Stack & Struktur Proyek

### 2.1 Tech Stack
* **Core Framework:** Vue 3 (`<script setup lang="ts">` + Composition API) + Vite
* **Language:** TypeScript (memanfaatkan *auto-generated types* dari `openapi.json` via `openapi-typescript`)
* **Routing:** Vue Router 4 (dengan Navigation Guards untuk JWT & RBAC)
* **State Management:** Pinia (untuk `authStore` & `masterCacheStore`)
* **HTTP Client:** Axios (dengan Request/Response Interceptor untuk JWT token, refresh token, dan penangkapan `X-Request-ID` untuk Error Log)
* **UI Framework & Styling:** Tailwind CSS + PrimeVue / Shadcn-Vue (komponen DataTable, Dialog, Toast, DatePicker)
* **Print Handling:** CSS `@media print` terisolasi untuk struk/nota penjualan & pembelian

### 2.2 Struktur Direktori (`src/`)
```text
src/
├── api/
│   ├── schema.d.ts           # Auto-generated dari openapi.json backend
│   ├── client.ts             # Axios instance + JWT & X-Request-ID interceptors
│   └── endpoints/            # Wrapper API per modul (auth, master, transaksi, keuangan, laporan, logs)
├── components/
│   ├── common/               # AppSidebar, AppHeader, CurrencyInput, ConfirmDialog, EmptyState
│   ├── print/                # NotaPenjualanPrint.vue, NotaPembelianPrint.vue (@media print)
│   └── reports/              # InPlaceDrilldownTable.vue, ReportFilterBar.vue
├── composables/
│   ├── usePermission.ts      # Helper cek role & custom permissions (v-can)
│   ├── useTieredDiscount.ts  # Kalkulator diskon bertingkat 1-4 (Barang Masuk)
│   └── usePrint.ts           # Trigger window.print() dengan payload khusus cetak
├── router/
│   ├── index.ts              # Definisi routes + meta permissions
│   └── guards.ts             # Validasi token JWT & redirect 403/Login
├── stores/
│   ├── auth.ts               # User profile, role, array permissions, login/logout
│   └── masterCache.ts        # Cache dropdown (Barang, Pelanggan, Supplier, Sumber Uang, Pos)
└── views/
    ├── auth/                 # LoginView.vue, UserManagementView.vue
    ├── master/               # BarangView, SupplierView, PelangganView, PemasarView, MasterPosView, SumberUangView
    ├── transaksi/            # BarangMasukForm/List, BarangKeluarForm/List, ReturPelangganView, ReturSupplierView
    ├── keuangan/             # PiutangKasMasukView, HutangKasKeluarView, PosKeuanganView, MutasiUangView, ArusKasView
    ├── laporan/              # Sub-folder laporan operasional, stok, kartu hutang/piutang, mutasi bank, laba rugi
    └── logs/                 # AuditTrailView.vue (Before/After diff), ErrorLogView.vue
```

---

## 3. Peta Navigasi, Menu Sidebar, & Kontrol Akses (RBAC UI)

Struktur menu sidebar **wajib mengikuti** pengelompokan pada Dokumen Workflow Bagian 2, ditambah modul Manajemen User & Log Management untuk role berwenang:

| Kelompok Menu | Sub-Menu | Route Path | Permission / Role Guard |
| :--- | :--- | :--- | :--- |
| **Master Data** | Daftar Barang | `/master/barang` | `master.barang.view` |
| | Supplier | `/master/supplier` | `master.supplier.view` |
| | Pelanggan | `/master/pelanggan` | `master.pelanggan.view` |
| | Pemasar | `/master/pemasar` | `master.pemasar.view` |
| | Pos OP | `/master/pos-op` | `master.pos.view` |
| | Pos Operasional Lain-lain | `/master/pos-operasional-lain` | `master.pos.view` |
| | Pos Pendapatan Lain-lain | `/master/pos-pendapatan-lain` | `master.pos.view` |
| | Sumber Uang | `/master/sumber-uang` | `master.sumber_uang.view` |
| **Transaksi** | Barang Masuk | `/transaksi/barang-masuk` | `transaksi.barang_masuk.view` |
| | Barang Keluar | `/transaksi/barang-keluar` | `transaksi.barang_keluar.view` |
| | Retur dari Pelanggan | `/transaksi/retur-pelanggan` | `transaksi.retur_pelanggan.view` |
| | Retur ke Supplier | `/transaksi/retur-supplier` | `transaksi.retur_supplier.view` |
| **Keuangan** | Piutang (Kas Masuk) | `/keuangan/piutang` | `keuangan.piutang.view` |
| | Hutang (Kas Keluar) | `/keuangan/hutang` | `keuangan.hutang.view` |
| | Operasional (RPA) | `/keuangan/operasional` | `keuangan.operasional.view` |
| | Operasional Lain-lain | `/keuangan/operasional-lain` | `keuangan.operasional_lain.view` |
| | Pendapatan Lain-lain | `/keuangan/pendapatan-lain` | `keuangan.pendapatan_lain.view` |
| | Mutasi Antar Sumber Uang | `/keuangan/mutasi-uang` | `keuangan.mutasi.view` |
| | Arus Kas | `/keuangan/arus-kas` | `keuangan.arus_kas.view` |
| | Arus Kas Pusat | `/keuangan/arus-kas-pusat` | `keuangan.mutasi_pusat.read` |
| | Sub-Dana | `/keuangan/sub-dana` | `keuangan.sub_dana.read` |
| | Inventaris | `/keuangan/inventaris` | `keuangan.inventaris.read` |
| **Laporan** | Laporan Barang Masuk | `/laporan/barang-masuk` | `laporan.barang_masuk.view` |
| | Laporan Barang Keluar | `/laporan/barang-keluar` | `laporan.barang_keluar.view` |
| | Kartu Hutang | `/laporan/kartu-hutang` | `laporan.kartu_hutang.view` |
| | Kartu Piutang | `/laporan/kartu-piutang` | `laporan.kartu_piutang.view` |
| | Rekap Operasional | `/laporan/rekap-operasional` | `laporan.rekap_pos.view` |
| | Rekap Operasional Lain-lain | `/laporan/rekap-operasional-lain` | `laporan.rekap_pos.view` |
| | Rekap Pendapatan Lain-lain | `/laporan/rekap-pendapatan-lain` | `laporan.rekap_pos.view` |
| | Stok | `/laporan/stok` | `laporan.stok.view` |
| | Stok Nilai | `/laporan/stok-nilai` | `laporan.stok_nilai.view` |
| | Produk Terlaris | `/laporan/produk-terlaris` | `laporan.produk_terlaris.view` |
| | Mutasi Bank | `/laporan/mutasi-bank` | `laporan.mutasi_bank.view` |
| | Laba Rugi | `/laporan/laba-rugi` | `laporan.laba_rugi.view` |
| **Administrasi** | Manajemen User & Akses | `/admin/users` | `role === 'owner'` |
| | Log Aktivitas & Error | `/admin/logs` | `role in ['owner', 'manajer']` |

**Aturan Directive `v-can`:**
* Tombol aksi sensitif seperti **Finish Nota**, **Ubah Harga Manual**, **Batalkan Nota Final**, dan **Batalkan Pembayaran Hutang** harus dibungkus dengan `v-can="'permission_key'"` agar tombol tersembunyi atau *disabled* bila user tidak berhak.

---

## 4. Aturan Interaksi UI & Komponen Kritis (Wajib Dipatuhi)

Bagian ini berisi perilaku antarmuka yang **tidak tertulis di Swagger**, namun wajib diimplementasikan di Vue:

### 4.1 Form Transaksi Barang Masuk (`/transaksi/barang-masuk`)
* **Riwayat Pembelian Supplier:** Saat user memilih `Supplier`, panggil endpoint riwayat pembelian supplier dan tampilkan panel referensi harga beli terakhir dari supplier tersebut.
* **Quick Add Barang Baru:** Sediakan tombol `+ Barang Baru` di dalam layar input Barang Masuk (membuka modal cepat pembuatan Master Barang tanpa meninggalkan draft nota pembelian).
* **Kalkulasi Diskon Bertingkat 1–4 (Real-Time):**
  * Input `diskon_1`, `diskon_2`, `diskon_3`, `diskon_4` (dalam persen).
  * Hitung harga bersih secara berurutan di UI untuk pratinjau langsung:
    $$\text{Harga Bersih} = \text{Harga Beli} \times \left(1 - \frac{d_1}{100}\right) \times \left(1 - \frac{d_2}{100}\right) \times \left(1 - \frac{d_3}{100}\right) \times \left(1 - \frac{d_4}{100}\right)$$
* **Aturan Cetak Nota Masuk:** Tampilkan **total nominal diskon** dalam rupiah, **jangan** mencetak rincian persentase diskon 1–4 satu per satu.
* **Mode Read-Only Setelah Simpan:** Nota masuk yang sudah disimpan tidak memiliki tombol Edit; hanya tersedia tombol **Cetak** dan **Batalkan Nota** (dengan modal input alasan).

### 4.2 Form Transaksi Barang Keluar (`/transaksi/barang-keluar`)
* **Pelanggan & Pemasar:**
  * Sediakan pilihan cepat **`Pelanggan Biasa`** di urutan paling atas dropdown pelanggan.
  * Saat pelanggan dipilih, tampilkan nama **Pemasar/Area** secara otomatis (read-only) di form, dan muat panel **Riwayat Harga Terakhir Pelanggan** untuk produk-produk yang pernah dibelinya.
* **Penggabungan Item Duplikat (Auto-Merge):**
  * Jika user memilih atau men-scan barcode `Barang A` yang sudah ada di tabel item nota aktif, **jangan menambahkan baris baru**; otomatis tambahkan `qty` pada baris `Barang A` yang sudah ada dan validasi total `qty <= stok_tersedia`.
* **Kategori Harga & Negosiasi Manual:**
  * Saat user mengganti dropdown `HJ1`–`HJ4`, perbarui harga satuan baris item yang belum diubah manual.
  * Izinkan user mengetik langsung kolom `Harga Jual` per baris (tanpa kolom diskon). Beri indikator visual kecil (badge *"Manual"*) jika harga berbeda dari master HJ.
* **Dua Tombol Simpan & Siklus Nota:**
  * **Simpan Sementara (`POST /penjualan` atau `PUT /penjualan/{id}`):** Menyimpan draft dan mereservasi stok.
  * **Finish Nota (`POST /penjualan/{id}/finish`):** Menampilkan dialog konfirmasi sebelum memfinalisasi nota, mengurangi stok fisik FIFO, dan membentuk piutang.
* **Aturan Cetak Nota Penjualan (`NotaPenjualanPrint.vue`):**
  * Gunakan data khusus dari `GET /api/v1/penjualan/{id}/print`.
  * **Tampilkan:** Nomor Invoice, Nama Pelanggan, Tanggal/Jam, Daftar Produk, Jumlah, Harga Jual Satuan, Subtotal Item, Total Nota, dan Keterangan (jika ada).
  * **Dilarang Keras Menampilkan:** Status nota (`Sementara` / `Final`), informasi `Pemasar`, dan rincian `PPN / Kategori Pajak`.

### 4.3 Transaksi Retur (`/transaksi/retur-pelanggan` & `/transaksi/retur-supplier`)
* **Banner Informasi Non-Keuangan:** Tampilkan banner informasi halus di bagian atas form: *"Transaksi retur hanya memengaruhi stok barang dan tidak mengubah saldo piutang/hutang maupun arus kas."*
* **Retur ke Supplier:** Sembunyikan tombol Cetak dan nomor nota otomatis karena fitur tersebut belum ditetapkan pada workflow.

### 4.4 Modul Keuangan (`/keuangan/*`)
* **Piutang (Kas Masuk):**
  * Saat memilih pelanggan, tampilkan badge **Saldo Kredit Pelanggan** jika nilainya $> 0$ (hasil dari pembatalan nota final sebelumnya).
  * Jika Saldo Kredit $> 0$, sediakan opsi metode pembayaran **`Gunakan Saldo Kredit`** (menyembunyikan dropdown Sumber Uang) di samping metode **`Kas / Transfer Bank`** (mewajibkan dropdown Sumber Uang).
* **Hutang (Kas Keluar):**
  * Pada daftar riwayat pembayaran hutang, sediakan tombol **Batalkan Pembayaran** untuk mengoreksi kesalahan alokasi supplier.
* **Arus Kas (`/keuangan/arus-kas`):**
  * Tampilkan 4 kartu ringkasan di atas tabel: `Saldo Sebelumnya`, `Total Uang Masuk`, `Total Uang Keluar`, dan `Saldo Akhir` (gabungan seluruh kas & bank).
  * Tabel utama menampilkan kolom: `Tanggal`, `Nomor Transaksi`, `Keterangan`, `Jenis`, `Sumber Uang`, `Uang Masuk`, `Uang Keluar`. **Jangan menambahkan kolom Saldo Berjalan per baris** di halaman Arus Kas.

### 4.5 Pola Tabel Laporan & In-Place Drill-Down (`/laporan/*`)
Gunakan komponen reusable `InPlaceDrilldownTable.vue` untuk memenuhi aturan interaksi spesifik pada laporan berikut:

1. **Laporan Barang Keluar (`/laporan/barang-keluar`):** Gunakan 3 Tab terpisah:
   * **Tab Rekap Detail:** Menampilkan nota `FINAL` dan `DIBATALKAN` (baris batal diberi badge merah `Dibatalkan` dan dikecualikan dari ringkasan omzet).
   * **Tab Rekap Sementara:** Menampilkan nota `SEMENTARA` saja. **Jangan tampilkan** filter Pemasar, kolom tanggal diperbarui, maupun tombol Edit/Finish. Klik baris hanya membuka modal preview item (read-only).
   * **Tab Rekap Barang:** Saat user mengklik `Nama Barang`, **ganti isi tabel yang sama** dengan tabel rincian transaksi produk tersebut (`Nomor Invoice`, `Tanggal`, `Jumlah`, `Harga Jual`, `Pelanggan`, `Pemasar`) dan tampilkan tombol **Kembali** di atas tabel tanpa me-reset filter tanggal/pelanggan.
2. **Laporan Stok (`/laporan/stok`):**
   * Sediakan dua kelompok filter tanggal yang jelas labelnya: **`Stok Sampai Tanggal`** (tanggal batas) dan **`Periode Mutasi (Awal – Akhir)`**.
   * Saat user mengklik produk, tampilkan **satu tabel mutasi gabungan** (`Tanggal`, `Jenis`, `Nomor Nota`, `Pemasok/Pelanggan`, `Masuk`, `Keluar`, `Saldo`) dengan dropdown filter jenis mutasi. Pastikan pergantian filter jenis mutasi tidak mengubah angka pada kolom `Saldo`, dan **jangan tampilkan** rincian batch FIFO.
3. **Laporan Stok Nilai (`/laporan/stok-nilai`):**
   * Hanya tampilkan daftar barang, sisa stok, nilai persediaan per barang, dan total nilai persediaan. **Jangan tampilkan** rincian batch FIFO.
4. **Kartu Piutang & Kartu Hutang:**
   * Gunakan satu input date-picker tanggal batas (`Sampai Tanggal`). Saat baris pelanggan/supplier diklik, buka tampilan detail mutasi **tanpa** kolom `Sumber Uang`.
5. **Laporan Mutasi Bank (`/laporan/mutasi-bank`):**
   * Wajibkan user memilih `Tanggal Awal` dan `Tanggal Akhir` terlebih dahulu sebelum tabel dimuat.
   * Berbeda dengan Arus Kas, tabel Mutasi Bank **wajib menampilkan kolom `Saldo Berjalan`** di paling kanan, serta `Saldo Sebelumnya` di atas dan `Total Debit`, `Total Kredit`, `Saldo Akhir` di bawah. **Jangan tampilkan** tombol Cetak maupun Ekspor Excel (masih ditunda).
6. **Laporan Laba Rugi (`/laporan/laba-rugi`):**
   * Setelah memilih rentang `Tanggal Awal`–`Tanggal Akhir`, tampilkan 4 Sub-Tab: **Nota**, **Rincian Produk**, **Laba Rugi per Pemasar** (klik pemasar untuk *drill-down* daftar pelanggan di bawahnya), dan **Produk Terlaris (Analisis Laba)**.

### 4.6 Log Management (`/admin/logs`)
* **Tab Audit Trail (Human Error):** Dilengkapi filter modul, aksi, user, rentang tanggal, dan pencarian nomor nota/barang. Klik baris log membuka modal **Perbandingan Data (Before vs. After)** yang merender `old_values` dan `new_values` berdampingan dengan highlight pada field yang berubah.
* **Tab Error Log (Teknis):** Menampilkan daftar error dengan badge tingkat keparahan (`WARNING` vs `CRITICAL`), `Request ID`, pesan error, stack trace (untuk admin/developer), dan tombol tandai **Resolved**.

### 4.7 Modul Arus Kas Pusat, Sub-Dana & Inventaris
Detail lengkap kontrak endpoint, permission, route, dan perilaku UI ada di `docs/arus-kas-pusat-inventaris.md`. Ringkasan aturan wajib:
* **Arus Kas Pusat (`/keuangan/arus-kas-pusat`):** tampilkan kartu Saldo Pusat, Total Dana, daftar sub-dana, dan riwayat mutasi pusat. Aksi input: Kas Masuk, Kas Keluar, dan Pemberian; fitur pinjaman tidak ditampilkan. Sumber kas masuk berupa **teks bebas** (wajib, maks 100 karakter, case dipertahankan) dan filter sumber mencocokkan teks secara case-insensitive. Pembalikan hanya untuk mutasi AKTIF non-PEMBALIKAN (permission khusus manajer).
* **Confirm Negative Balance:** untuk semua transaksi yang dapat membuat saldo Pusat/sub-dana minus, bila backend membalas `422 NEGATIVE_BALANCE_WARNING`, tampilkan konfirmasi dan kirim ulang body yang sama dengan `confirm_negative: true`.
* **Sub-Dana (`/keuangan/sub-dana`):** master sub-dana dengan saldo read-only; penonaktifan ditolak bila masih ada pinjaman AKTIF (`SUBFUND_HAS_ACTIVE_LOAN`). Sediakan aksi **Kas Keluar** (`POST /sub-dana/{id}/keluar`, permission `keuangan.sub_dana.keluar`) dengan konfirmasi saldo minus. Detail sub-dana menampilkan ringkasan saldo, total pemberian/pinjaman, dan riwayat mutasi gabungan ber-arah `MASUK`/`KELUAR` yang mencakup `KELUAR_SUB_DANA`, `ANGSURAN`, dan `PEMBALIKAN_ANGSURAN` beserta kategori (`MUTASI_PUSAT`/`ANGSURAN_INVENTARIS`) dan tautan barang inventaris.
* **Inventaris (`/keuangan/inventaris`):** barang baru otomatis di Gudang RPA berstatus ANGSURAN dengan penempatan awal tercatat. Detail menampilkan riwayat penempatan (immutable) dan riwayat angsuran dengan kolom **Nomor Angsuran** (`nomor_angsuran`). Pembayaran angsuran wajib memilih sub-dana **aktif** dan nominal ≤ sisa kurang bayar; barang LUNAS tidak dapat dibayar lagi. Pembalikan angsuran hanya oleh manajer untuk angsuran AKTIF.

---

## 5. Standar Penanganan Error Global (Axios Interceptor)

Untuk mendukung **Task 9 (Error Log Management)**, konfigurasi `src/api/client.ts` wajib melakukan hal berikut pada setiap error response API (`4xx` / `5xx`):

1. Baca header `X-Request-ID` (atau field `request_id` dari JSON response backend).
2. Jika status `401 Unauthorized`, lakukan refresh token otomatis atau arahkan ke `/login`.
3. Jika status `422 Unprocessable Entity` (misal: stok tersedia kurang akibat reservasi nota sementara), tampilkan pesan validasi spesifik dari backend pada Toast/Alert form.
4. Jika status `500 Internal Server Error`, tampilkan notifikasi error ramah pengguna beserta **Kode Referensi (`request_id`)** agar pengguna dapat melaporkannya kepada `owner` atau tim teknis.