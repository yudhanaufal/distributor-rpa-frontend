<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { ArrowLeft, MapPinOff } from '@lucide/vue'
</script>

<template>
  <div class="mx-auto flex max-w-lg flex-col items-center py-16 text-center">
    <div
      class="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-500"
    >
      <MapPinOff class="h-8 w-8" />
    </div>
    <p class="mt-6 text-sm font-semibold uppercase tracking-widest text-slate-400">404</p>
    <h2 class="mt-1 text-xl font-bold text-slate-900">Halaman tidak ditemukan</h2>
    <p class="mt-2 text-sm leading-relaxed text-slate-500">
      Alamat yang Anda buka tidak tersedia atau sudah dipindahkan.
    </p>
    <RouterLink to="/" class="btn btn-primary mt-6">
      <ArrowLeft class="h-4 w-4" />
      Kembali ke Dashboard
    </RouterLink>
  </div>
</template>
