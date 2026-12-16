import { client } from '../client'
import type { ApiEnvelope } from '../types'
import type {
  OpnameCancelRequest,
  OpnameCreateRequest,
  OpnameDetailData,
  OpnameListQuery,
  OpnameListResponse,
  OpnamePatchItemsRequest,
  OpnameReconcileRequest,
  OpnameReconcileResponse,
} from '../types/stockOpname'

/** GET /stock-opnames */
export async function listStockOpnames(params: OpnameListQuery): Promise<OpnameListResponse> {
  const { data } = await client.get<OpnameListResponse>('/stock-opnames', { params })
  return data
}

/** POST /stock-opnames */
export async function createStockOpname(payload: OpnameCreateRequest): Promise<OpnameDetailData> {
  const { data } = await client.post<ApiEnvelope<OpnameDetailData>>('/stock-opnames', payload)
  return data.data
}

/** GET /stock-opnames/{id} */
export async function getStockOpname(id: string): Promise<OpnameDetailData> {
  const { data } = await client.get<ApiEnvelope<OpnameDetailData>>(`/stock-opnames/${id}`)
  return data.data
}

/** PATCH /stock-opnames/{id}/items */
export async function patchStockOpnameItems(
  id: string,
  payload: OpnamePatchItemsRequest,
): Promise<OpnameDetailData> {
  const { data } = await client.patch<ApiEnvelope<OpnameDetailData>>(
    `/stock-opnames/${id}/items`,
    payload,
  )
  return data.data
}

/** POST /stock-opnames/{id}/reconcile */
export async function reconcileStockOpname(
  id: string,
  payload: OpnameReconcileRequest = {},
): Promise<OpnameReconcileResponse['data']> {
  const { data } = await client.post<OpnameReconcileResponse>(
    `/stock-opnames/${id}/reconcile`,
    payload,
  )
  return data.data
}

/** POST /stock-opnames/{id}/cancel */
export async function cancelStockOpname(
  id: string,
  payload: OpnameCancelRequest,
): Promise<OpnameDetailData> {
  const { data } = await client.post<ApiEnvelope<OpnameDetailData>>(
    `/stock-opnames/${id}/cancel`,
    payload,
  )
  return data.data
}
