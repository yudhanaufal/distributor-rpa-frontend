# Dokumentasi Fitur — Arus Kas Pusat, Sub-Dana & Inventaris

Dokumen ini merangkum implementasi frontend untuk tiga modul baru pada kelompok menu **Keuangan**:
1. **Arus Kas Pusat** (Bank Utama / Mutasi Pusat)
2. **Master Sub-Dana**
3. **Inventaris**

Sumber kontrak API: `docs/swagger.json` (base URL `/api/v1`, header `Authorization: Bearer <token>`).
Format tanggal: `YYYY-MM-DD`. Nominal: angka desimal `> 0` (kecuali field saldo/total hasil hitung).
Pagination default `page=1`, `limit=20`, maksimal `limit=100`.

---

## 1. Hak Akses (RBAC)

| Permission | Endpoint | Role default |
|---|---|---|
| `keuangan.bank_utama.read` | `GET /mutasi-pusat/ringkasan` | manajer, admin |
| `keuangan.mutasi_pusat.read` | `GET /mutasi-pusat`, `GET /mutasi-pusat/{id}` | manajer, admin |
| `keuangan.mutasi_pusat.create` | `POST /mutasi-pusat/masuk`, `/keluar`, `/pemberian` | manajer, admin |
| `keuangan.mutasi_pusat.pinjam` | `POST /mutasi-pusat/pinjaman`, `POST /mutasi-pusat/pinjaman/{id}/kembali` | manajer, admin |
| `keuangan.mutasi_pusat.pembalikan` | `POST /mutasi-pusat/{id}/pembalikan` | manajer |
| `keuangan.sub_dana.read` | `GET /sub-dana`, `GET /sub-dana/{id}`, `GET /sub-dana/{id}/mutasi` | manajer, admin |
| `keuangan.sub_dana.write` | `POST /sub-dana`, `PATCH /sub-dana/{id}` | manajer, admin |
| `keuangan.sub_dana.keluar` | `POST /sub-dana/{id}/keluar` | manajer, admin |
| `keuangan.inventaris.read` | `GET /inventaris`, `GET /inventaris/{id}` | manajer, admin |
| `keuangan.inventaris.create` | `POST /inventaris` | manajer, admin |
| `keuangan.inventaris.penempatan` | `POST /inventaris/{id}/penempatan` | manajer, admin |
| `keuangan.inventaris.angsuran` | `POST /inventaris/{id}/angsuran` | manajer, admin |
| `keuangan.inventaris.pembalikan` | `POST /inventaris/angsuran/{id}/pembalikan` | manajer |

`owner` selalu diizinkan. Tombol aksi sensitif disembunyikan/dinonaktifkan menggunakan `v-can` dan `usePermission`.

---

## 2. Menu & Route Frontend

Ditambahkan pada kelompok sidebar **Keuangan**:

| Sub-Menu | Route | Permission menu |
|---|---|---|
| Arus Kas Pusat | `/keuangan/arus-kas-pusat` | `keuangan.mutasi_pusat.read` |
| Sub-Dana | `/keuangan/sub-dana` | `keuangan.sub_dana.read` |
| Detail Sub-Dana | `/keuangan/sub-dana/:id` | `keuangan.sub_dana.read` |
| Inventaris | `/keuangan/inventaris` | `keuangan.inventaris.read` |
| Detail Inventaris | `/keuangan/inventaris/:id` | `keuangan.inventaris.read` |

---

## 3. Bank Utama / Mutasi Pusat

### 3.1 Daftar Endpoint

