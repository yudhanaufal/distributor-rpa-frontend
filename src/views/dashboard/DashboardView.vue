<script setup lang="ts">
import { computed, type Component } from 'vue'
import { RouterLink } from 'vue-router'
import {
  ArrowUpRight,
  ArrowLeftRight,
  BarChart3,
  Database,
  ShieldCheck,
  Snowflake,
  Wallet,
} from '@lucide/vue'
import { navigationGroups, type NavGroupIcon } from '@/router/navigation'
import { useAuthStore } from '@/stores/auth'
import type { UserRole } from '@/api/types'

const auth = useAuthStore()

const roleLabels: Record<UserRole, string> = {
  owner: 'Owner',
  manajer: 'Manajer',
  admin: 'Admin',
  staff: 'Staff',
}

const groupIcons: Record<NavGroupIcon, Component> = {
  master: Database,
  transaksi: ArrowLeftRight,
  keuangan: Wallet,
  laporan: BarChart3,
  admin: ShieldCheck,
}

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

const firstName = computed(() => auth.user?.name?.trim().split(/\s+/)[0] ?? 'Pengguna')

const greeting = computed(() => {
  const hour = new Date().getHours()
  if (hour < 11) return 'Selamat pagi'
  if (hour < 15) return 'Selamat siang'
  if (hour < 18) return 'Selamat sore'
  return 'Selamat malam'
})

const roleLabel = computed(() => (auth.role ? roleLabels[auth.role] : 'Pengguna'))
</script>

<template>
  <div class="space-y-6">
    <section
      class="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-950 via-brand-950 to-brand-800 px-6 py-8 text-white shadow-lg sm:px-8"
    >
      <Snowflake
        class="pointer-events-none absolute -right-6 -top-6 h-40 w-40 text-white/5"
        aria-hidden="true"
      />
      <div
        class="pointer-events-none absolute -bottom-24 right-24 h-56 w-56 rounded-full bg-brand-500/20 blur-3xl"
        aria-hidden="true"
      />

      <div class="relative">
        <p class="text-sm font-medium text-brand-200">
          {{ greeting }}, {{ roleLabel }}
        </p>
        <h2 class="mt-1 text-2xl font-bold sm:text-3xl">{{ firstName }}</h2>
        <p class="mt-3 max-w-xl text-sm leading-relaxed text-slate-300">
          Pilih modul operasional di bawah ini. Menu yang tampil sudah disesuaikan
          dengan role dan permission akun Anda.
        </p>
      </div>
    </section>

    <div v-if="groups.length" class="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      <section v-for="group in groups" :key="group.title" class="card flex flex-col p-5">
        <div class="flex items-center gap-2.5">
          <div class="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100">
            <component :is="groupIcons[group.icon]" class="h-4 w-4 text-slate-600" />
          </div>
          <h3 class="text-sm font-semibold text-slate-900">{{ group.title }}</h3>
        </div>

        <ul class="mt-4 flex-1 space-y-0.5">
          <li v-for="item in group.items" :key="item.to">
            <RouterLink
              :to="item.to"
              class="group flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-slate-600 transition hover:bg-slate-50 hover:text-brand-700"
            >
              <span class="flex-1 truncate">{{ item.label }}</span>
              <ArrowUpRight
                class="h-3.5 w-3.5 shrink-0 text-slate-300 transition group-hover:text-brand-500"
              />
            </RouterLink>
          </li>
        </ul>
      </section>
    </div>

    <div v-else class="card p-8 text-center">
      <h3 class="text-sm font-semibold text-slate-900">Belum ada modul yang tersedia</h3>
      <p class="mt-1 text-sm text-slate-500">
        Akun Anda belum memiliki permission apa pun. Hubungi owner untuk pengaturan akses.
      </p>
    </div>
  </div>
</template>
