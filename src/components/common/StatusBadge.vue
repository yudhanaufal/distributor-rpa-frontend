<script setup lang="ts">
withDefaults(
  defineProps<{
    active: boolean
    activeLabel?: string
    inactiveLabel?: string
  }>(),
  {
    activeLabel: 'Aktif',
    inactiveLabel: 'Nonaktif',
  },
)
</script>

<template>
  <span
    class="badge ring-1 ring-inset"
    :class="
      active
        ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
        : 'bg-slate-100 text-slate-500 ring-slate-200'
    "
  >
    <span
      class="h-1.5 w-1.5 rounded-full"
      :class="active ? 'bg-emerald-500' : 'bg-slate-400'"
    />
    {{ active ? activeLabel : inactiveLabel }}
  </span>
</template>