| Method | Path | Input | Respons utama |
|---|---|---|---|
| GET | `/mutasi-pusat/ringkasan` | — | `CentralFundSummaryData` |
| GET | `/mutasi-pusat` | Query opsional: `type`, `source`, `status`, `dana_id`, `tanggal_awal`, `tanggal_akhir`, `page`, `limit` | `data: MutationData[]` + `meta` |
| GET | `/mutasi-pusat/{id}` | Path `id` (UUID) | `MutationData` |
| POST | `/mutasi-pusat/masuk` | Body wajib: `tanggal`, `sumber`, `nominal`, `keterangan` | `MutationActionData` |
| POST | `/mutasi-pusat/keluar` | Body wajib: `tanggal`, `nominal`, `keterangan`; opsional `confirm_negative` | `MutationActionData` |
| POST | `/mutasi-pusat/pemberian` | Body wajib: `tanggal`, `dana_tujuan_id`, `nominal`, `keterangan`; opsional `confirm_negative` | `MutationActionData` |
| POST | `/mutasi-pusat/pinjaman` | Body wajib: `tanggal`, `dana_asal_id`, `dana_tujuan_id`, `nominal`, `keterangan`; opsional `confirm_negative` | `MutationActionData` |
| POST | `/mutasi-pusat/pinjaman/{id}/kembali` | Path `id` (UUID mutasi PINJAM); body wajib: `tanggal`, `nominal`, `keterangan`; opsional `confirm_negative` | `MutationActionData` |
| POST | `/mutasi-pusat/{id}/pembalikan` | Path `id` (UUID mutasi asal); body wajib: `tanggal`, `keterangan`, opsional `confirm_negative` | `MutationActionData` |

Enum:
- `type`: `MASUK | KELUAR | PEMBERIAN | PINJAM | KEMBALI | PEMBALIKAN | KELUAR_SUB_DANA`
- `KELUAR_SUB_DANA` dapat muncul di list/detail dan diterima filter `type`; pembalikan juga dapat membalik mutasi `KELUAR_SUB_DANA` (respons tetap `PEMBALIKAN`).
- `ANGSURAN` dan `PEMBALIKAN_ANGSURAN` **tidak valid** pada filter `GET /mutasi-pusat` (400); keduanya hanya ada di riwayat mutasi sub-dana.
- `source` / `sumber`: **teks bebas** (bukan enum). Pada `POST /mutasi-pusat/masuk`, `sumber` wajib diisi setelah di-trim, maksimal 100 karakter, disimpan apa adanya tanpa mengubah huruf besar/kecil. Filter `source` pada `GET /mutasi-pusat` dan `GET /sub-dana/{id}/mutasi` menerima teks bebas dan mencocokkan secara **case-insensitive** (data lama `PRODUKSI`/`DISTRIBUTOR`/`LAIN_LAIN` tetap valid sebagai teks biasa).
- `status`: `AKTIF | LUNAS | DIBALIK`

Field penting `MutationData` / `MutationActionData`:
`id`, `transaction_number`, `type`, `status`, `mutation_date`, `amount`, `central_delta`, `source`, `notes`, `from_fund {id, nama}`, `to_fund {id, nama}`, `causes_negative`, `reference_number`, `reference_mutation_id`, `reversal_reason`, `reversed_at`, `reversed_by`, `created_by_name`, `created_at`, `updated_at`, serta field aksi opsional `saldo_pusat_setelah`, `saldo_dana_asal_setelah`, `saldo_dana_tujuan_setelah`, `sisa_pinjaman`, `status_pinjaman`.

### 3.2 Ringkasan (`GET /mutasi-pusat/ringkasan`)

Field `SummaryData`:
- `saldo_pusat`, `saldo_pusat_minus`
- `total_dana` (= Saldo Pusat + seluruh saldo sub-dana, termasuk nilai minus)
- `sub_dana: SubFundData[]` (masing-masing `saldo`, `saldo_minus`, `is_active`, `jenis`)

### 3.3 Perilaku UI

Halaman `/keuangan/arus-kas-pusat` (`src/views/keuangan/MutasiPusatView.vue`):
- **Kartu ringkasan**: Saldo Pusat (penanda merah bila `saldo_pusat_minus`), Total Dana, jumlah Sub-Dana (aktif/nonaktif).
- **Daftar saldo sub-dana** di bawah ringkasan; klik kartu menuju detail sub-dana (bila punya `keuangan.sub_dana.read`).
- **Tombol input**: Kas Masuk, Kas Keluar, dan Pemberian (`keuangan.mutasi_pusat.create`). Fitur pinjaman antar sub-dana tidak ditampilkan di halaman Arus Kas Pusat.
- **Filter tabel**: tipe, sumber (**input teks bebas**, case-insensitive, dengan debounce), status, sub-dana (`dana_id`), rentang tanggal, pagination. Mendukung query URL `dana_id`, `type`, `source`, `status`, `tanggal_awal`, `tanggal_akhir`.
- **Aksi baris**:
  - Detail mutasi (`GET /mutasi-pusat/{id}`) untuk semua baris.
  - Pembalikan untuk baris `status=AKTIF` selain `PEMBALIKAN` (permission `keuangan.mutasi_pusat.pembalikan`).
