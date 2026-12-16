// ===========================================================================
// Laporan Barang Masuk
// ===========================================================================

export type BarangMasukMode = 'detail' | 'barang' | 'produk' | 'nota'

export interface BarangMasukRow {
  tanggal?: string
  nomor_nota?: string
  nama_barang?: string
  satuan?: string
  jumlah?: number
  harga_beli?: number
  total_nota?: number
  pemasok?: string
}

export interface BarangMasukSummary {
  jumlah_nota?: number
  total_nominal?: number
}

export interface BarangMasukResponse {
  success: boolean
  mode?: BarangMasukMode | string
  data: BarangMasukRow[]
  summary?: BarangMasukSummary
}

export interface BarangMasukRekapBarangRow {
  barang_id: string
  barcode?: string
  nama_barang?: string
  satuan?: string
  total_jumlah?: number
  total_nominal?: number
  jumlah_nota?: number
  transaksi?: BarangMasukRow[]
}

export interface BarangMasukRekapResponse {
  success: boolean
  mode?: BarangMasukMode | string
  data: BarangMasukRekapBarangRow[]
  summary?: BarangMasukSummary
}

export interface BarangMasukNotaItem {
  tanggal?: string
  nomor_nota?: string
  nama_barang?: string
  satuan?: string
  jumlah?: number
  harga_beli?: number
  total_nota?: number
  pemasok?: string
}

export interface BarangMasukNotaRow {
  nota_id: string
  nomor_nota?: string
  tanggal?: string
  supplier?: string
  total_nota?: number
  jumlah_item?: number
  items?: BarangMasukNotaItem[]
}

export interface BarangMasukNotaResponse {
  success: boolean
  mode?: BarangMasukMode | string
  data: BarangMasukNotaRow[]
  summary?: BarangMasukSummary
}

export type BarangMasukReportResponse =
  | BarangMasukResponse
  | BarangMasukRekapResponse
  | BarangMasukNotaResponse

// ===========================================================================
// Laporan Pajak Barang Keluar
// ===========================================================================

export type TaxStatus = 'PAJAK' | 'NON_PAJAK'

export interface PajakBarangKeluarRow {
  nota_id: string
  nomor_invoice?: string
  tanggal?: string
  pelanggan_id?: string | null
  nama_pelanggan?: string
  jumlah_item?: number
  total_dpp?: number
  total_ppn?: number
  total_nilai_transaksi?: number
}

export interface PajakBarangKeluarSummary {
  jumlah_invoice?: number
  total_dpp?: number
  total_ppn?: number
  total_nilai_transaksi?: number
}

export interface PajakBarangKeluarResponse {
  success: boolean
  data: PajakBarangKeluarRow[]
  summary?: PajakBarangKeluarSummary
}

export interface PajakBarangKeluarItem {
  barang_id?: string
  barcode?: string
  nama_barang?: string
  satuan?: string
  jumlah?: number
  harga_jual?: number
  dpp?: number
  tax_rate?: number
  nilai_ppn?: number
  total_nilai?: number
  tax_status?: TaxStatus | string
  supplier_id?: string | null
  supplier_name?: string
}

export interface PajakBarangKeluarDetailData {
  nota_id?: string
  nomor_invoice?: string
  tanggal?: string
  pelanggan_id?: string | null
  nama_pelanggan?: string
  jumlah_item?: number
  total_dpp?: number
  total_ppn?: number
  total_nilai_transaksi?: number
  items: PajakBarangKeluarItem[]
}

export interface PajakBarangKeluarDetailResponse {
  success: boolean
  data: PajakBarangKeluarDetailData
}

// ===========================================================================
// Laporan Barang Keluar
// ===========================================================================

export interface BarangKeluarDetailRow {
  tanggal?: string
  nomor_invoice?: string
  pelanggan?: string
  pemasar?: string
  barang?: string
  jumlah?: number
  harga_jual?: number
  nilai?: number
  total_nota?: number
  status?: string
}

