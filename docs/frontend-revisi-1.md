# Panduan Perubahan Front-end — Stock Opname & Revisi 1

Dokumen ini merangkum **seluruh perubahan API** yang perlu diterapkan di front-end: fitur **Stock Opname** (Spec 10) dan **Revisi 1** (pajak/PPN, saldo lebih bayar, laporan, import Excel, NIK).

- Base URL: `/api/v1`
- Autentikasi: header `Authorization: Bearer <access_token>`
- Envelope sukses: `{"success": true, "data": ...}` (list menyertakan `meta`)
- Envelope error: `{"success": false, "error": {"code": "...", "message": "..."}}`
- Dokumentasi interaktif: `/swagger/index.html` (mode development)
- Semua endpoint baru/berubah memakai permission `RequirePermission`; menu di UI sebaiknya ditampilkan berdasarkan daftar `permissions` dari login / `GET /auth/me` (owner selalu boleh).

---

## 1. Permission Baru

| Permission | Dipakai endpoint | Role default |
|---|---|---|
| `persediaan.stock_opname.read` | GET `/stock-opnames`, GET `/stock-opnames/{id}` | manajer, admin, staff |
| `persediaan.stock_opname.create` | POST `/stock-opnames` | manajer, admin |
| `persediaan.stock_opname.write` | PATCH `/stock-opnames/{id}/items` | manajer, admin, staff |
| `persediaan.stock_opname.reconcile` | POST `/stock-opnames/{id}/reconcile` | manajer |
| `persediaan.stock_opname.cancel` | POST `/stock-opnames/{id}/cancel` | manajer |
| `laporan.pajak_barang_keluar.read` | GET `/laporan/pajak-barang-keluar` | manajer |

Permission lama tetap dipakai: `laporan.barang_masuk.read`, `laporan.kartu_piutang.read`, `laporan.kartu_hutang.read`, `keuangan.piutang.read/create`, `keuangan.hutang.read/create`, `master.barang.read/write`, `master.pelanggan.read/write`.

---

## 2. Menu Baru: Stock Opname (Persediaan)

### 2.1 Daftar endpoint

| Method | Path | Permission |
|---|---|---|
| POST | `/stock-opnames` | `persediaan.stock_opname.create` |
| GET | `/stock-opnames` | `persediaan.stock_opname.read` |
| GET | `/stock-opnames/{id}` | `persediaan.stock_opname.read` |
| PATCH | `/stock-opnames/{id}/items` | `persediaan.stock_opname.write` |
| POST | `/stock-opnames/{id}/reconcile` | `persediaan.stock_opname.reconcile` |
| POST | `/stock-opnames/{id}/cancel` | `persediaan.stock_opname.cancel` |

### 2.2 Buat sesi opname — `POST /stock-opnames`

Request:
```json
{
  "opname_date": "2026-12-15",
  "opname_type": "PARSIAL",
  "notes": "Opname gudang rak A",
  "filter": {
    "category_id": null,
    "location_id": null,
    "supplier_id": null,
    "item_ids": ["<uuid-barang>"]
  }
}
```
- `opname_type`: `FULL` atau `PARSIAL`.
- `FULL`: backend otomatis memuat **semua SKU aktif**; `filter` diabaikan. Hanya boleh 1 sesi FULL aktif — sesi kedua → `409` code `ACTIVE_FULL_OPNAME_EXISTS`.
- `PARSIAL`: wajib isi minimal satu filter (`category_id`, `location_id`, `supplier_id`) **atau** `item_ids`. Filter kosong → `422 EMPTY_OPNAME_FILTER`; tidak ada barang cocok → `422 EMPTY_OPNAME_SELECTION`; `item_ids` tidak ditemukan → `404`; barang nonaktif → `422 ITEM_INACTIVE`.

Response `201` (detail sesi):
```json
{
  "success": true,
  "data": {
    "id": "<uuid>",
    "opname_number": "SO-20261215-0001",
    "opname_date": "2026-12-15",
    "opname_type": "PARSIAL",
    "status": "DRAFT",
    "filter_snapshot": { "item_ids": ["<uuid-barang>"] },
    "total_items": 1,
    "total_difference_items": 0,
    "notes": "Opname gudang rak A",
    "created_by": "<uuid-user>",
    "created_by_name": "admin",
    "completed_at": null,
    "created_at": "2026-12-15T08:00:00Z",
    "updated_at": "2026-12-15T08:00:00Z",
    "items": [
      {
        "id": "<stock_opname_item_id>",
        "item_id": "<uuid-barang>",
        "barcode": "BRG-001",
        "name": "Ayam Frozen 1kg",
        "unit": "pcs",
        "system_qty": 80,
        "physical_qty": null,
        "difference_qty": null,
        "notes": ""
      }
    ],
    "summary": {
      "diff_positive_items": 0,
      "diff_negative_items": 0,
      "diff_zero_items": 0,
      "total_qty_in": 0,
      "total_qty_out": 0,
      "total_difference_qty": 0
    }
  }
}
```