- **Filter tipe** tidak menampilkan opsi `PINJAM` dan `KEMBALI`.
- **Sumber kas masuk** pada form Kas Masuk berupa **input teks bebas** (wajib, setelah trim tidak boleh kosong, maksimal 100 karakter); bukan dropdown pilihan tetap. Nilai ditampilkan apa adanya pada tabel dan detail mutasi.
- **Keterangan wajib** pada semua form mutasi pusat (maks 1000 karakter).
- Validasi lokal: `tanggal` format `YYYY-MM-DD`, `nominal > 0`.

### 3.4 Penanganan `NEGATIVE_BALANCE_WARNING` (Confirm Negative)

Bila transaksi membuat saldo Pusat/sub-dana terkait `< 0` dan `confirm_negative` tidak dikirim/`false`, server membalas `422` dengan kode `NEGATIVE_BALANCE_WARNING`.

Implementasi frontend (`src/components/keuangan/NegativeBalanceNotice.vue` + form terkait):
1. Form menangkap `ApiError` dengan `code === 'NEGATIVE_BALANCE_WARNING'`.
2. Form menampilkan peringatan **"Saldo akan menjadi minus"** beserta pesan dari server dan tombol **"Tetap Simpan (Saldo Minus)"**.
3. Saat pengguna mengonfirmasi, body yang sama dikirim ulang dengan `confirm_negative: true`.
4. Setelah sukses, transaksi tersimpan dengan `causes_negative: true`.

Berlaku untuk: kas keluar, pemberian, pembalikan mutasi pusat, dan pembayaran angsuran inventaris.

---

## 4. Master Sub-Dana

### 4.1 Daftar Endpoint

| Method | Path | Input | Respons utama |
|---|---|---|---|
| GET | `/sub-dana` | Query opsional: `jenis`, `is_active`, `search`, `page`, `limit` | `data: SubFundData[]` + `meta` |
| GET | `/sub-dana/{id}` | Path `id` | `SubFundDetailData` |
| GET | `/sub-dana/{id}/mutasi` | Path `id`; query opsional: `type`, `tanggal_awal`, `tanggal_akhir`, `page`, `limit` | `data: SubFundMutationData[]` + `meta` |
| POST | `/sub-dana` | Body wajib: `nama` (unik case-insensitive, maks 100), `jenis` | `SubFundData` (saldo awal 0) |
| PATCH | `/sub-dana/{id}` | Body opsional (minimal satu): `nama`, `jenis`, `is_active` | `SubFundData` |
| POST | `/sub-dana/{id}/keluar` | Path `id` (UUID sub-dana); body wajib: `tanggal`, `nominal`, `keterangan`; opsional `confirm_negative` | `MutationActionData` (`type=KELUAR_SUB_DANA`) |

Enum `jenis`: `PAJAK | FREEZER | ANGSURAN | LAINNYA`.

### 4.1.1 Kas Keluar Sub-Dana (`POST /sub-dana/{id}/keluar`)

Permission `keuangan.sub_dana.keluar` (default manajer, admin; owner selalu boleh).
- Mencatat pengeluaran langsung dari sub-dana; saldo sub-dana berkurang, `central_delta=0`.
- Request: `{ "tanggal": "2026-12-15", "nominal": 150000, "keterangan": "...", "confirm_negative": false }`.
- Respons 201 sama dengan mutasi pusat lainnya: `type=KELUAR_SUB_DANA`, `from_fund` = sub-dana asal, `to_fund=null`, `status=AKTIF`, `saldo_dana_asal_setelah`, dst.
- Error penting: `404` sub-dana tidak ada, `422 SUBFUND_INACTIVE` bila sub-dana nonaktif, `422 NEGATIVE_BALANCE_WARNING` bila saldo menjadi minus dan `confirm_negative=false` (frontend konfirmasi lalu kirim ulang `confirm_negative: true`).
- Dapat dikoreksi melalui `POST /mutasi-pusat/{id}/pembalikan`.

