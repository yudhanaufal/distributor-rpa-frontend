import axios, { type InternalAxiosRequestConfig } from 'axios'
import { pinia } from '@/stores'
import { useToastStore } from '@/stores/toast'
import { clearAuthStorage, readAccessToken } from '@/utils/storage'
import { emitUnauthorized } from './events'
import { ApiError, normalizeApiError } from './errors'

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1'

/**
 * Instance Axios tunggal untuk seluruh modul API.
 *
 * Request  : menyisipkan header `Authorization: Bearer <token>`.
 * Response : menormalkan error, membaca `X-Request-ID`, lalu:
 *   - 401 -> hapus sesi + arahkan ke /login (kecuali request login itu sendiri)
 *   - 403 / 422 -> tampilkan pesan dari backend
 *   - 5xx -> tampilkan notifikasi + Kode Referensi (request_id) untuk Log Management
 */
export const client = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30_000,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
})

client.interceptors.request.use((config) => {
  const token = readAccessToken()
  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`)
  }
  return config
})

function isLoginRequest(config?: InternalAxiosRequestConfig): boolean {
  const url = config?.url ?? ''
  return url.endsWith('/auth/login')
}

function logServerError(error: ApiError, config?: InternalAxiosRequestConfig): void {
  // Logging terstruktur untuk developer; request_id memudahkan pencarian di Log Management.
  console.error('[api:error]', {
    status: error.status,
    code: error.code,
    requestId: error.requestId,
    method: config?.method?.toUpperCase(),
    url: config?.url,
    message: error.message,
  })
}

function reportApiError(
  error: ApiError,
  config?: InternalAxiosRequestConfig,
): void {
  const toast = useToastStore(pinia)

  if (error.isNetworkError) {
    toast.error('Koneksi gagal', error.message)
    return
  }

  if (error.status === 401) {
    // Login yang salah bukan sesi kedaluwarsa — biarkan form menampilkan pesannya.
    if (isLoginRequest(config)) return

    clearAuthStorage()
    toast.error('Sesi berakhir', 'Silakan masuk kembali untuk melanjutkan.')
    emitUnauthorized({ requestId: error.requestId, message: error.message })
    return
  }

  if (error.status === 403) {
    toast.error('Akses ditolak', error.message)
    return
  }

  if (error.status === 422) {
    toast.error('Data tidak valid', error.message)
    return
  }

  if (error.status >= 500) {
    logServerError(error, config)
    toast.error(
      'Terjadi kesalahan pada server',
      `${error.message}\nKode Referensi: ${error.requestId ?? 'tidak tersedia'}`,
      10_000,
    )
    return
  }

  if (error.status >= 400) {
    toast.error('Permintaan gagal', error.message)
    return
  }

  toast.error('Terjadi kesalahan', error.message)
}

client.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    const apiError = normalizeApiError(error)
    const config = axios.isAxiosError(error) ? error.config : undefined
    reportApiError(apiError, config)
    return Promise.reject(apiError)
  },
)