### 2.3 List — `GET /stock-opnames`

Query: `status` (`DRAFT|COUNTING|COMPLETED|CANCELLED`), `opname_type` (`FULL|PARSIAL`), `start_date`, `end_date`, `search` (nomor opname), `page`, `limit`.
Response: `data: []OpnameData` (tanpa `items`) + `meta`.

### 2.4 Detail — `GET /stock-opnames/{id}`

Response sama dengan response create (termasuk `items` & `summary`).

### 2.5 Input hasil hitung — `PATCH /stock-opnames/{id}/items`

Request:
```json
{
  "items": [
    {
      "stock_opname_item_id": "<id dari detail>",
      "physical_qty": 75,
      "notes": "5 pcs rusak"
    }
  ],
  "add_items": [
    { "item_id": "<uuid-barang>" }
  ]
}
```
- `items` boleh sebagian; `physical_qty` wajib ≥ 0 (0 valid).
- `difference_qty` dihitung otomatis = `physical_qty - system_qty`.
- `add_items` **hanya untuk sesi PARSIAL**; di sesi FULL → `422`; item sudah ada → `409 ITEM_ALREADY_IN_OPNAME`.
- Status berubah otomatis `DRAFT → COUNTING` saat pertama kali hasil hitung disimpan.
- Sesi `COMPLETED`/`CANCELLED` → `422 OPNAME_FINALIZED`.
- Response `200`: detail sesi terbaru.

### 2.6 Rekonsiliasi — `POST /stock-opnames/{id}/reconcile`

Request opsional: `{ "notes": "selesai opname" }`.
- Semua item wajib sudah diisi `physical_qty`; jika belum → `422 OPNAME_INCOMPLETE`.
- Jika selisih negatif melebihi sisa batch → `422 INSUFFICIENT_BATCH_QTY`.
- Efek: mutasi `STOCK_OPNAME`, penyesuaian batch FIFO, `items.current_stock = physical_qty`, sesi `COMPLETED`, kunci FULL dilepas. Tidak membuat jurnal keuangan/hutang/piutang.

Response `200`:
```json
{
  "success": true,
  "data": {
    "id": "<uuid>",
    "opname_number": "SO-20261215-0001",
    "status": "COMPLETED",
    "total_items": 1,
    "total_difference_items": 1,
    "summary": { "total_qty_in": 0, "total_qty_out": 5 }
  }
}
```

### 2.7 Batalkan sesi — `POST /stock-opnames/{id}/cancel`

Request: `{ "cancel_reason": "Salah pilih gudang" }` (wajib).
- Sesi `COMPLETED`/`CANCELLED` → `422 OPNAME_FINALIZED`. Cancel tidak mengubah stok.
- Response `200`: detail sesi status `CANCELLED`.

### 2.8 Dampak ke layar transaksi yang sudah ada

Saat sesi **FULL** aktif, transaksi stok untuk item terkunci ditolak `409 Conflict` dengan code **`STOCK_LOCKED_BY_OPNAME`**:
- Barang Masuk (create & cancel)
- Barang Keluar `finish` & cancel nota final
- Retur Pelanggan & Retur Supplier

Tampilkan pesan error dari `error.message` (berisi nomor opname & daftar item terkunci). Nota SEMENTARA tetap boleh dibuat/diubah.

---

## 3. Master Barang — Klasifikasi Pajak (`tax_status`)

Endpoint terdampak: `POST /masters/items`, `PATCH /masters/items/{id}`, `GET /masters/items`, `GET /masters/items/{id}`.

- Request create/update menerima field opsional `tax_status`: `PAJAK` | `NON_PAJAK` (default `NON_PAJAK` pada create).
- Response item (list/detail/create/update) kini memiliki field `tax_status`.
- Form barang: tambahkan pilihan **Status Pajak** (`PAJAK`/`NON_PAJAK`), tampilkan kolom di tabel barang, dan sertakan di form import/export.
- Perubahan `tax_status` hanya berlaku untuk transaksi baru.

