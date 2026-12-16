import { defineStore } from 'pinia'
import type { PayablePaymentData, ReceivablePaymentData } from '@/api/types/finance'

/**
 * State pembayaran hutang yang dibuat pada sesi aplikasi.
 * Swagger belum menyediakan endpoint daftar riwayat pembayaran, sehingga
 * pembatalan pembayaran hanya dapat dilakukan untuk payment yang baru dibuat
 * di sesi ini (ID dari response create).
 */
export const useFinanceStore = defineStore('finance', {
  state: () => ({
    payablePayments: [] as PayablePaymentData[],
    receivableAllocations: [] as ReceivablePaymentData[],
    payableAllocations: [] as PayablePaymentData[],
  }),
  actions: {
    upsertByKey<T extends { id: string }>(list: T[], payment: T): void {
      const index = list.findIndex((item) => item.id === payment.id)
      if (index === -1) list.unshift(payment)
      else list[index] = payment
    },
    upsertPayablePayment(payment: PayablePaymentData): void {
      this.upsertByKey(this.payablePayments, payment)
    },
    upsertReceivableAllocation(payment: ReceivablePaymentData): void {
      this.upsertByKey(this.receivableAllocations, payment)
    },
    upsertPayableAllocation(payment: PayablePaymentData): void {
      this.upsertByKey(this.payableAllocations, payment)
    },
  },
})