### 4.1.2 Riwayat Mutasi Sub-Dana (`GET /sub-dana/{id}/mutasi`)

Sekarang gabungan riwayat mutasi pusat/sub-dana dan pembayaran angsuran inventaris.
- Filter `type`: `MASUK | KELUAR | PEMBERIAN | PINJAM | KEMBALI | PEMBALIKAN | KELUAR_SUB_DANA | ANGSURAN | PEMBALIKAN_ANGSURAN`.
- Query `source`, `status`, `tanggal_awal`, `tanggal_akhir`, `page`, `limit` tersedia.
- Field baru pada setiap item: `kategori` (`MUTASI_PUSAT` | `ANGSURAN_INVENTARIS`), `arah` (`MASUK` | `KELUAR`), serta untuk entri angsuran: `nama_barang`, `inventory_item_id`, `reversal_of_id`.
- Entri angsuran: `type=ANGSURAN`, `arah=KELUAR`, `transaction_number=ANG-...`, `from_fund` = sub-dana sumber, `status=AKTIF`/`DIBALIK`, `central_delta=0`.
- Entri pembalikan angsuran: `type=PEMBALIKAN_ANGSURAN`, `arah=MASUK`, `to_fund` = sub-dana, `reversal_of_id`/`reference_mutation_id` = id angsuran asli, `reference_number` = nomor angsuran asli, `status=AKTIF`.
- Entri kas keluar sub-dana: `kategori=MUTASI_PUSAT`, `type=KELUAR_SUB_DANA`, `arah=KELUAR`.

Field `SubFundDetailData` menambahkan:
`total_pemberian_dari_pusat`, `total_pinjam_keluar`, `total_pinjam_masuk`, `pinjaman_aktif`.

### 4.2 Perilaku UI

- `/keuangan/sub-dana` (`SubDanaView.vue`):
  - Filter pencarian nama, jenis, status aktif; pagination.
  - Tambah sub-dana (`keuangan.sub_dana.write`) lewat `SubFundFormModal.vue` — saldo awal otomatis 0.
  - Ubah nama/jenis/status aktif (`is_active`) lewat modal yang sama. Saldo tidak dapat diubah dari master.
  - Aksi **Kas Keluar** (`keuangan.sub_dana.keluar`) pada tiap baris membuka `SubFundKeluarModal.vue` untuk `POST /sub-dana/{id}/keluar`, dengan konfirmasi `NEGATIVE_BALANCE_WARNING`. Tombol dinonaktifkan untuk sub-dana nonaktif.
  - Badge jenis dan penanda **Saldo minus** bila `saldo_minus` / `saldo < 0`.
- `/keuangan/sub-dana/:id` (`SubDanaDetailView.vue`):
  - Ringkasan: Saldo Saat Ini, Total Pemberian dari Pusat, Total Pinjam Masuk, Total Pinjam Keluar, Pinjaman Aktif.
  - Tombol header **Kas Keluar** (`keuangan.sub_dana.keluar`) membuka `SubFundKeluarModal.vue`.
  - Riwayat mutasi sub-dana dengan filter 9 tipe (termasuk `ANGSURAN`, `PEMBALIKAN_ANGSURAN`, `KELUAR_SUB_DANA`) & rentang tanggal. Tabel menampilkan tipe + kategori (`Mutasi Pusat` / `Angsuran Inventaris`), kolom arah `MASUK`/`KELUAR`, dana lawan atau nama barang (tertaut ke detail inventaris bila punya permission), nominal, status.
  - Tombol **Lihat di Arus Kas Pusat** membuka `/keuangan/arus-kas-pusat?dana_id=<id>`.
  - Error `422 SUBFUND_HAS_ACTIVE_LOAN` saat menonaktifkan sub-dana yang masih terlibat pinjaman aktif ditampilkan sebagai pesan form.

---

## 5. Inventaris

### 5.1 Daftar Endpoint