---

## 4. Master Pelanggan — NIK

Endpoint terdampak: `POST /masters/customers`, `PATCH /masters/customers/{id}`, `GET /masters/customers`, `GET /masters/customers/{id}`, serta import/export Excel.

- Request create/update menerima field `nik` (opsional): harus **16 digit angka** (`len=16, numeric`). Format salah → `400`.
- NIK unik: duplikat → `409 Conflict` (`"NIK sudah digunakan"`).
- Response pelanggan memiliki field `nik` (string, `""` bila kosong).
- Pencarian `GET /masters/customers?search=...` kini mencakup `nik` (selain nama & telepon).
- Form pelanggan: tambahkan input **NIK** (maks 16 digit, validasi angka), kolom NIK di tabel, filter/cari NIK.

---

## 5. Transaksi & Perhitungan PPN

### 5.1 Barang Masuk — field baru di response

`POST /transactions/goods-in`, `GET /transactions/goods-in/{id}`, `GET /transactions/goods-in`:

- Header (`data`): tambah `total_tax_amount` (number).
- Item (`data.items[]`): tambah `tax_rate` (number, persen mis. `11`) dan `tax_amount` (number).
- List (`data[]`): tambah `total_tax_amount`.
- Aturan: PPN dihitung bila `supplier.tax_category = PAJAK` **dan** `item.tax_status = PAJAK`. `total_amount` nota = subtotal bersih setelah diskon + `total_tax_amount` dan menjadi nilai hutang.
- Form barang masuk: tampilkan baris PPN per item & total PPN di ringkasan nota (opsional sesuai desain UI).

### 5.2 Barang Keluar / Penjualan — field baru di response

`POST /penjualan`, `PUT /penjualan/{id}`, `POST /penjualan/{id}/finish`, `GET /penjualan`, `GET /penjualan/{id}`:

- Detail (`data`): tambah `total_tax_amount`.
- Item (`data.items[]`): tambah `tax_rate`, `tax_amount`.
- List (`data[]`): tambah `total_tax_amount`.
- `total_nominal` / `total_tagihan` piutang kini sudah termasuk PPN bila barang berpajak.
- **Cetak nota (`GET /penjualan/{id}/print`) tidak berubah** — tetap tanpa rincian PPN.
- Request create/update tidak berubah (tidak perlu kirim PPN; dihitung backend).

---

## 6. Keuangan — Saldo Lebih Bayar (Deposit) & Alokasi

### 6.1 Pembayaran Piutang — `POST /keuangan/piutang/bayar`

- Metode `KAS_BANK`: `nominal_dibayar` per alokasi **boleh melebihi sisa piutang**; kelebihannya otomatis dicatat sebagai saldo lebih pelanggan (`source_type=OVERPAYMENT`). Kas tetap bertambah sebesar total pembayaran.
- Metode `SALDO_KREDIT`: tetap tidak boleh melebihi sisa piutang, dan memakai saldo lebih/kredit pelanggan (FIFO).
- Response tidak berubah; pelanggan dengan kelebihan bayar akan terlihat di endpoint saldo lebih dan pada Kartu Piutang (sisa bisa negatif).

### 6.2 Pembayaran Hutang — `POST /keuangan/hutang/bayar`

Perubahan request:
```json
{
  "tanggal": "2026-12-09T10:30:00Z",
  "supplier_id": "<uuid-supplier>",
  "metode": "KAS_BANK",
  "sumber_uang_id": "<uuid-sumber-uang, wajib hanya untuk KAS_BANK>",
  "total_nominal": 150000,
  "keterangan": "Bayar nota + deposit",
  "alokasi": [{ "hutang_id": "<uuid-payable>", "nominal_dibayar": 100000 }]
}
```
- `metode` opsional: `KAS_BANK` (default) atau `SALDO_KREDIT` (pakai saldo lebih supplier; `sumber_uang_id` harus kosong; kas & arus kas tidak berubah).
- Kelebihan bayar (`total_nominal - total alokasi`) pada `KAS_BANK` otomatis tersimpan sebagai saldo lebih supplier.
- Response:
  - `data.metode` (baru)
  - `data.sumber_uang` sekarang **nullable/omitempty** (tidak ada untuk `SALDO_KREDIT`)
  - `data.nominal_kelebihan` tetap ada.
- Pembatalan pembayaran (`POST /keuangan/hutang/pembayaran/{id}/cancel`): ditolak `422` bila saldo lebih dari pembayaran tersebut sudah dialokasikan ke hutang lain.

