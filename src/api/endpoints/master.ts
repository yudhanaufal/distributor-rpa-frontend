import { client } from '../client'
import type { ApiEnvelope } from '../types'
import { filenameFromContentDisposition, type DownloadedFile } from '@/utils/download'
import type {
  ImportSummary,
  CashSource,
  CashSourceCreateRequest,
  CashSourceListQuery,
  CashSourceUpdateRequest,
  Customer,
  CustomerCreateRequest,
  CustomerListQuery,
  CustomerUpdateRequest,
  Item,
  ItemCreateRequest,
  ItemListQuery,
  ItemUpdateRequest,
  Marketer,
  MarketerCreateRequest,
  MarketerListQuery,
  MarketerUpdateRequest,
  MasterPost,
  PaginatedResponse,
  PostCreateRequest,
  PostListQuery,
  PostUpdateRequest,
  Supplier,
  SupplierCreateRequest,
  SupplierListQuery,
  SupplierUpdateRequest,
} from '../types/master'

// ---------------------------------------------------------------------------
// Barang
// ---------------------------------------------------------------------------

export async function listItems(params: ItemListQuery): Promise<PaginatedResponse<Item>> {
  const { data } = await client.get<PaginatedResponse<Item>>('/masters/items', { params })
  return data
}

export async function createItem(payload: ItemCreateRequest): Promise<Item> {
  const { data } = await client.post<ApiEnvelope<Item>>('/masters/items', payload)
  return data.data
}

export async function getItem(id: string): Promise<Item> {
  const { data } = await client.get<ApiEnvelope<Item>>(`/masters/items/${id}`)
  return data.data
}

export async function updateItem(id: string, payload: ItemUpdateRequest): Promise<Item> {
  const { data } = await client.patch<ApiEnvelope<Item>>(`/masters/items/${id}`, payload)
  return data.data
}

// ---------------------------------------------------------------------------
// Supplier
// ---------------------------------------------------------------------------

export async function listSuppliers(
  params: SupplierListQuery,
): Promise<PaginatedResponse<Supplier>> {
  const { data } = await client.get<PaginatedResponse<Supplier>>('/masters/suppliers', {
    params,
  })
  return data
}

export async function createSupplier(payload: SupplierCreateRequest): Promise<Supplier> {
  const { data } = await client.post<ApiEnvelope<Supplier>>('/masters/suppliers', payload)
  return data.data
}

export async function updateSupplier(
  id: string,
  payload: SupplierUpdateRequest,
): Promise<Supplier> {
  const { data } = await client.patch<ApiEnvelope<Supplier>>(
    `/masters/suppliers/${id}`,
    payload,
  )
  return data.data
}

// ---------------------------------------------------------------------------
// Pelanggan
// ---------------------------------------------------------------------------

export async function listCustomers(
  params: CustomerListQuery,
): Promise<PaginatedResponse<Customer>> {
  const { data } = await client.get<PaginatedResponse<Customer>>('/masters/customers', {
    params,
  })
  return data
}

export async function createCustomer(payload: CustomerCreateRequest): Promise<Customer> {
  const { data } = await client.post<ApiEnvelope<Customer>>('/masters/customers', payload)
  return data.data
}

export async function getCustomer(id: string): Promise<Customer> {
  const { data } = await client.get<ApiEnvelope<Customer>>(`/masters/customers/${id}`)
  return data.data
}

export async function updateCustomer(
  id: string,
  payload: CustomerUpdateRequest,
): Promise<Customer> {
  const { data } = await client.patch<ApiEnvelope<Customer>>(
    `/masters/customers/${id}`,
    payload,
  )
  return data.data
}

// ---------------------------------------------------------------------------
// Pemasar
// ---------------------------------------------------------------------------

export async function listMarketers(
  params: MarketerListQuery,
): Promise<PaginatedResponse<Marketer>> {
  const { data } = await client.get<PaginatedResponse<Marketer>>('/masters/marketers', {
    params,
  })
  return data
}

