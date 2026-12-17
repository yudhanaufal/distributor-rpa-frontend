# AGENTS.md — Frontend Sistem Distributor CV RPA FROST

## 1. Konteks Proyek
Repositori ini adalah aplikasi **Frontend Web (Single Page Application)** untuk **Sistem Distributor CV RPA FROST** (perusahaan distributor *frozen food*). Aplikasi ini berkomunikasi dengan backend REST API secara terpisah.

## 2. Sumber Kebenaran Utama (Source of Truth)
Sebelum menulis atau mengubah kode untuk fitur apa pun, **WAJIB** merujuk pada dua dokumen kontrak di dalam repositori ini:
1. **`docs/swagger.json` (Swagger Specification):** Gunakan sebagai acuan tunggal untuk URL endpoint, HTTP method, query parameters, request body, dan struktur JSON response. Jangan mengarang nama field atau endpoint di luar kontrak ini.
2. **`docs/frontend-vue-guide.md`:** Gunakan sebagai acuan struktur menu, alur UX, kalkulasi klien, aturan visibilitas data, dan perilaku komponen khusus.

## 3. Tech Stack & Konvensi Kode
* **Framework:** Vue 3 (wajib menggunakan Composition API dengan `<script setup lang="ts">` atau `<script setup>`).
* **Build Tool:** Vite.
* **Routing:** Vue Router 4 (gunakan *lazy loading* untuk view dan *navigation guards* untuk autentikasi & RBAC).
* **State Management:** Pinia (`src/stores/`).
* **HTTP Client:** Axios (`src/api/client.ts`) dengan interceptor JWT (`Authorization: Bearer <token>`) dan pembacaan header `X-Request-ID` saat terjadi error.
* **Styling:** Tailwind CSS (gunakan utility classes yang konsisten, bersih, dan responsif untuk layar desktop operasional).

### Struktur Direktori Wajib
```text
src/
├── api/            # Axios client, interceptors, dan modul pemanggil API sesuai openapi.json
├── components/     # Komponen UI reusable (tabel, modal konfirmasi, komponen cetak nota)
├── composables/    # Logika bisnis klien (diskon bertingkat, konversi karton, RBAC helper)
├── directives/     # Custom directive (v-can untuk kontrol akses tombol/elemen)
├── layouts/        # MainLayout (Sidebar 4 kelompok menu) & PrintLayout
├── router/         # Definisi route & navigation guards
├── stores/         # Pinia stores (authStore, masterCacheStore)
└── views/          # Halaman berdasarkan kelompok menu (master, transaksi, keuangan, laporan, admin)
```

## 4. Aturan Bisnis & UI Kritis (Non-Negotiable Guardrails)
AI agent **DILARANG MELANGGAR** aturan-aturan operasional CV RPA FROST berikut saat membangun antarmuka:

1. **Struktur Navigasi Sidebar:**
   * Kelompokkan menu utama ke dalam 4 bagian persis seperti workflow: **Master Data**, **Transaksi**, **Keuangan**, dan **Laporan** (ditambah bagian **Administrasi** untuk Manajemen User & Log Management khusus `owner`/`manajer`).
2. **Transaksi Barang Masuk (Pembelian):**
   * Mendukung **diskon bertingkat 1–4** yang dihitung berurutan: $\text{Harga Bersih} = \text{Harga} \times (1 - d_1) \times (1 - d_2) \times (1 - d_3) \times (1 - d_4)$.
   * Cetakan nota masuk menampilkan **total nominal diskon** rupiah, **bukan** rincian persentase diskon satu per satu.
   * Nota masuk yang sudah disimpan bersifat *read-only* (tidak dapat diedit; hanya bisa dicetak atau dibatalkan).
