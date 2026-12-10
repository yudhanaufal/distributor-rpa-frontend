<script setup lang="ts">
import { RouterView } from 'vue-router'
</script>

<template>
  <!--
    Shell khusus halaman cetak (nota penjualan/pembelian).
    Tidak memuat sidebar/header agar @media print bersih.
    Konten nota wajib mengikuti guardrail cetak pada AGENTS.md §4.3.
  -->
  <div class="print-shell min-h-screen bg-white text-slate-900">
    <RouterView />
  </div>
</template>
