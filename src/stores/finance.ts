import { defineStore } from 'pinia'
import type { PayablePaymentData } from '@/api/types/finance'

/**
 * State pembayaran hutang yang dibuat pada sesi aplikasi.
 * Swagger belum menyediakan endpoint daftar riwayat pembayaran, sehingga
 * pembatalan pembayaran hanya dapat dilakukan untuk payment yang baru dibuat
 * di sesi ini (ID dari response create).
 */
export const useFinanceStore = defineStore('finance', {
  state: () => ({
    payablePayments: [] as PayablePaymentData[],
  }),
  actions: {
    upsertPayablePayment(payment: PayablePaymentData): void {
      const index = this.payablePayments.findIndex((item) => item.id === payment.id)
      if (index === -1) {
        this.payablePayments.unshift(payment)
      } else {
        this.payablePayments[index] = payment
      }
    },
  },
})