3. **Transaksi Barang Keluar (Penjualan) & Cetak Nota:**
   * **Auto-Merge Item:** Jika pengguna menambahkan produk yang sudah ada di tabel nota aktif, gabungkan kuantitas (`qty`) ke baris yang sudah ada—jangan membuat baris duplikat.
   * **Validasi Stok Tersedia:** Kuantitas jual tidak boleh melebihi `stok_tersedia` (`stok_fisik - stok_direservasi`).
   * **Harga Manual:** Tidak ada kolom diskon; perubahan harga satuan manual diperbolehkan per nota tanpa mengubah master `HJ1`–`HJ4`.
   * **Qty Karton/Pcs:** Input qty barang keluar mendukung satuan karton dan pcs yang saling terisi otomatis berdasarkan `qty_per_carton`; nilai yang dikirim ke backend (`qty`) **selalu dalam satuan dasar (pcs)**.
   * **Aturan Ketat Cetak Nota (`@media print`):** Format cetak Nota Sementara dan Nota Final identik. Nota penjualan menampilkan **dua kolom qty (Pcs dan Karton)** serta tanda tangan **Pengecek** di samping Diterima oleh dan Hormat kami. **DILARANG KERAS** mencetak **status nota** (`Sementara`/`Final`), **nama pemasar**, maupun **rincian PPN/kategori pajak** pada nota penjualan.
   * **Setelan Kertas Cetak Nota (Epson LX-310 / 3 ply continuous form):** Jangan memaksa ukuran kertas `A4`. Gunakan `@page { size: 210mm auto; margin: 0; }` sehingga tinggi halaman mengikuti isi nota dan kertas berhenti/terpotong tepat setelah bagian terakhir (footer nota). Jangan menambah elemen/min-height yang membuat halaman kosong atau terpotong di tengah baris; `.print-shell` memberi padding cetak, dan baris/tanda tangan (`tr`, `header`, `footer`, `section`) memakai `break-inside: avoid`.
4. **Transaksi Retur (Non-Keuangan):**
   * Retur dari Pelanggan dan Retur ke Supplier hanya memengaruhi mutasi stok. Jangan menampilkan input/dampak pembayaran atau potongan piutang/hutang.
   * Retur ke Supplier tidak memiliki nomor nota otomatis dan tidak memiliki fitur cetak.
5. **Keuangan & Arus Kas:**
   * Tabel **Arus Kas** menampilkan seluruh sumber uang dalam satu tabel urut kronologis (`ASC`) **TANPA kolom Saldo Berjalan per baris**.
   * Pada **Piutang (Kas Masuk)**, tampilkan dan dukung penggunaan **Saldo Kredit Pelanggan** (jika ada) di samping pembayaran tunai/transfer bank.
6. **Aturan Khusus Halaman Laporan:**
   * **Laporan Barang Keluar — Rekap Sementara:** Tidak menggunakan filter Pemasar, tidak menampilkan tanggal diperbarui, dan **tidak boleh** ada tombol Edit atau Finish langsung di halaman laporan.
   * **Laporan Barang Keluar — Rekap Barang:** Klik nama barang harus mengganti isi tabel yang sama (*in-place drill-down*) menjadi tabel rincian transaksi produk, dengan tombol Kembali yang mempertahankan filter aktif.
   * **Laporan Stok:** Pisahkan filter `Stok Sampai Tanggal` dan rentang `Tanggal Awal–Akhir` mutasi. Detail mutasi ditampilkan dalam **satu tabel gabungan**, dan memfilter jenis mutasi tidak boleh mengubah angka kolom `Saldo`. **Jangan tampilkan** rincian batch FIFO.
   * **Laporan Stok Nilai:** **Jangan tampilkan** rincian batch FIFO ke pengguna.
   * **Kartu Piutang & Kartu Hutang:** Menggunakan satu filter tanggal batas (`Sampai Tanggal`) dan **tidak menampilkan** kolom Sumber Uang.
   * **Laporan Mutasi Bank:** Wajib memilih rentang tanggal sebelum tampil, menampilkan kolom **Saldo Berjalan** per baris, serta **tidak menampilkan** tombol Cetak maupun Ekspor Excel (masih ditunda).
7. **Keamanan & Error Handling:**
   * Setiap error `500` dari API harus menampilkan `request_id` (dari header `X-Request-ID`) pada notifikasi error agar dapat dilacak di modul Log Management.
   * Gunakan directive `v-can` / composable `usePermission` untuk menyembunyikan tombol aksi yang tidak diizinkan oleh *role* maupun *custom user permissions*.

## 5. Daftar Periksa Sebelum Menyelesaikan Tugas (Checklist)
Setiap kali selesai membuat atau memodifikasi halaman/fitur:
* [ ] Pastikan semua endpoint dan nama properti JSON cocok 100% dengan `docs/openapi.json`.
* [ ] Pastikan format angka rupiah (`Rp`) dan kuantitas terformat rapi dan mudah dibaca.
* [ ] Pastikan state *loading*, *empty state*, dan pesan error validasi (`422` / `403` / `500`) tertangani dengan baik.
* [ ] Jalankan pengecekan tipe/build (`npm run type-check` atau `npm run build`) untuk memastikan tidak ada error kompilasi.