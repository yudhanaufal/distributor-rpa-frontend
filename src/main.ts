import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import { registerDirectives } from './directives'
import { pinia } from './stores'
import { useAuthStore } from './stores/auth'
import { AUTH_UNAUTHORIZED_EVENT, type AuthUnauthorizedDetail } from './api/events'
import './assets/styles.css'

const app = createApp(App)

app.use(pinia)
app.use(router)
registerDirectives(app)

/**
 * 401 dari interceptor Axios: bersihkan sesi lalu kembali ke login,
 * sambil menyimpan halaman asal agar bisa dilanjutkan setelah login.
 * Request ID sudah ditampilkan oleh toast interceptor.
 */
window.addEventListener(AUTH_UNAUTHORIZED_EVENT, (event: Event) => {
  const detail = (event as CustomEvent<AuthUnauthorizedDetail>).detail
  if (import.meta.env.DEV) {
    console.warn('[auth:unauthorized]', detail)
  }

  const auth = useAuthStore(pinia)
  auth.clearSession()

  const current = router.currentRoute.value
  if (current.name === 'login') return

  void router.replace({
    name: 'login',
    query: { redirect: current.fullPath },
  })
})

app.mount('#app')
