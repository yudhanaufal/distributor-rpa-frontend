import axios from 'axios'
import type { ApiErrorEnvelope } from './types'

export interface ApiErrorOptions {
  status: number
  code: string
  requestId: string | null
  isNetworkError: boolean
}

/**
 * Error API ternormalisasi. Semua kegagalan request (HTTP maupun jaringan)
 * dikonversi ke kelas ini oleh interceptor `src/api/client.ts`.
 */
export class ApiError extends Error implements ApiErrorOptions {
  readonly status: number
  readonly code: string
  readonly requestId: string | null
  readonly isNetworkError: boolean

  constructor(message: string, options: ApiErrorOptions) {
    super(message)
    this.name = 'ApiError'
    this.status = options.status
    this.code = options.code
    this.requestId = options.requestId
    this.isNetworkError = options.isNetworkError
  }
}

function readHeader(headers: unknown, name: string): string | null {
  if (!headers) return null

  const candidate = headers as {
    get?: (headerName: string) => unknown
    [key: string]: unknown
  }

  if (typeof candidate.get === 'function') {
    const value = candidate.get(name)
    if (typeof value === 'string' && value.length > 0) return value
  }

  const raw = candidate[name] ?? candidate[name.toLowerCase()]
  if (Array.isArray(raw)) return typeof raw[0] === 'string' ? raw[0] : null
  return typeof raw === 'string' && raw.length > 0 ? raw : null
}

/**
 * Mengubah AxiosError menjadi ApiError. Membaca `X-Request-ID` dari header
 * (utama) atau `request_id` pada body JSON (fallback), sesuai AGENTS.md §4.7.
 */
export function normalizeApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error

  if (!axios.isAxiosError(error)) {
    return new ApiError(
      error instanceof Error ? error.message : 'Terjadi kesalahan yang tidak terduga.',
      {
        status: 0,
        code: 'UNKNOWN_ERROR',
        requestId: null,
        isNetworkError: false,
      },
    )
  }

  const response = error.response

  if (!response) {
    const timedOut = error.code === 'ECONNABORTED'
    return new ApiError(
      timedOut
        ? 'Waktu permintaan habis. Silakan coba lagi.'
        : 'Tidak dapat terhubung ke server. Periksa koneksi jaringan Anda.',
      {
        status: 0,
        code: error.code ?? 'NETWORK_ERROR',
        requestId: null,
        isNetworkError: true,
      },
    )
  }

  const body = response.data as Partial<ApiErrorEnvelope> | undefined
  const requestId =
    readHeader(response.headers, 'x-request-id') ?? body?.request_id ?? null
  const code = body?.error?.code ?? `HTTP_${response.status}`
  const message =
    body?.error?.message ?? response.statusText ?? 'Terjadi kesalahan pada permintaan.'

  return new ApiError(message, {
    status: response.status,
    code,
    requestId,
    isNetworkError: false,
  })
}