export async function createMarketer(payload: MarketerCreateRequest): Promise<Marketer> {
  const { data } = await client.post<ApiEnvelope<Marketer>>('/masters/marketers', payload)
  return data.data
}

export async function updateMarketer(
  id: string,
  payload: MarketerUpdateRequest,
): Promise<Marketer> {
  const { data } = await client.patch<ApiEnvelope<Marketer>>(
    `/masters/marketers/${id}`,
    payload,
  )
  return data.data
}

// ---------------------------------------------------------------------------
// Master Pos
// ---------------------------------------------------------------------------

export async function listPosts(params: PostListQuery): Promise<PaginatedResponse<MasterPost>> {
  const { data } = await client.get<PaginatedResponse<MasterPost>>('/masters/posts', {
    params,
  })
  return data
}

export async function createPost(payload: PostCreateRequest): Promise<MasterPost> {
  const { data } = await client.post<ApiEnvelope<MasterPost>>('/masters/posts', payload)
  return data.data
}

export async function updatePost(
  id: string,
  payload: PostUpdateRequest,
): Promise<MasterPost> {
  const { data } = await client.patch<ApiEnvelope<MasterPost>>(
    `/masters/posts/${id}`,
    payload,
  )
  return data.data
}

// ---------------------------------------------------------------------------
// Sumber Uang
// ---------------------------------------------------------------------------

export async function listCashSources(
  params: CashSourceListQuery,
): Promise<PaginatedResponse<CashSource>> {
  const { data } = await client.get<PaginatedResponse<CashSource>>(
    '/masters/cash-sources',
    { params },
  )
  return data
}

export async function createCashSource(
  payload: CashSourceCreateRequest,
): Promise<CashSource> {
  const { data } = await client.post<ApiEnvelope<CashSource>>(
    '/masters/cash-sources',
    payload,
  )
  return data.data
}

export async function updateCashSource(
  id: string,
  payload: CashSourceUpdateRequest,
): Promise<CashSource> {
  const { data } = await client.patch<ApiEnvelope<CashSource>>(
    `/masters/cash-sources/${id}`,
    payload,
  )
  return data.data
}


// ---------------------------------------------------------------------------
// Import / Export Excel master
// ---------------------------------------------------------------------------

async function downloadExcel(url: string, fallbackName: string): Promise<DownloadedFile> {
  const response = await client.get<Blob>(url, { responseType: 'blob' })
  return {
    blob: response.data,
    filename: filenameFromContentDisposition(
      response.headers?.['content-disposition'] as string | undefined,
      fallbackName,
    ),
  }
}

export function downloadItemsImportTemplate(): Promise<DownloadedFile> {
  return downloadExcel('/masters/items/import-template', 'template-import-barang.xlsx')
}

export async function importItems(file: File, preview = false): Promise<ImportSummary> {
  const formData = new FormData()
  formData.append('file', file)
  const { data } = await client.post<ApiEnvelope<ImportSummary>>(
    '/masters/items/import',
    formData,
    {
      params: preview ? { preview: true } : undefined,
      headers: { 'Content-Type': 'multipart/form-data' },
    },
  )
  return data.data
}

export function downloadCustomersImportTemplate(): Promise<DownloadedFile> {
  return downloadExcel('/masters/customers/import-template', 'template-import-pelanggan.xlsx')
}

export function exportCustomersExcel(): Promise<DownloadedFile> {
  return downloadExcel('/masters/customers/export', 'data-pelanggan.xlsx')
}

export async function importCustomers(file: File, preview = false): Promise<ImportSummary> {
  const formData = new FormData()
  formData.append('file', file)
  const { data } = await client.post<ApiEnvelope<ImportSummary>>(
    '/masters/customers/import',
    formData,
    {
      params: preview ? { preview: true } : undefined,
      headers: { 'Content-Type': 'multipart/form-data' },
    },
  )
  return data.data
}