### 6.3 Daftar Saldo Lebih

| Method | Path | Query | Permission |
|---|---|---|---|
| GET | `/keuangan/saldo-lebih/piutang` | `pelanggan_id` (opsional) | `keuangan.piutang.read` |
| GET | `/keuangan/saldo-lebih/hutang` | `supplier_id` (opsional) | `keuangan.hutang.read` |

Response piutang:
```json
{
  "success": true,
  "data": [
    {
      "id": "<uuid-credit>",
      "pelanggan_id": "<uuid>",
      "nama_pelanggan": "Toko Maju Jaya",
      "source_type": "OVERPAYMENT",
      "sale_note_id": null,
      "source_payment_id": "<uuid-payment>",
      "nominal": 50000,
      "sisa_saldo": 50000,
      "created_at": "2026-12-03T10:00:00Z"
    }
  ],
  "summary": { "total_saldo_lebih": 50000 }
}
```
Response hutang: field `id`, `supplier_id`, `nama_supplier`, `source_type`, `payable_payment_id`, `nominal`, `sisa_saldo`, `created_at`, plus `summary.total_saldo_lebih`.

### 6.4 Alokasi / Pemindahan Saldo ke Nota

| Method | Path | Body | Response |
|---|---|---|---|
| POST | `/keuangan/piutang/alokasi-saldo` | lihat di bawah | `201` `ReceivablePaymentResponse` |
| PUT | `/keuangan/piutang/alokasi-saldo/{id}` | sama; `{id}` = id alokasi/payment hasil POST | `200` `ReceivablePaymentResponse` |
| POST | `/keuangan/hutang/alokasi-saldo` | lihat di bawah | `201` `PayablePaymentResponse` |
| PUT | `/keuangan/hutang/alokasi-saldo/{id}` | sama | `200` `PayablePaymentResponse` |

Body piutang:
```json
{
  "tanggal": "2026-12-05T10:00:00Z",
  "pelanggan_id": "<uuid-pelanggan>",
  "keterangan": "Alokasi saldo lebih",
  "alokasi": [{ "piutang_id": "<uuid-receivable>", "nominal_dibayar": 50000 }]
}
```
Body hutang:
```json
{
  "tanggal": "2026-12-05T10:00:00Z",
  "supplier_id": "<uuid-supplier>",
  "keterangan": "Alokasi saldo lebih",
  "alokasi": [{ "hutang_id": "<uuid-payable>", "nominal_dibayar": 50000 }]
}
```
- Backend memakai saldo lebih tersedia (FIFO). Nominal alokasi tidak boleh melebihi sisa tagihan atau saldo lebih tersedia (`422`).
- Alokasi tidak menambah/mengurangi kas maupun Arus Kas; muncul di Kartu Piutang/Hutang sebagai pembayaran metode `SALDO_KREDIT`.
- `PUT` = edit alokasi: mengembalikan pemakaian lama lalu menerapkan alokasi baru (hanya untuk payment metode `SALDO_KREDIT`).

---

## 7. Laporan — Perubahan & Endpoint Baru

### 7.1 Laporan Barang Masuk — `GET /laporan/barang-masuk`

`mode` kini: `detail` | `barang` | `produk` | `nota`. Tambah query opsional `item_id`.

- `mode=barang` dan `mode=produk`: sama-sama rekap agregat per barang (`data[]` berisi `barang_id`, `barcode`, `nama_barang`, `satuan`, `total_jumlah`, `total_nominal`, `jumlah_nota`, `transaksi[]`). `mode` di response mengikuti nilai yang dikirim.
- `mode=nota` (baru): rekap per nota.
```json
{
  "success": true,
  "mode": "nota",
  "summary": { "total_nominal": 111000, "jumlah_nota": 1 },
  "data": [
    {
      "nota_id": "<uuid>",
      "nomor_nota": "BM-20261220-0001",
      "tanggal": "2026-12-20T00:00:00Z",
      "supplier": "PT Frozen Supplier",
      "total_nota": 111000,
      "jumlah_item": 1,
      "items": [
        {
          "tanggal": "2026-12-20T00:00:00Z",
          "nomor_nota": "BM-20261220-0001",
          "nama_barang": "Ayam Frozen 1kg",
          "satuan": "pcs",
          "jumlah": 10,
          "harga_beli": 10000,
          "total_nota": 111000,
          "pemasok": "PT Frozen Supplier"
        }
      ]
    }
  ]
}
```
- Endpoint baru mutasi per produk:
  - `GET /laporan/barang-masuk/produk/{barang_id}/mutasi?tanggal_awal=YYYY-MM-DD&tanggal_akhir=YYYY-MM-DD&supplier_id=opsional`
  - Response sama seperti `mode=detail` (`mode: "produk"`, `summary`, `data[]`) berisi seluruh mutasi masuk barang tersebut pada rentang tanggal.
  - Permission `laporan.barang_masuk.read`.