| Method | Path | Input | Respons utama |
|---|---|---|---|
| GET | `/inventaris` | Query opsional: `status` (`ANGSURAN|LUNAS`), `lokasi`, `search`, `page`, `limit` | `data: ItemData[]` + `meta` |
| GET | `/inventaris/{id}` | Path `id` | `ItemDetailData` (termasuk `riwayat_penempatan`, `riwayat_angsuran`) |
| POST | `/inventaris` | Body wajib: `nama_barang` (maks 150), `nominal_barang`, `diterima_dari` (maks 150) | `CreateItemData` |
| POST | `/inventaris/{id}/penempatan` | Path `id`; body wajib: `lokasi` (maks 150), `tanggal`; opsional `keterangan` (maks 1000) | `PlacementActionData` |
| POST | `/inventaris/{id}/angsuran` | Path `id`; body wajib: `tanggal`, `nominal_bayar`, `sumber_dana_id` (UUID sub-dana aktif); opsional `keterangan`, `confirm_negative` | `InstallmentActionData` |
| POST | `/inventaris/angsuran/{id}/pembalikan` | Path `id` (UUID angsuran yang dibalik); body wajib: `tanggal`, `keterangan` | `InstallmentActionData` |

Field baru `nomor_angsuran` (contoh `ANG-20261219-0001`) kini tersedia pada:
- `data.angsuran.nomor_angsuran` di respons `POST /inventaris/{id}/angsuran` dan `POST /inventaris/angsuran/{id}/pembalikan` (request body tidak berubah; pada pembalikan `data.angsuran.reversal_of_id` = id angsuran asli).
- Setiap item `riwayat_angsuran` pada `GET /inventaris/{id}`.
- List `GET /inventaris` tidak berubah.

Aturan backend yang tercermin di UI:
- `POST /inventaris`: lokasi otomatis **Gudang RPA**, status `ANGSURAN`, `total_dibayar=0`, `sisa_kurang_bayar=nominal_barang`, penempatan awal tercatat otomatis.
- `nominal_bayar` tidak boleh melebihi `sisa_kurang_bayar` (`422 INSTALLMENT_EXCEEDS_REMAINING`); barang `LUNAS` ditolak (`422 INVENTORY_ALREADY_PAID_OFF`).
- `sumber_dana_id` wajib sub-dana aktif (`422 SUBFUND_INACTIVE`); saldo sub-dana boleh minus dengan `confirm_negative=true`.
- Pembalikan angsuran hanya untuk baris angsuran `AKTIF` bukan baris pembalik; angsuran yang sudah dibalik ditolak `422 INSTALLMENT_ALREADY_REVERSED`.
- Penempatan berlaku untuk barang `ANGSURAN` maupun `LUNAS` dan bersifat immutable.

### 5.2 Perilaku UI

- `/keuangan/inventaris` (`InventarisView.vue`):
  - Filter pencarian nama, lokasi, status; pagination.
  - Kolom: Nama Barang, Diterima Dari, Lokasi, Nominal, Total Dibayar, Sisa Kurang Bayar, Status, Aksi.
  - Tambah barang (`keuangan.inventaris.create`) lewat `InventarisCreateModal.vue`.
- `/keuangan/inventaris/:id` (`InventarisDetailView.vue`):
  - Kartu info: Nominal Barang, Total Dibayar, Sisa Kurang Bayar, Lokasi Saat Ini + badge status.
  - **Catat Penempatan** (`keuangan.inventaris.penempatan`) — `PenempatanModal.vue`.
  - **Bayar Angsuran** (`keuangan.inventaris.angsuran`) — `AngsuranModal.vue`; dropdown sumber dana hanya memuat sub-dana aktif (`GET /sub-dana?is_active=true`); tombol dinonaktifkan bila barang `LUNAS`; menangani `NEGATIVE_BALANCE_WARNING`.
  - Tabel **Riwayat Penempatan** (immutable) dan **Riwayat Angsuran** dengan kolom **Nomor Angsuran** (`nomor_angsuran`).
  - Tombol **Balik Angsuran** (`keuangan.inventaris.pembalikan`) hanya pada baris `status=AKTIF` yang bukan baris pembalik — `PembalikanAngsuranModal.vue`; alasan wajib diisi.

