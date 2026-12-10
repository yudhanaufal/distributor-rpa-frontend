<script setup lang="ts">
import type { Component } from 'vue'
import {
  CheckCircle2,
  Info,
  TriangleAlert,
  X,
  XCircle,
} from '@lucide/vue'
import { useToastStore, type ToastVariant } from '@/stores/toast'

const toast = useToastStore()

const icons: Record<ToastVariant, Component> = {
  success: CheckCircle2,
  error: XCircle,
  warning: TriangleAlert,
  info: Info,
}

const toneClasses: Record<ToastVariant, { border: string; icon: string }> = {
  success: { border: 'border-emerald-200', icon: 'text-emerald-500' },
  error: { border: 'border-rose-200', icon: 'text-rose-500' },
  warning: { border: 'border-amber-200', icon: 'text-amber-500' },
  info: { border: 'border-brand-200', icon: 'text-brand-500' },
}
</script>

<template>
  <div
    class="app-no-print pointer-events-none fixed inset-x-0 top-4 z-[100] flex flex-col items-end px-4 sm:inset-x-auto sm:right-4 sm:w-[380px]"
  >
    <TransitionGroup name="toast" tag="div" class="flex w-full flex-col gap-2">
      <div
        v-for="item in toast.items"
        :key="item.id"
        class="pointer-events-auto flex w-full items-start gap-3 rounded-xl border bg-white p-4 shadow-lg"
        :class="toneClasses[item.variant].border"
        role="alert"
      >
        <component
          :is="icons[item.variant]"
          class="mt-0.5 h-5 w-5 shrink-0"
          :class="toneClasses[item.variant].icon"
        />
        <div class="min-w-0 flex-1">
          <p class="text-sm font-semibold text-slate-900">{{ item.title }}</p>
          <p
            v-if="item.message"
            class="mt-1 whitespace-pre-line break-words text-sm leading-relaxed text-slate-600"
          >
            {{ item.message }}
          </p>
        </div>
        <button
          type="button"
          class="-mr-1 -mt-1 shrink-0 rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          aria-label="Tutup notifikasi"
          @click="toast.dismiss(item.id)"
        >
          <X class="h-4 w-4" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.toast-enter-active,
.toast-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateX(16px);
}

.toast-move {
  transition: transform 0.2s ease;
}
</style>