### 7.2 Laporan Pajak Barang Keluar (baru)

`GET /laporan/pajak-barang-keluar?tanggal_awal=&tanggal_akhir=&supplier_id=&pelanggan_id=&tax_status=PAJAK|NON_PAJAK`
Permission: `laporan.pajak_barang_keluar.read`.

Response:
```json
{
  "success": true,
  "summary": { "total_dpp": 40000, "total_ppn": 4400, "total_nilai_transaksi": 44400 },
  "data": [
    {
      "supplier_id": "<uuid atau null>",
      "supplier_name": "PT Frozen Supplier",
      "nota_id": "<uuid>",
      "nomor_invoice": "INV-20261220-0001",
      "tanggal": "2026-12-20T09:00:00Z",
      "pelanggan_id": "<uuid>",
      "nama_pelanggan": "Toko Maju Jaya",
      "barang_id": "<uuid>",
      "barcode": "BRG-001",
      "nama_barang": "Ayam Frozen 1kg",
      "satuan": "pcs",
      "jumlah": 2,
      "harga_jual": 20000,
      "dpp": 40000,
      "tax_rate": 11,
      "nilai_ppn": 4400,
      "total_nilai": 44400
    }
  ]
}
```
Hanya nota penjualan `FINAL` (tidak batal) dengan barang berpajak; supplier diambil dari batch FIFO yang teralokasi.

### 7.3 Kartu Piutang & Kartu Hutang — summary + filter

`GET /laporan/kartu-piutang?sampai_tanggal=YYYY-MM-DD&pelanggan_id=opsional`

Response kini memiliki blok `summary`:
```json
{
  "success": true,
  "summary": {
    "jumlah_pelanggan": 1,
    "total_piutang_sebelumnya": 0,
    "total_penjualan_piutang": 300000,
    "total_pembayaran": 280000,
    "total_sisa": 20000
  },
  "data": [
    {
      "pelanggan_id": "<uuid>", "nama_pelanggan": "Toko",
      "piutang_sebelumnya": 0, "penjualan_piutang": 300000,
      "pembayaran": 280000, "sisa": 20000
    }
  ]
}
```
`GET /laporan/kartu-hutang?sampai_tanggal=...&supplier_id=opsional` menambahkan `summary`:
`jumlah_supplier`, `total_hutang_sebelumnya`, `total_pembelian_hutang`, `total_pembayaran`, `total_sisa`.

- `sisa` dapat negatif (saldo lebih/deposit).
- Ringkasan selalu dihitung dari data terfilter aktif; di UI tampilkan sebagai “Total Hitungan Piutang/Hutang”.

---

## 8. Import Massal Excel (Barang & Pelanggan)

| Method | Path | Permission | Fungsi |
|---|---|---|---|
| GET | `/masters/items/import-template` | `master.barang.read` | Unduh template `.xlsx` barang |
| POST | `/masters/items/import` | `master.barang.write` | Upload import barang |
| GET | `/masters/customers/import-template` | `master.pelanggan.read` | Unduh template `.xlsx` pelanggan |
| GET | `/masters/customers/export` | `master.pelanggan.read` | Export seluruh pelanggan ke `.xlsx` |
| POST | `/masters/customers/import` | `master.pelanggan.write` | Upload import pelanggan |

### Upload
- `multipart/form-data`, field file: **`file`**, ekstensi wajib `.xlsx`.
- Query opsional `?preview=true` untuk validasi tanpa menyimpan.

### Template Barang — kolom (baris 1 header)
`kode_barang`, `nama_barang`, `satuan`, `isi_per_karton`, `harga_beli`, `hj1`, `hj2`, `hj3`, `hj4`, `stok_awal`, `status_pajak`, `is_active`
- `kode_barang` unik (dalam file & database), `nama_barang` & `satuan` wajib.
- `status_pajak`: `PAJAK`/`NON_PAJAK` (kosong → `NON_PAJAK`).
- `stok_awal` > 0 dicatat sebagai batch stok awal + mutasi `INITIAL_STOCK` (muncul di laporan mutasi stok sebagai “Stok Awal”).

