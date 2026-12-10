<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  Snowflake,
  UserRound,
} from '@lucide/vue'
import { ApiError } from '@/api/errors'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const username = ref('')
const password = ref('')
const showPassword = ref(false)
const submitting = ref(false)
const errorMessage = ref('')

const appName = import.meta.env.VITE_APP_NAME || 'CV RPA FROST'

const redirectTarget = computed(() => {
  const queryValue = route.query.redirect
  if (
    typeof queryValue === 'string' &&
    queryValue.startsWith('/') &&
    !queryValue.startsWith('//')
  ) {
    return queryValue
  }
  return '/'
})

async function submit(): Promise<void> {
  if (submitting.value) return
  errorMessage.value = ''

  if (!username.value.trim() || !password.value) {
    errorMessage.value = 'Username dan password wajib diisi.'
    return
  }

  submitting.value = true
  try {
    await auth.login({
      username: username.value.trim(),
      password: password.value,
    })
    await router.replace(redirectTarget.value)
  } catch (error) {
    if (error instanceof ApiError) {
      errorMessage.value = error.requestId
        ? `${error.message} (Ref: ${error.requestId})`
        : error.message
    } else {
      errorMessage.value = 'Gagal masuk. Silakan coba lagi.'
    }
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="flex min-h-screen bg-slate-50">
    <!-- Brand panel -->
    <div
      class="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-gradient-to-br from-slate-950 via-brand-950 to-brand-800 p-10 text-white lg:flex xl:p-14"
    >
      <div
        class="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-brand-500/20 blur-3xl"
        aria-hidden="true"
      />
      <div
        class="pointer-events-none absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-sky-400/10 blur-3xl"
        aria-hidden="true"
      />

      <div class="relative flex items-center gap-3">
        <div
          class="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand-400 to-brand-600 shadow-lg shadow-brand-950/50"
        >
          <Snowflake class="h-6 w-6 text-white" />
        </div>
        <div>
          <p class="text-base font-bold tracking-wide">{{ appName }}</p>
          <p class="text-xs font-medium uppercase tracking-widest text-brand-200">
            Sistem Distributor
          </p>
        </div>
      </div>

      <div class="relative max-w-md">
        <h2 class="text-3xl font-bold leading-tight">
          Kendalikan operasional distribusi frozen food dari satu tempat.
        </h2>
        <p class="mt-4 text-sm leading-relaxed text-slate-300">
          Pencatatan barang masuk & keluar, keuangan, hingga laporan operasional
          dengan alur kerja yang konsisten.
        </p>

        <ul class="mt-8 space-y-3 text-sm text-slate-200">
          <li class="flex items-center gap-3">
            <CheckCircle2 class="h-4 w-4 shrink-0 text-brand-300" />
            Nota penjualan & pembelian terintegrasi stok
          </li>
          <li class="flex items-center gap-3">
            <CheckCircle2 class="h-4 w-4 shrink-0 text-brand-300" />
            Arus kas, piutang, dan hutang dalam satu pandangan
          </li>
          <li class="flex items-center gap-3">
            <CheckCircle2 class="h-4 w-4 shrink-0 text-brand-300" />
            Kontrol akses sesuai role & permission
          </li>
        </ul>
      </div>

      <p class="relative text-xs text-slate-400">
        © {{ new Date().getFullYear() }} CV RPA FROST. Seluruh hak dilindungi.
      </p>
    </div>

    <!-- Form panel -->
    <div class="flex w-full items-center justify-center px-4 py-10 sm:px-8 lg:w-1/2">
      <div class="w-full max-w-sm">
        <div class="mb-8 flex items-center gap-3 lg:hidden">
          <div
            class="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-400 to-brand-600 shadow-md"
          >
            <Snowflake class="h-5 w-5 text-white" />
          </div>
          <div>
            <p class="text-sm font-bold text-slate-900">{{ appName }}</p>
            <p class="text-[11px] font-medium uppercase tracking-widest text-slate-500">
              Sistem Distributor
            </p>
          </div>
        </div>

        <h1 class="text-2xl font-bold text-slate-900">Masuk ke akun Anda</h1>
        <p class="mt-1.5 text-sm text-slate-500">
          Gunakan username atau email yang terdaftar.
        </p>

        <div
          v-if="errorMessage"
          class="mt-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
          role="alert"
        >
          {{ errorMessage }}
        </div>

        <form class="mt-6 space-y-4" novalidate @submit.prevent="submit">
          <div>
            <label for="username" class="label">Username atau Email</label>
            <div class="relative">
              <UserRound
                class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              />
              <input
                id="username"
                v-model="username"
                type="text"
                class="input pl-9"
                placeholder="admin_kantor"
                autocomplete="username"
                :disabled="submitting"
                required
              />
            </div>
          </div>

          <div>
            <label for="password" class="label">Password</label>
            <div class="relative">
              <LockKeyhole
                class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              />
              <input
                id="password"
                v-model="password"
                :type="showPassword ? 'text' : 'password'"
                class="input pl-9 pr-10"
                placeholder="••••••••"
                autocomplete="current-password"
                :disabled="submitting"
                required
              />
              <button
                type="button"
                class="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                :aria-label="showPassword ? 'Sembunyikan password' : 'Tampilkan password'"
                @click="showPassword = !showPassword"
              >
                <EyeOff v-if="showPassword" class="h-4 w-4" />
                <Eye v-else class="h-4 w-4" />
              </button>
            </div>
          </div>

          <button type="submit" class="btn btn-primary w-full py-2.5" :disabled="submitting">
            <Loader2 v-if="submitting" class="h-4 w-4 animate-spin" />
            {{ submitting ? 'Memproses…' : 'Masuk' }}
          </button>
        </form>

        <p class="mt-8 text-center text-xs text-slate-400">
          Lupa password? Hubungi owner untuk pengaturan ulang akses.
        </p>
      </div>
    </div>
  </div>
</template>