export interface BarangKeluarDetailSummary {
  jumlah_nota_finish?: number
  jumlah_nota_batal?: number
  total_omzet?: number
}

export interface BarangKeluarDetailResponse {
  success: boolean
  data: BarangKeluarDetailRow[]
  summary?: BarangKeluarDetailSummary
}

export interface SementaraItem {
  nama_barang?: string
  jumlah?: number
  satuan?: string
  harga_jual?: number
  subtotal?: number
}

export interface SementaraRow {
  tanggal?: string
  nomor_invoice?: string
  pelanggan?: string
  status?: string
  total?: number
  items?: SementaraItem[]
}

export interface SementaraSummary {
  jumlah_nota_sementara?: number
  total_nominal?: number
}

export interface SementaraResponse {
  success: boolean
  data: SementaraRow[]
  summary?: SementaraSummary
}

export interface RekapBarangRow {
  barang_id: string
  barcode?: string
  nama_barang?: string
  satuan?: string
  total_keluar?: number
  karton?: number
  rata_rata_harga_jual?: number
  total_nilai?: number
}

export interface RekapBarangSummary {
  total_omzet?: number
  total_qty_keluar?: number
}

export interface RekapBarangResponse {
  success: boolean
  data: RekapBarangRow[]
  summary?: RekapBarangSummary
}

export interface DrillDownRow {
  tanggal?: string
  nomor_invoice?: string
  jumlah?: number
  harga_jual?: number
  pelanggan?: string
  pemasar?: string
}

export interface DrillDownResponse {
  success: boolean
  data: DrillDownRow[]
}

// ===========================================================================
// Kartu Hutang / Piutang
// ===========================================================================

export interface KartuHutangSummary {
  supplier_id: string
  nama_supplier?: string
  hutang_sebelumnya?: number
  pembelian_hutang?: number
  pembayaran?: number
  sisa?: number
}

export interface KartuHutangTotal {
  jumlah_supplier?: number
  total_hutang_sebelumnya?: number
  total_pembelian_hutang?: number
  total_pembayaran?: number
  total_sisa?: number
}

export interface KartuHutangSummaryResponse {
  success: boolean
  data: KartuHutangSummary[]
  summary?: KartuHutangTotal
}

export interface KartuHutangDetailRow {
  tanggal?: string
  keterangan?: string
  hutang?: number
  pembayaran?: number
  sisa?: number
}

export interface KartuHutangDetailResponse {
  success: boolean
  data: KartuHutangDetailRow[]
}

export interface KartuPiutangSummary {
  pelanggan_id: string
  nama_pelanggan?: string
  piutang_sebelumnya?: number
  penjualan_piutang?: number
  pembayaran?: number
  sisa?: number
}

export interface KartuPiutangTotal {
  jumlah_pelanggan?: number
  total_piutang_sebelumnya?: number
  total_penjualan_piutang?: number
  total_pembayaran?: number
  total_sisa?: number
}

export interface KartuPiutangSummaryResponse {
  success: boolean
  data: KartuPiutangSummary[]
  summary?: KartuPiutangTotal
}

export interface KartuPiutangDetailRow {
  tanggal?: string
  keterangan?: string
  piutang?: number
  pembayaran?: number
  sisa?: number
}

export interface KartuPiutangDetailResponse {
  success: boolean
  data: KartuPiutangDetailRow[]
}

// ===========================================================================
// Rekap Pos
// ===========================================================================

export type RekapPosJenis = 'OPERASIONAL_RPA' | 'OPERASIONAL_LAIN' | 'PENDAPATAN_LAIN'

export interface PosRecapRow {
  pos_id: string
  nama_pos?: string
  jumlah_transaksi?: number
  total_nominal?: number
}

export interface PosRecapResponse {
  success: boolean
  data: PosRecapRow[]
  total_keseluruhan?: number
}

export interface PosDetailRow {
  tanggal?: string
  jam?: string
  keterangan?: string
  nominal?: number
}

export interface PosDetailResponse {
  success: boolean
  data: PosDetailRow[]
}

