<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { Construction } from '@lucide/vue'

const route = useRoute()
const title = computed(() => route.meta.title ?? 'Modul')
</script>

<template>
  <div class="card mx-auto max-w-3xl p-8 text-center sm:p-12">
    <div
      class="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600"
    >
      <Construction class="h-7 w-7" />
    </div>

    <span class="badge mt-5 bg-slate-100 text-slate-600">Scaffold siap dikembangkan</span>

    <h2 class="mt-3 text-lg font-semibold text-slate-900">{{ title }}</h2>
    <p class="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-slate-500">
      Halaman ini sudah terdaftar pada router beserta guard permission-nya, namun
      implementasi antarmuka belum dikerjakan pada tahap ini. Ikuti
      <code class="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-700">
        docs/frontend-vue-guide.md
      </code>
      dan kontrak <code class="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-700">docs/swagger.json</code>
      saat membangun modul ini.
    </p>
  </div>
</template>
