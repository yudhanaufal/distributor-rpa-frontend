import { client } from '../client'
import type {
  AddPlacementRequest,
  CreateInventoryItemData,
  CreateInventoryItemRequest,
  CreateInventoryItemResponse,
  InstallmentActionData,
  InstallmentActionResponse,
  InventoryItemData,
  InventoryItemDetailData,
  InventoryItemDetailResponse,
  InventoryItemListResponse,
  InventoryListQuery,
  PayInstallmentRequest,
  PlacementActionData,
  PlacementResponse,
  ReverseInstallmentRequest,
} from '../types/asset'

/** GET /inventaris */
export async function listInventoryItems(
  params: InventoryListQuery,
): Promise<InventoryItemListResponse> {
  const { data } = await client.get<InventoryItemListResponse>('/inventaris', { params })
  return data
}

/** GET /inventaris/{id} */
export async function getInventoryItem(id: string): Promise<InventoryItemDetailData> {
  const { data } = await client.get<InventoryItemDetailResponse>(`/inventaris/${id}`)
  return data.data
}

/** POST /inventaris */
export async function createInventoryItem(
  payload: CreateInventoryItemRequest,
): Promise<CreateInventoryItemData> {
  const { data } = await client.post<CreateInventoryItemResponse>('/inventaris', payload)
  return data.data
}

/** POST /inventaris/{id}/penempatan */
export async function addInventoryPlacement(
  id: string,
  payload: AddPlacementRequest,
): Promise<PlacementActionData> {
  const { data } = await client.post<PlacementResponse>(
    `/inventaris/${id}/penempatan`,
    payload,
  )
  return data.data
}

/** POST /inventaris/{id}/angsuran */
export async function payInventoryInstallment(
  id: string,
  payload: PayInstallmentRequest,
): Promise<InstallmentActionData> {
  const { data } = await client.post<InstallmentActionResponse>(
    `/inventaris/${id}/angsuran`,
    payload,
  )
  return data.data
}

/** POST /inventaris/angsuran/{id}/pembalikan */
export async function reverseInventoryInstallment(
  id: string,
  payload: ReverseInstallmentRequest,
): Promise<InstallmentActionData> {
  const { data } = await client.post<InstallmentActionResponse>(
    `/inventaris/angsuran/${id}/pembalikan`,
    payload,
  )
  return data.data
}

export type {
  InventoryItemData,
  InventoryItemDetailData,
  CreateInventoryItemData,
  PlacementActionData,
  InstallmentActionData,
}
