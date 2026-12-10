<script setup lang="ts">
import { computed } from 'vue'
import type { GoodsInStatus, SaleStatus } from '@/api/types/transactions'

const props = defineProps<{
  status: GoodsInStatus | SaleStatus
}>()

const config = computed(() => {
  switch (props.status) {
    case 'FINAL':
      return { label: 'Final', classes: 'bg-emerald-50 text-emerald-700 ring-emerald-200', dot: 'bg-emerald-500' }
    case 'SEMENTARA':
      return { label: 'Sementara', classes: 'bg-amber-50 text-amber-700 ring-amber-200', dot: 'bg-amber-500' }
    case 'ACTIVE':
      return { label: 'Aktif', classes: 'bg-emerald-50 text-emerald-700 ring-emerald-200', dot: 'bg-emerald-500' }
    case 'CANCELLED':
      return { label: 'Dibatalkan', classes: 'bg-rose-50 text-rose-700 ring-rose-200', dot: 'bg-rose-500' }
    case 'DIBATALKAN':
      return { label: 'Dibatalkan', classes: 'bg-rose-50 text-rose-700 ring-rose-200', dot: 'bg-rose-500' }
    default:
      return { label: props.status, classes: 'bg-slate-100 text-slate-600 ring-slate-200', dot: 'bg-slate-400' }
  }
})
</script>

<template>
  <span class="badge ring-1 ring-inset" :class="config.classes">
    <span class="h-1.5 w-1.5 rounded-full" :class="config.dot" />
    {{ config.label }}
  </span>
</template>
