import { client } from '../client'
import type {
  AuditDetailResponse,
  AuditListQuery,
  AuditListResponse,
  ErrorDetailResponse,
  ErrorListQuery,
  ErrorListResponse,
} from '../types/logs'

export async function listAuditLogs(params: AuditListQuery): Promise<AuditListResponse> {
  const { data } = await client.get<AuditListResponse>('/logs/audit', { params })
  return data
}

export async function getAuditLog(id: string): Promise<AuditDetailResponse> {
  const { data } = await client.get<AuditDetailResponse>(`/logs/audit/${id}`)
  return data
}

export async function listErrorLogs(params: ErrorListQuery): Promise<ErrorListResponse> {
  const { data } = await client.get<ErrorListResponse>('/logs/errors', { params })
  return data
}

export async function getErrorLog(id: string): Promise<ErrorDetailResponse> {
  const { data } = await client.get<ErrorDetailResponse>(`/logs/errors/${id}`)
  return data
}

export async function resolveErrorLog(id: string): Promise<ErrorDetailResponse> {
  const { data } = await client.patch<ErrorDetailResponse>(`/logs/errors/${id}/resolve`)
  return data
}
