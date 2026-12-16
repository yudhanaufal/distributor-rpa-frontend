<script setup lang="ts">
import { ref, watch } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import AppHeader from '@/components/common/AppHeader.vue'
import AppSidebar from '@/components/common/AppSidebar.vue'

const SIDEBAR_STORAGE_KEY = 'rpa-sidebar-collapsed'
const DESKTOP_BREAKPOINT = 1024

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

const route = useRoute()
const sidebarOpen = ref(false)
const sidebarCollapsed = ref(readCollapsed())

watch(sidebarCollapsed, (collapsed) => {
  try {
    localStorage.setItem(SIDEBAR_STORAGE_KEY, collapsed ? '1' : '0')
  } catch {
    // Abaikan bila localStorage tidak tersedia.
  }
})

function toggleSidebar(): void {
  if (window.innerWidth >= DESKTOP_BREAKPOINT) {
    sidebarCollapsed.value = !sidebarCollapsed.value
  } else {
    sidebarOpen.value = !sidebarOpen.value
  }
}

watch(
  () => route.fullPath,
  () => {
    sidebarOpen.value = false
  },
)
</script>

<template>
  <div class="min-h-screen bg-slate-50">
    <AppSidebar
      :open="sidebarOpen"
      :collapsed="sidebarCollapsed"
      @close="sidebarOpen = false"
    />

    <div
      class="flex min-h-screen flex-col transition-[padding] duration-200 ease-out"
      :class="sidebarCollapsed ? 'lg:pl-0' : 'lg:pl-64'"
    >
      <AppHeader
        :sidebar-collapsed="sidebarCollapsed"
        @toggle-sidebar="toggleSidebar"
      />

      <main class="mx-auto w-full max-w-[1600px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <RouterView v-slot="{ Component }">
          <Transition name="fade" mode="out-in">
            <component :is="Component" />
          </Transition>
        </RouterView>
      </main>

      <footer
        class="app-no-print border-t border-slate-200 px-6 py-3 text-xs text-slate-400"
      >
        CV RPA FROST · Sistem Distributor Frozen Food
      </footer>
    </div>
  </div>
</template>
