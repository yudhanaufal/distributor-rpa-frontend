import { client } from '../client'
import type {
  BankResponse,
  BarangKeluarDetailResponse,
  BarangMasukMode,
  BarangMasukReportResponse,
  BarangMasukResponse,
  DrillDownResponse,
  KartuHutangDetailResponse,
  KartuHutangSummaryResponse,
  KartuPiutangDetailResponse,
  KartuPiutangSummaryResponse,
  LabaRugiNotaResponse,
  LabaRugiPelangganResponse,
  LabaRugiPemasarResponse,
  LabaRugiProdukResponse,
  MutasiJenis,
  MutasiResponse,
  PajakBarangKeluarDetailResponse,
  PajakBarangKeluarResponse,
  PosDetailResponse,
  PosRecapResponse,
  ProductMarginResponse,
  RekapBarangResponse,
  RekapPosJenis,
  SementaraResponse,
  StokNilaiResponse,
  StokResponse,
  TerlarisResponse,
} from '../types/reports'

export interface DateRangeQuery {
  tanggal_awal: string
  tanggal_akhir: string
}

// ---------------------------------------------------------------------------
// Barang masuk / keluar
// ---------------------------------------------------------------------------

export async function getBarangMasukReport(params: {
  mode: BarangMasukMode
  tanggal_awal: string
  tanggal_akhir: string
  supplier_id?: string
  item_id?: string
}): Promise<BarangMasukReportResponse> {
  const { data } = await client.get<BarangMasukReportResponse>('/laporan/barang-masuk', {
    params,
  })
  return data
}

export async function getBarangMasukProdukMutasi(
  barangId: string,
  params: {
    tanggal_awal: string
    tanggal_akhir: string
    supplier_id?: string
  },
): Promise<BarangMasukResponse> {
  const { data } = await client.get<BarangMasukResponse>(
    `/laporan/barang-masuk/produk/${barangId}/mutasi`,
    { params },
  )
  return data
}

export async function getPajakBarangKeluar(params: {
  tanggal_awal: string
  tanggal_akhir: string
  supplier_id?: string
  pelanggan_id?: string
  tax_status?: 'PAJAK' | 'NON_PAJAK'
}): Promise<PajakBarangKeluarResponse> {
  const { data } = await client.get<PajakBarangKeluarResponse>(
    '/laporan/pajak-barang-keluar',
    { params },
  )
  return data
}

export async function getPajakBarangKeluarDetail(
  notaId: string,
): Promise<PajakBarangKeluarDetailResponse> {
  const { data } = await client.get<PajakBarangKeluarDetailResponse>(
    `/laporan/pajak-barang-keluar/${notaId}`,
  )
  return data
}

export async function getBarangKeluarDetail(params: {
  tanggal_awal: string
  tanggal_akhir: string
  pelanggan_id?: string
  pemasar_id?: string
}): Promise<BarangKeluarDetailResponse> {
  const { data } = await client.get<BarangKeluarDetailResponse>(
    '/laporan/barang-keluar/detail',
    { params },
  )
  return data
}

export async function getBarangKeluarSementara(params: {
  tanggal_awal: string
  tanggal_akhir: string
  pelanggan_id?: string
}): Promise<SementaraResponse> {
  const { data } = await client.get<SementaraResponse>(
    '/laporan/barang-keluar/sementara',
    { params },
  )
  return data
}

export async function getBarangKeluarRekapBarang(params: {
  tanggal_awal: string
  tanggal_akhir: string
  pelanggan_id?: string
}): Promise<RekapBarangResponse> {
  const { data } = await client.get<RekapBarangResponse>(
    '/laporan/barang-keluar/barang',
    { params },
  )
  return data
}

export async function getBarangKeluarDrillDown(
  barangId: string,
  params: {
    tanggal_awal: string
    tanggal_akhir: string
    pelanggan_id?: string
  },
): Promise<DrillDownResponse> {
  const { data } = await client.get<DrillDownResponse>(
    `/laporan/barang-keluar/barang/${barangId}/detail`,
    { params },
  )
  return data
}

// ---------------------------------------------------------------------------
// Kartu hutang / piutang
// ---------------------------------------------------------------------------

export async function getKartuHutang(
  sampaiTanggal: string,
  supplierId?: string,
): Promise<KartuHutangSummaryResponse> {
  const { data } = await client.get<KartuHutangSummaryResponse>(
    '/laporan/kartu-hutang',
    {
      params: {
        sampai_tanggal: sampaiTanggal,
        supplier_id: supplierId || undefined,
      },
    },
  )
  return data
}

export async function getKartuHutangDetail(
  supplierId: string,
  sampaiTanggal: string,
): Promise<KartuHutangDetailResponse> {
  const { data } = await client.get<KartuHutangDetailResponse>(
    `/laporan/kartu-hutang/${supplierId}`,
    { params: { sampai_tanggal: sampaiTanggal } },
  )
  return data
}

