import { client } from '../client'
import type {
  CentralFundSummaryData,
  CentralFundSummaryResponse,
  CentralMutationActionData,
  CentralMutationActionResponse,
  CentralMutationData,
  CentralMutationDetailResponse,
  CentralMutationListQuery,
  CentralMutationListResponse,
  CreateCentralKeluarRequest,
  CreateCentralKembaliRequest,
  CreateCentralMasukRequest,
  CreateCentralPemberianRequest,
  CreateCentralPinjamRequest,
  CreateSubFundKeluarRequest,
  CreateSubFundRequest,
  ReverseCentralMutationRequest,
  SubFundData,
  SubFundDetailData,
  SubFundDetailResponse,
  SubFundListQuery,
  SubFundListResponse,
  SubFundMutationListQuery,
  SubFundMutationListResponse,
  SubFundResponse,
  UpdateSubFundRequest,
} from '../types/centralFund'

// ---------------------------------------------------------------------------
// Bank Utama / Mutasi Pusat
// ---------------------------------------------------------------------------

/** GET /mutasi-pusat/ringkasan */
export async function getCentralFundSummary(): Promise<CentralFundSummaryData> {
  const { data } = await client.get<CentralFundSummaryResponse>(
    '/mutasi-pusat/ringkasan',
  )
  return data.data
}

/** GET /mutasi-pusat */
export async function listCentralMutations(
  params: CentralMutationListQuery,
): Promise<CentralMutationListResponse> {
  const { data } = await client.get<CentralMutationListResponse>('/mutasi-pusat', {
    params,
  })
  return data
}

/** GET /mutasi-pusat/{id} */
export async function getCentralMutation(id: string): Promise<CentralMutationData> {
  const { data } = await client.get<CentralMutationDetailResponse>(
    `/mutasi-pusat/${id}`,
  )
  return data.data
}

/** POST /mutasi-pusat/masuk */
export async function createCentralMasuk(
  payload: CreateCentralMasukRequest,
): Promise<CentralMutationActionData> {
  const { data } = await client.post<CentralMutationActionResponse>(
    '/mutasi-pusat/masuk',
    payload,
  )
  return data.data
}

/** POST /mutasi-pusat/keluar */
export async function createCentralKeluar(
  payload: CreateCentralKeluarRequest,
): Promise<CentralMutationActionData> {
  const { data } = await client.post<CentralMutationActionResponse>(
    '/mutasi-pusat/keluar',
    payload,
  )
  return data.data
}

/** POST /mutasi-pusat/pemberian */
export async function createCentralPemberian(
  payload: CreateCentralPemberianRequest,
): Promise<CentralMutationActionData> {
  const { data } = await client.post<CentralMutationActionResponse>(
    '/mutasi-pusat/pemberian',
    payload,
  )
  return data.data
}

/** POST /mutasi-pusat/pinjaman */
export async function createCentralPinjam(
  payload: CreateCentralPinjamRequest,
): Promise<CentralMutationActionData> {
  const { data } = await client.post<CentralMutationActionResponse>(
    '/mutasi-pusat/pinjaman',
    payload,
  )
  return data.data
}

/** POST /mutasi-pusat/pinjaman/{id}/kembali */
export async function createCentralKembali(
  id: string,
  payload: CreateCentralKembaliRequest,
): Promise<CentralMutationActionData> {
  const { data } = await client.post<CentralMutationActionResponse>(
    `/mutasi-pusat/pinjaman/${id}/kembali`,
    payload,
  )
  return data.data
}

/** POST /mutasi-pusat/{id}/pembalikan */
export async function reverseCentralMutation(
  id: string,
  payload: ReverseCentralMutationRequest,
): Promise<CentralMutationActionData> {
  const { data } = await client.post<CentralMutationActionResponse>(
    `/mutasi-pusat/${id}/pembalikan`,
    payload,
  )
  return data.data
}

// ---------------------------------------------------------------------------
// Master Sub-Dana
// ---------------------------------------------------------------------------

/** GET /sub-dana */
export async function listSubFunds(params: SubFundListQuery = {}): Promise<SubFundListResponse> {
  const { data } = await client.get<SubFundListResponse>('/sub-dana', { params })
  return data
}

/** GET /sub-dana/{id} */
export async function getSubFund(id: string): Promise<SubFundDetailData> {
  const { data } = await client.get<SubFundDetailResponse>(`/sub-dana/${id}`)
  return data.data
}

/** POST /sub-dana */
export async function createSubFund(payload: CreateSubFundRequest): Promise<SubFundData> {
  const { data } = await client.post<SubFundResponse>('/sub-dana', payload)
  return data.data
}

/** PATCH /sub-dana/{id} */
export async function updateSubFund(
  id: string,
  payload: UpdateSubFundRequest,
): Promise<SubFundData> {
  const { data } = await client.patch<SubFundResponse>(`/sub-dana/${id}`, payload)
  return data.data
}

/** POST /sub-dana/{id}/keluar */
export async function createSubFundKeluar(
  id: string,
  payload: CreateSubFundKeluarRequest,
): Promise<CentralMutationActionData> {
  const { data } = await client.post<CentralMutationActionResponse>(
    `/sub-dana/${id}/keluar`,
    payload,
  )
  return data.data
}

/** GET /sub-dana/{id}/mutasi */
export async function listSubFundMutations(
  id: string,
  params: SubFundMutationListQuery,
): Promise<SubFundMutationListResponse> {
  const { data } = await client.get<SubFundMutationListResponse>(
    `/sub-dana/${id}/mutasi`,
    { params },
  )
  return data
}
