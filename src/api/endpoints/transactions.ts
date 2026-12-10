import { client } from '../client'
import type { ApiEnvelope } from '../types'
import type { PaginatedResponse } from '../types/master'
import type {
  AvailabilityData,
  CustomerReturn,
  CustomerReturnCreateRequest,
  CustomerReturnListQuery,
  GoodsInCancelRequest,
  GoodsInCreateRequest,
  GoodsInDetail,
  GoodsInListQuery,
  GoodsInListResponse,
  LastPurchasesResponse,
  PriceHistoryResponse,
  SaleCancelRequest,
  SaleCreateRequest,
  SaleDetail,
  SaleListQuery,
  SaleListItem,
  SalePrintData,
  SaleUpdateRequest,
  SupplierReturn,
  SupplierReturnCreateRequest,
  SupplierReturnListQuery,
} from '../types/transactions'

// ---------------------------------------------------------------------------
// Barang Masuk
// ---------------------------------------------------------------------------

export async function listGoodsIn(params: GoodsInListQuery): Promise<GoodsInListResponse> {
  const { data } = await client.get<GoodsInListResponse>('/transactions/goods-in', { params })
  return data
}

export async function createGoodsIn(payload: GoodsInCreateRequest): Promise<GoodsInDetail> {
  const { data } = await client.post<ApiEnvelope<GoodsInDetail>>(
    '/transactions/goods-in',
    payload,
  )
  return data.data
}

export async function getGoodsIn(id: string): Promise<GoodsInDetail> {
  const { data } = await client.get<ApiEnvelope<GoodsInDetail>>(
    `/transactions/goods-in/${id}`,
  )
  return data.data
}

export async function cancelGoodsIn(
  id: string,
  payload: GoodsInCancelRequest,
): Promise<GoodsInDetail> {
  const { data } = await client.post<ApiEnvelope<GoodsInDetail>>(
    `/transactions/goods-in/${id}/cancel`,
    payload,
  )
  return data.data
}

export async function listLastPurchases(params: {
  supplier_id: string
  item_id?: string
  limit?: number
}): Promise<LastPurchasesResponse> {
  const { data } = await client.get<LastPurchasesResponse>(
    '/transactions/goods-in/last-purchases',
    { params },
  )
  return data
}

// ---------------------------------------------------------------------------
// Barang Keluar (penjualan)
// ---------------------------------------------------------------------------

export async function listSales(
  params: SaleListQuery,
): Promise<PaginatedResponse<SaleListItem>> {
  const { data } = await client.get<PaginatedResponse<SaleListItem>>('/penjualan', {
    params,
  })
  return data
}

export async function createSale(payload: SaleCreateRequest): Promise<SaleDetail> {
  const { data } = await client.post<ApiEnvelope<SaleDetail>>('/penjualan', payload)
  return data.data
}

export async function updateSale(
  id: string,
  payload: SaleUpdateRequest,
): Promise<SaleDetail> {
  const { data } = await client.put<ApiEnvelope<SaleDetail>>(`/penjualan/${id}`, payload)
  return data.data
}

export async function getSale(id: string): Promise<SaleDetail> {
  const { data } = await client.get<ApiEnvelope<SaleDetail>>(`/penjualan/${id}`)
  return data.data
}

export async function finishSale(id: string): Promise<SaleDetail> {
  const { data } = await client.post<ApiEnvelope<SaleDetail>>(`/penjualan/${id}/finish`)
  return data.data
}

export async function cancelSale(
  id: string,
  payload: SaleCancelRequest,
): Promise<SaleDetail> {
  const { data } = await client.post<ApiEnvelope<SaleDetail>>(
    `/penjualan/${id}/cancel`,
    payload,
  )
  return data.data
}

export async function getSalePrint(id: string): Promise<SalePrintData> {
  const { data } = await client.get<ApiEnvelope<SalePrintData>>(`/penjualan/${id}/print`)
  return data.data
}

export async function getCustomerPriceHistory(
  pelangganId: string,
  params: { page?: number; limit?: number } = {},
): Promise<PriceHistoryResponse> {
  const { data } = await client.get<PriceHistoryResponse>(
    `/penjualan/pelanggan/${pelangganId}/riwayat-harga`,
    { params },
  )
  return data
}

export async function getItemAvailability(barangId: string): Promise<AvailabilityData> {
  const { data } = await client.get<ApiEnvelope<AvailabilityData>>(
    `/barang/${barangId}/ketersediaan`,
  )
  return data.data
}

// ---------------------------------------------------------------------------
// Retur dari Pelanggan
// ---------------------------------------------------------------------------

export async function listCustomerReturns(
  params: CustomerReturnListQuery,
): Promise<PaginatedResponse<CustomerReturn>> {
  const { data } = await client.get<PaginatedResponse<CustomerReturn>>('/retur/pelanggan', {
    params,
  })
  return data
}

export async function createCustomerReturn(
  payload: CustomerReturnCreateRequest,
): Promise<CustomerReturn> {
  const { data } = await client.post<ApiEnvelope<CustomerReturn>>(
    '/retur/pelanggan',
    payload,
  )
  return data.data
}

export async function getCustomerReturn(id: string): Promise<CustomerReturn> {
  const { data } = await client.get<ApiEnvelope<CustomerReturn>>(`/retur/pelanggan/${id}`)
  return data.data
}

// ---------------------------------------------------------------------------
// Retur ke Supplier
// ---------------------------------------------------------------------------

export async function listSupplierReturns(
  params: SupplierReturnListQuery,
): Promise<PaginatedResponse<SupplierReturn>> {
  const { data } = await client.get<PaginatedResponse<SupplierReturn>>('/retur/supplier', {
    params,
  })
  return data
}

export async function createSupplierReturn(
  payload: SupplierReturnCreateRequest,
): Promise<SupplierReturn> {
  const { data } = await client.post<ApiEnvelope<SupplierReturn>>(
    '/retur/supplier',
    payload,
  )
  return data.data
}

export async function getSupplierReturn(id: string): Promise<SupplierReturn> {
  const { data } = await client.get<ApiEnvelope<SupplierReturn>>(`/retur/supplier/${id}`)
  return data.data
}