---

## 6. Daftar Error Penting

| HTTP | Kode | Konteks |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Validasi body gagal, mis. `sumber` kosong/hanya spasi atau > 100 karakter |
| 404 | — | Sub-dana / mutasi / barang / angsuran tidak ditemukan |
| 409 | `SUBFUND_NAME_EXISTS` | Nama sub-dana duplikat |
| 422 | `NEGATIVE_BALANCE_WARNING` | Saldo terkait akan minus; kirim ulang dengan `confirm_negative: true` |
| 422 | `SUBFUND_INACTIVE` | Sub-dana tujuan/sumber tidak aktif |
| 422 | `SAME_SUBFUND_NOT_ALLOWED` | Dana asal dan tujuan pinjaman sama |
| 422 | `LOAN_NOT_ACTIVE` | Pinjaman tidak berstatus AKTIF |
| 422 | `REPAYMENT_EXCEEDS_LOAN` | Nominal kembali melebihi sisa pinjaman |
| 422 | `MUTATION_NOT_REVERSIBLE` | Mutasi tidak dapat dibalik |
| 422 | `MUTATION_ALREADY_REVERSED` | Mutasi sudah dibalik |
| 422 | `LOAN_HAS_REPAYMENTS` | Pinjaman memiliki pengembalian aktif |
| 422 | `SUBFUND_HAS_ACTIVE_LOAN` | Nonaktifkan sub-dana dengan pinjaman aktif |
| 422 | `INSTALLMENT_EXCEEDS_REMAINING` | Nominal bayar melebihi sisa kurang bayar |
| 422 | `INVENTORY_ALREADY_PAID_OFF` | Barang sudah LUNAS |
| 422 | `INSTALLMENT_ALREADY_REVERSED` | Angsuran sudah dibalik / baris pembalik |
| 500 | — | Toast error menyertakan Kode Referensi (`request_id` dari `X-Request-ID`) |

Semua error `403` / `422` / `5xx` ditangani interceptor Axios (`src/api/client.ts`); form juga menampilkan pesan error inline.

---

## 7. Struktur File yang Ditambahkan

```text
src/
├── api/
│   ├── endpoints/
│   │   ├── centralFund.ts      # Mutasi pusat, ringkasan, sub-dana
│   │   └── inventaris.ts       # Inventaris, penempatan, angsuran, pembalikan
│   └── types/
│       ├── centralFund.ts
│       └── asset.ts
├── components/keuangan/
│   ├── NegativeBalanceNotice.vue
│   ├── SubFundKeluarModal.vue
│   ├── MutasiPusatFormModal.vue
│   ├── PembalikanMutasiModal.vue
│   ├── MutasiPusatDetailModal.vue
│   ├── SubFundFormModal.vue
│   ├── InventarisCreateModal.vue
│   ├── PenempatanModal.vue
│   ├── AngsuranModal.vue
│   └── PembalikanAngsuranModal.vue
├── utils/
│   ├── centralFund.ts          # Label/enum & helper tampilan mutasi/sub-dana
│   └── inventaris.ts           # Label status inventaris/angsuran
└── views/keuangan/
    ├── MutasiPusatView.vue     # Arus Kas Pusat
    ├── SubDanaView.vue
    ├── SubDanaDetailView.vue
    ├── InventarisView.vue
    └── InventarisDetailView.vue
```

---

## 8. Verifikasi

- Path, method, query parameter, body request, dan nama field respons disesuaikan dengan `docs/swagger.json` serta pembaruan kontrak terbaru (`POST /sub-dana/{id}/keluar`, perluasan tipe/filter riwayat sub-dana, `nomor_angsuran`).
- `npm run type-check` dan `npm run build` lolos tanpa error.
- Catatan: `docs/swagger.json` di repositori belum memuat `/sub-dana/{id}/keluar`, `KELUAR_SUB_DANA`, `ANGSURAN`/`PEMBALIKAN_ANGSURAN`, maupun `nomor_angsuran`; implementasi mengikuti dokumen pembaruan API yang diberikan. Backend lokal (`localhost:8282` / `localhost:8080`) juga tidak berjalan saat verifikasi.
