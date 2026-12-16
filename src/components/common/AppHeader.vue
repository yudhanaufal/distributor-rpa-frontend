<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Loader2, LogOut, Menu } from '@lucide/vue'
import { navigationGroups } from '@/router/navigation'
import { useAuthStore } from '@/stores/auth'
import type { UserRole } from '@/api/types'

defineProps<{ sidebarCollapsed?: boolean }>()
const emit = defineEmits<{ 'toggle-sidebar': [] }>()

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()
const loggingOut = ref(false)

const roleLabels: Record<UserRole, string> = {
  owner: 'Owner',
  manajer: 'Manajer',
  admin: 'Admin',
  staff: 'Staff',
}

const roleTones: Record<UserRole, string> = {
  owner: 'bg-amber-50 text-amber-700 ring-amber-200',
  manajer: 'bg-violet-50 text-violet-700 ring-violet-200',
  admin: 'bg-brand-50 text-brand-700 ring-brand-200',
  staff: 'bg-slate-100 text-slate-600 ring-slate-200',
}

const roleLabel = computed(() => (auth.role ? roleLabels[auth.role] : '—'))
const roleTone = computed(() =>
  auth.role ? roleTones[auth.role] : 'bg-slate-100 text-slate-600 ring-slate-200',
)

const pageTitle = computed(() => route.meta.title ?? 'Dashboard')

const currentGroup = computed(() => {
  const group = navigationGroups.find((candidate) =>
    candidate.items.some(
      (item) => route.path === item.to || route.path.startsWith(`${item.to}/`),
    ),
  )
  return group?.title ?? 'Beranda'
})

const initials = computed(() => {
  const name = auth.user?.name?.trim()
  if (!name) return '?'
  const parts = name.split(/\s+/).slice(0, 2)
  return parts.map((part) => part.charAt(0).toUpperCase()).join('')
})

async function handleLogout(): Promise<void> {
  if (loggingOut.value) return
  loggingOut.value = true
  try {
    await auth.logout()
    await router.replace({ name: 'login' })
  } finally {
    loggingOut.value = false
  }
}
</script>

<template>
  <header
    class="app-no-print sticky top-0 z-20 flex h-16 shrink-0 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6"
  >
    <button
      type="button"
      class="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
      :aria-label="sidebarCollapsed ? 'Buka sidebar' : 'Tutup sidebar'"
      :title="sidebarCollapsed ? 'Buka sidebar' : 'Tutup sidebar'"
      @click="emit('toggle-sidebar')"
    >
      <Menu class="h-5 w-5" />
    </button>

    <div class="min-w-0 flex-1">
      <div class="flex items-center gap-2">
        <span
          class="hidden rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 sm:inline"
        >
          {{ currentGroup }}
        </span>
      </div>
      <h1 class="truncate text-base font-semibold text-slate-900 sm:text-lg">
        {{ pageTitle }}
      </h1>
    </div>

    <div class="flex items-center gap-3">
      <div class="hidden text-right md:block">
        <p class="truncate text-sm font-semibold text-slate-800">
          {{ auth.user?.name ?? 'Pengguna' }}
        </p>
        <p class="truncate text-xs text-slate-500">
          {{ auth.user?.username ?? auth.user?.email ?? '' }}
        </p>
      </div>

      <span
        class="badge ring-1 ring-inset"
        :class="roleTone"
        :title="`Role: ${roleLabel}`"
      >
        {{ roleLabel }}
      </span>

      <div
        class="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white"
        aria-hidden="true"
      >
        {{ initials }}
      </div>

      <button
        type="button"
        class="btn btn-secondary gap-2 px-3 py-1.5"
        :disabled="loggingOut"
        @click="handleLogout"
      >
        <Loader2 v-if="loggingOut" class="h-4 w-4 animate-spin" />
        <LogOut v-else class="h-4 w-4" />
        <span class="hidden sm:inline">Keluar</span>
      </button>
    </div>
  </header>
</template>
