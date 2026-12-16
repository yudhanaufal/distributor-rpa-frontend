import { client } from '../client'
import type { ApiEnvelope } from '../types'
import type {
  ActiveReceivablesData,
  CancelPayablePaymentRequest,
  CashFlowListResponse,
  CashFlowQuery,
  CashTransferData,
  CreateCashTransferRequest,
  CreatePayablePaymentRequest,
  CreatePayableSaldoAllocationRequest,
  CreatePosTransactionRequest,
  CreateReceivablePaymentRequest,
  CreateReceivableSaldoAllocationRequest,
  CustomerCreditListResponse,
  PayableBill,
  PayablePaymentData,
  PosTransactionData,
  ReceivablePaymentData,
  SupplierCreditListResponse,
} from '../types/finance'

// ---------------------------------------------------------------------------
// Piutang
// ---------------------------------------------------------------------------

export async function getActiveReceivables(
  pelangganId: string,
): Promise<ActiveReceivablesData> {
  const { data } = await client.get<ApiEnvelope<ActiveReceivablesData>>(
    `/keuangan/piutang/pelanggan/${pelangganId}/tagihan-aktif`,
  )
  return data.data
}

export async function createReceivablePayment(
  payload: CreateReceivablePaymentRequest,
): Promise<ReceivablePaymentData> {
  const { data } = await client.post<ApiEnvelope<ReceivablePaymentData>>(
    '/keuangan/piutang/bayar',
    payload,
  )
  return data.data
}

export async function createReceivableSaldoAllocation(
  payload: CreateReceivableSaldoAllocationRequest,
): Promise<ReceivablePaymentData> {
  const { data } = await client.post<ApiEnvelope<ReceivablePaymentData>>(
    '/keuangan/piutang/alokasi-saldo',
    payload,
  )
  return data.data
}

export async function updateReceivableSaldoAllocation(
  id: string,
  payload: CreateReceivableSaldoAllocationRequest,
): Promise<ReceivablePaymentData> {
  const { data } = await client.put<ApiEnvelope<ReceivablePaymentData>>(
    `/keuangan/piutang/alokasi-saldo/${id}`,
    payload,
  )
  return data.data
}

// ---------------------------------------------------------------------------
// Hutang
// ---------------------------------------------------------------------------

export async function getActivePayables(supplierId: string): Promise<PayableBill[]> {
  const { data } = await client.get<ApiEnvelope<PayableBill[]>>(
    `/keuangan/hutang/supplier/${supplierId}/tagihan-aktif`,
  )
  return data.data
}

export async function createPayablePayment(
  payload: CreatePayablePaymentRequest,
): Promise<PayablePaymentData> {
  const { data } = await client.post<ApiEnvelope<PayablePaymentData>>(
    '/keuangan/hutang/bayar',
    payload,
  )
  return data.data
}

export async function cancelPayablePayment(
  id: string,
  payload: CancelPayablePaymentRequest,
): Promise<PayablePaymentData> {
  const { data } = await client.post<ApiEnvelope<PayablePaymentData>>(
    `/keuangan/hutang/pembayaran/${id}/cancel`,
    payload,
  )
  return data.data
}

export async function createPayableSaldoAllocation(
  payload: CreatePayableSaldoAllocationRequest,
): Promise<PayablePaymentData> {
  const { data } = await client.post<ApiEnvelope<PayablePaymentData>>(
    '/keuangan/hutang/alokasi-saldo',
    payload,
  )
  return data.data
}

export async function updatePayableSaldoAllocation(
  id: string,
  payload: CreatePayableSaldoAllocationRequest,
): Promise<PayablePaymentData> {
  const { data } = await client.put<ApiEnvelope<PayablePaymentData>>(
    `/keuangan/hutang/alokasi-saldo/${id}`,
    payload,
  )
  return data.data
}

// ---------------------------------------------------------------------------
// Saldo lebih / deposit
// ---------------------------------------------------------------------------

export async function getCustomerCredits(
  pelangganId?: string,
): Promise<CustomerCreditListResponse> {
  const { data } = await client.get<CustomerCreditListResponse>(
    '/keuangan/saldo-lebih/piutang',
    { params: pelangganId ? { pelanggan_id: pelangganId } : undefined },
  )
  return data
}

export async function getSupplierCredits(
  supplierId?: string,
): Promise<SupplierCreditListResponse> {
  const { data } = await client.get<SupplierCreditListResponse>(
    '/keuangan/saldo-lebih/hutang',
    { params: supplierId ? { supplier_id: supplierId } : undefined },
  )
  return data
}

// ---------------------------------------------------------------------------
// Pos transaksi
// ---------------------------------------------------------------------------

export async function createPosTransaction(
  payload: CreatePosTransactionRequest,
): Promise<PosTransactionData> {
  const { data } = await client.post<ApiEnvelope<PosTransactionData>>(
    '/keuangan/pos-transaksi',
    payload,
  )
  return data.data
}

// ---------------------------------------------------------------------------
// Mutasi antar sumber uang
// ---------------------------------------------------------------------------

export async function createCashTransfer(
  payload: CreateCashTransferRequest,
): Promise<CashTransferData> {
  const { data } = await client.post<ApiEnvelope<CashTransferData>>(
    '/keuangan/mutasi-sumber-uang',
    payload,
  )
  return data.data
}

// ---------------------------------------------------------------------------
// Arus kas
// ---------------------------------------------------------------------------

export async function getCashFlow(params: CashFlowQuery): Promise<CashFlowListResponse> {
  const { data } = await client.get<CashFlowListResponse>('/keuangan/arus-kas', {
    params,
  })
  return data
}