### Template Pelanggan — kolom
`nama`, `nik`, `pemasar`, `alamat`, `telepon`, `keterangan`
- `nama` wajib; `nik` opsional harus 16 digit & unik; `pemasar` wajib berisi **nama area pemasar** atau UUID pemasar aktif.
- Export pelanggan memiliki kolom tambahan `is_active`.

### Response import (`200 OK`)
```json
{
  "success": true,
  "data": {
    "total_rows": 2,
    "success_rows": 1,
    "failed_rows": 1,
    "preview": false,
    "saved": true,
    "errors": [
      { "row": 3, "message": "nik duplikat dalam file" }
    ]
  }
}
```
- `row` = nomor baris Excel (header baris 1).
- Mode simpan: baris valid disimpan, baris gagal dilaporkan (partial success). Untuk `preview=true`, `saved=false` dan tidak ada data ditulis.
- UI disarankan: tombol **Download Template**, **Import Excel** (pilih file → preview → tampilkan ringkasan error → tombol Simpan), dan tampilkan file error per baris.

---

## 9. Ringkasan Perubahan Field/Response (Checklist Front-end)

| Area | Perubahan |
|---|---|
| Master Barang | Field baru `tax_status` (`PAJAK`/`NON_PAJAK`) di request create/update & response; kolom di tabel & form |
| Master Pelanggan | Field baru `nik` di request create/update & response; pencarian by NIK; validasi 16 digit & unik (409) |
| Barang Masuk | Response detail/list: `total_tax_amount`; item: `tax_rate`, `tax_amount`; `total_amount` termasuk PPN |
| Barang Keluar | Response detail/list: `total_tax_amount`; item: `tax_rate`, `tax_amount`; cetak nota tidak berubah |
| Pembayaran Piutang | Kelebihan bayar metode `KAS_BANK` otomatis jadi saldo lebih |
| Pembayaran Hutang | Request `metode` (`KAS_BANK`/`SALDO_KREDIT`), `sumber_uang_id` opsional; response `metode`, `sumber_uang` nullable |
| Kartu Piutang/Hutang | Tambah blok `summary`; filter list `pelanggan_id`/`supplier_id`; `sisa` bisa negatif |
| Laporan Barang Masuk | Mode `produk` & `nota`; filter `item_id`; endpoint `/laporan/barang-masuk/produk/{barang_id}/mutasi` |
| Laporan Pajak Barang Keluar | Endpoint baru `/laporan/pajak-barang-keluar` |
| Stock Opname | 6 endpoint baru `/stock-opnames...`; error `409 STOCK_LOCKED_BY_OPNAME` pada transaksi stok saat FULL aktif |
| Import/Export | Template & import Excel barang/pelanggan; export pelanggan |

## 10. Daftar Kode Error Baru yang Perlu Ditangani UI

| HTTP | Code | Kapan |
|---|---|---|
| 409 | `ACTIVE_FULL_OPNAME_EXISTS` | Buat sesi FULL saat masih ada FULL aktif |
| 409 | `STOCK_LOCKED_BY_OPNAME` | Transaksi mutasi stok pada item terkunci FULL |
| 409 | `ITEM_ALREADY_IN_OPNAME` | Tambah item PARSIAL yang sudah ada di sesi |
| 409 | `CONFLICT` | NIK pelanggan duplikat (pesan: “NIK sudah digunakan”) |
| 422 | `EMPTY_OPNAME_FILTER` / `EMPTY_OPNAME_SELECTION` | Filter PARSIAL kosong / tanpa hasil |
| 422 | `OPNAME_FINALIZED` | Edit/reconcile/cancel sesi yang sudah COMPLETED/CANCELLED |
| 422 | `OPNAME_INCOMPLETE` | Reconcile saat masih ada item belum dihitung |
| 422 | `INSUFFICIENT_BATCH_QTY` | Selisih negatif opname melebihi sisa batch |
| 422 | `ITEM_INACTIVE` | Menambah item nonaktif ke opname |
| 400 | `VALIDATION_ERROR` | Format request salah (mis. NIK bukan 16 digit, `opname_type` salah, file bukan `.xlsx`) |
| 422 | `UNPROCESSABLE_ENTITY` | Saldo lebih tidak mencukupi, alokasi melebihi sisa tagihan, pembatalan pembayaran karena saldo lebih sudah dialokasikan |