export async function getKartuPiutang(
  sampaiTanggal: string,
  pelangganId?: string,
): Promise<KartuPiutangSummaryResponse> {
  const { data } = await client.get<KartuPiutangSummaryResponse>(
    '/laporan/kartu-piutang',
    {
      params: {
        sampai_tanggal: sampaiTanggal,
        pelanggan_id: pelangganId || undefined,
      },
    },
  )
  return data
}

export async function getKartuPiutangDetail(
  pelangganId: string,
  sampaiTanggal: string,
): Promise<KartuPiutangDetailResponse> {
  const { data } = await client.get<KartuPiutangDetailResponse>(
    `/laporan/kartu-piutang/${pelangganId}`,
    { params: { sampai_tanggal: sampaiTanggal } },
  )
  return data
}

// ---------------------------------------------------------------------------
// Rekap pos
// ---------------------------------------------------------------------------

export async function getRekapPos(params: {
  jenis: RekapPosJenis
  tanggal_awal: string
  tanggal_akhir: string
}): Promise<PosRecapResponse> {
  const { data } = await client.get<PosRecapResponse>('/laporan/rekap-pos', { params })
  return data
}

export async function getRekapPosDetail(
  posId: string,
  params: {
    jenis: RekapPosJenis
    tanggal_awal: string
    tanggal_akhir: string
  },
): Promise<PosDetailResponse> {
  const { data } = await client.get<PosDetailResponse>(
    `/laporan/rekap-pos/${posId}/detail`,
    { params },
  )
  return data
}

// ---------------------------------------------------------------------------
// Stok
// ---------------------------------------------------------------------------

export async function getStokReport(params: {
  stok_sampai_tanggal: string
  tanggal_awal: string
  tanggal_akhir: string
}): Promise<StokResponse> {
  const { data } = await client.get<StokResponse>('/laporan/stok', { params })
  return data
}

export async function getStokMutasi(
  barangId: string,
  params: {
    stok_sampai_tanggal: string
    jenis_mutasi?: MutasiJenis
  },
): Promise<MutasiResponse> {
  const { data } = await client.get<MutasiResponse>(
    `/laporan/stok/${barangId}/mutasi`,
    { params },
  )
  return data
}

export async function getStokNilai(sampaiTanggal: string): Promise<StokNilaiResponse> {
  const { data } = await client.get<StokNilaiResponse>('/laporan/stok-nilai', {
    params: { sampai_tanggal: sampaiTanggal },
  })
  return data
}

// ---------------------------------------------------------------------------
// Produk terlaris / mutasi bank
// ---------------------------------------------------------------------------

export async function getProdukTerlaris(params: {
  tanggal_awal: string
  tanggal_akhir: string
  pelanggan_id?: string
  pemasar_id?: string
}): Promise<TerlarisResponse> {
  const { data } = await client.get<TerlarisResponse>('/laporan/produk-terlaris', {
    params,
  })
  return data
}

export async function getMutasiBank(params: {
  tanggal_awal: string
  tanggal_akhir: string
  sumber_uang_id?: string
}): Promise<BankResponse> {
  const { data } = await client.get<BankResponse>('/laporan/mutasi-bank', { params })
  return data
}

// ---------------------------------------------------------------------------
// Laba rugi
// ---------------------------------------------------------------------------

export async function getLabaRugiNota(
  params: DateRangeQuery,
): Promise<LabaRugiNotaResponse> {
  const { data } = await client.get<LabaRugiNotaResponse>('/laporan/laba-rugi/nota', {
    params,
  })
  return data
}

export async function getLabaRugiProduk(
  params: DateRangeQuery,
): Promise<LabaRugiProdukResponse> {
  const { data } = await client.get<LabaRugiProdukResponse>(
    '/laporan/laba-rugi/produk',
    { params },
  )
  return data
}

export async function getLabaRugiPemasar(
  params: DateRangeQuery,
): Promise<LabaRugiPemasarResponse> {
  const { data } = await client.get<LabaRugiPemasarResponse>(
    '/laporan/laba-rugi/pemasar',
    { params },
  )
  return data
}

export async function getLabaRugiPelanggan(
  pemasarId: string,
  params: DateRangeQuery,
): Promise<LabaRugiPelangganResponse> {
  const { data } = await client.get<LabaRugiPelangganResponse>(
    `/laporan/laba-rugi/pemasar/${pemasarId}/pelanggan`,
    { params },
  )
  return data
}

export async function getLabaRugiProdukTerlaris(
  params: DateRangeQuery,
): Promise<ProductMarginResponse> {
  const { data } = await client.get<ProductMarginResponse>(
    '/laporan/laba-rugi/produk-terlaris',
    { params },
  )
  return data
}