// ===========================================================================
// Stok
// ===========================================================================

export interface StokRow {
  barang_id: string
  barcode?: string
  nama_barang?: string
  satuan?: string
  stok_fisik?: number
  stok_direservasi?: number
  stok_tersedia?: number
  stok_akhir?: number
  stok_karton?: number
  qty_masuk?: number
  qty_keluar?: number
}

export interface StokResponse {
  success: boolean
  data: StokRow[]
}

export interface StokNilaiRow {
  barang_id: string
  barcode?: string
  kode_barang?: string
  nama_barang?: string
  satuan?: string
  sisa_stok?: number
  nilai_persediaan?: number
}

export interface StokNilaiSummary {
  total_nilai_persediaan?: number
}

export interface StokNilaiResponse {
  success: boolean
  data: StokNilaiRow[]
  summary?: StokNilaiSummary
}

export type MutasiJenis =
  | 'ALL'
  | 'BARANG_MASUK'
  | 'BARANG_KELUAR'
  | 'RETUR_PELANGGAN'
  | 'RETUR_SUPPLIER'

export interface MutasiRow {
  tanggal?: string
  jenis?: string
  nomor_nota?: string
  pihak?: string
  masuk?: number
  keluar?: number
  saldo?: number
}

export interface MutasiResponse {
  success: boolean
  data: MutasiRow[]
  stok_awal?: number
  saldo_akhir?: number
}

// ===========================================================================
// Produk Terlaris
// ===========================================================================

export interface TerlarisRow {
  peringkat?: number
  barang_id: string
  nama_barang?: string
  satuan?: string
  total_terjual?: number
  total_omzet?: number
}

export interface TerlarisResponse {
  success: boolean
  data: TerlarisRow[]
}

// ===========================================================================
// Mutasi Bank
// ===========================================================================

export interface BankRow {
  tanggal?: string
  keterangan?: string
  sumber_uang?: string
  debit?: number
  kredit?: number
  saldo_berjalan?: number
}

export interface BankResponse {
  success: boolean
  data: BankRow[]
  saldo_sebelumnya?: number
  total_debit?: number
  total_kredit?: number
  saldo_akhir?: number
}

// ===========================================================================
// Laba Rugi
// ===========================================================================

export interface LabaRugiSummary {
  total_omzet?: number
  total_hpp?: number
  total_laba_rugi?: number
}

export interface LabaRugiNotaRow {
  tanggal?: string
  nomor_invoice?: string
  pelanggan?: string
  pemasar?: string
  nominal_nota?: number
  hpp?: number
  laba_rugi?: number
}

export interface LabaRugiNotaResponse {
  success: boolean
  data: LabaRugiNotaRow[]
  summary?: LabaRugiSummary
}

export interface LabaRugiProdukRow {
  tanggal?: string
  nama_barang?: string
  pelanggan?: string
  pemasar?: string
  jumlah?: number
  harga_jual?: number
  nilai?: number
  hpp?: number
  laba_rugi?: number
}

export interface LabaRugiProdukResponse {
  success: boolean
  data: LabaRugiProdukRow[]
  summary?: LabaRugiSummary
}

export interface LabaRugiPemasarRow {
  pemasar_id: string
  nama_pemasar?: string
  omzet?: number
  hpp?: number
  laba_rugi?: number
  persentase?: number
}

export interface LabaRugiPemasarResponse {
  success: boolean
  data: LabaRugiPemasarRow[]
}

export interface LabaRugiPelangganRow {
  nomor?: number
  nama_pelanggan?: string
  total_pengambilan?: number
  omzet?: number
  laba_rugi?: number
  persentase?: number
}

export interface LabaRugiPelangganResponse {
  success: boolean
  data: LabaRugiPelangganRow[]
}

export interface ProductMarginRow {
  nama_barang?: string
  harga_jual?: number
  harga_beli?: number
  laba_rugi?: number
  persentase_laba?: number
}

export interface ProductMarginResponse {
  success: boolean
  data: ProductMarginRow[]
}
