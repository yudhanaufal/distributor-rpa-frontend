import { defineStore } from 'pinia'

export type ToastVariant = 'success' | 'error' | 'warning' | 'info'

export interface AppToast {
  id: number
  variant: ToastVariant
  title: string
  message?: string
  duration: number
}

let nextToastId = 1

/**
 * Toast global. Dipakai lintas lapisan (interceptor Axios, form, dll.)
 * sehingga tidak bergantung pada instance komponen.
 */
export const useToastStore = defineStore('toast', {
  state: () => ({
    items: [] as AppToast[],
  }),
  actions: {
    push(
      toast: Omit<AppToast, 'id' | 'duration'> & { duration?: number },
    ): number {
      const id = nextToastId++
      const duration = toast.duration ?? 5000

      this.items.push({
        id,
        variant: toast.variant,
        title: toast.title,
        message: toast.message,
        duration,
      })

      if (duration > 0) {
        window.setTimeout(() => this.dismiss(id), duration)
      }

      return id
    },
    success(title: string, message?: string): number {
      return this.push({ variant: 'success', title, message })
    },
    error(title: string, message?: string, duration = 8000): number {
      return this.push({ variant: 'error', title, message, duration })
    },
    warning(title: string, message?: string): number {
      return this.push({ variant: 'warning', title, message })
    },
    info(title: string, message?: string): number {
      return this.push({ variant: 'info', title, message })
    },
    dismiss(id: number): void {
      const index = this.items.findIndex((item) => item.id === id)
      if (index !== -1) this.items.splice(index, 1)
    },
  },
})
