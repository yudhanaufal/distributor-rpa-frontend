import { createPinia } from 'pinia'

/**
 * Instance Pinia tunggal. Diimpor eksplisit oleh interceptor & navigation guard
 * agar store dapat dipakai di luar setup component.
 */
export const pinia = createPinia()
