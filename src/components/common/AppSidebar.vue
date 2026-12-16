<script setup lang="ts">
import { computed, type Component } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import {
  ArrowLeftRight,
  BarChart3,
  ChevronRight,
  Database,
  ShieldCheck,
  Snowflake,
  Wallet,
  X,
} from '@lucide/vue'
import { navigationGroups, type NavGroupIcon } from '@/router/navigation'
import { useAuthStore } from '@/stores/auth'

defineProps<{ open: boolean; collapsed?: boolean }>()
const emit = defineEmits<{ close: [] }>()

const auth = useAuthStore()
const route = useRoute()
const appVersion = import.meta.env.VITE_APP_VERSION || '0.1.0'

const groupIcons: Record<NavGroupIcon, Component> = {
  master: Database,
  transaksi: ArrowLeftRight,
  keuangan: Wallet,
  laporan: BarChart3,
  admin: ShieldCheck,
}

/**
 * Menu difilter berdasarkan permission & role. Grup kosong tidak ditampilkan,
 * sehingga role `staff` tidak melihat kelompok Administrasi.
 */
const groups = computed(() =>
  navigationGroups
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) => auth.hasPermission(item.permission) && auth.hasRole(item.roles),
      ),
    }))
    .filter((group) => group.items.length > 0),
)

function isActive(path: string): boolean {
  return route.path === path || route.path.startsWith(`${path}/`)
}
</script>

<template>
  <div
    v-if="open"
    class="fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-sm lg:hidden"
    aria-hidden="true"
    @click="emit('close')"
  />

  <aside
    class="fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-slate-950 text-slate-100 transition-transform duration-200 ease-out"
    :class="[
      open ? 'translate-x-0' : '-translate-x-full',
      collapsed ? 'lg:-translate-x-full' : 'lg:translate-x-0',
    ]"
  >
    <!-- Brand -->
    <div class="flex h-16 shrink-0 items-center gap-3 border-b border-white/10 px-5">
      <div
        class="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-brand-400 to-brand-600 shadow-lg shadow-brand-900/40"
      >
        <Snowflake class="h-5 w-5 text-white" />
      </div>
      <div class="min-w-0 flex-1">
        <p class="truncate text-sm font-bold tracking-wide text-white">CV RPA FROST</p>
        <p class="truncate text-[11px] font-medium uppercase tracking-wider text-slate-400">
          Sistem Distributor
        </p>
      </div>
      <button
        type="button"
        class="rounded-md p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white lg:hidden"
        aria-label="Tutup menu"
        @click="emit('close')"
      >
        <X class="h-5 w-5" />
      </button>
    </div>

    <!-- Navigation -->
    <nav class="flex-1 space-y-6 overflow-y-auto px-3 py-5" aria-label="Menu utama">
      <div v-for="group in groups" :key="group.title">
        <div class="mb-2 flex items-center gap-2 px-3">
          <component :is="groupIcons[group.icon]" class="h-3.5 w-3.5 text-slate-500" />
          <p class="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {{ group.title }}
          </p>
        </div>

        <div class="space-y-0.5">
          <RouterLink
            v-for="item in group.items"
            :key="item.to"
            :to="item.to"
            class="group flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition"
            :class="
              isActive(item.to)
                ? 'bg-white/10 font-semibold text-white'
                : 'font-medium text-slate-300 hover:bg-white/5 hover:text-white'
            "
            :aria-current="isActive(item.to) ? 'page' : undefined"
            @click="emit('close')"
          >
            <span
              class="h-1.5 w-1.5 shrink-0 rounded-full"
              :class="isActive(item.to) ? 'bg-brand-400' : 'bg-slate-600 group-hover:bg-slate-500'"
            />
            <span class="flex-1 truncate">{{ item.label }}</span>
            <ChevronRight v-if="isActive(item.to)" class="h-4 w-4 text-brand-400" />
          </RouterLink>
        </div>
      </div>
    </nav>

    <!-- Footer -->
    <div class="shrink-0 border-t border-white/10 px-5 py-4">
      <p class="text-[11px] font-medium uppercase tracking-wider text-slate-500">
        Versi {{ appVersion }}
      </p>
      <p class="mt-0.5 text-xs text-slate-400">Operasional frozen food</p>
    </div>
  </aside>
</template>
