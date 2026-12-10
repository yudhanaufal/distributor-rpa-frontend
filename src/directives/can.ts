import {
  effectScope,
  watchEffect,
  type Directive,
  type DirectiveBinding,
  type EffectScope,
} from 'vue'
import { pinia } from '@/stores'
import { useAuthStore } from '@/stores/auth'

/**
 * Nilai binding:
 *   v-can="'transaksi.barang_keluar.finish'"
 *   v-can="['a.b.c', 'd.e.f']"          -> boleh salah satu (ANY)
 *   v-can.all="['a.b.c', 'd.e.f']"      -> wajib semuanya (ALL)
 *
 * Modifier:
 *   .disable  -> elemen di-disable (bukan disembunyikan)
 *
 * Default: elemen yang tidak diizinkan disembunyikan (display: none).
 * Reaktif terhadap perubahan profil/permission di auth store.
 */
export type CanValue = string | string[]

interface CanBinding extends DirectiveBinding<CanValue> {
  value: CanValue
}

const scopes = new WeakMap<HTMLElement, EffectScope>()
const snapshots = new WeakMap<HTMLElement, string>()

function evaluate(binding: CanBinding): boolean {
  const auth = useAuthStore(pinia)
  const value = binding.value

  if (!value) return true
  if (Array.isArray(value)) {
    return binding.modifiers.all
      ? auth.hasAllPermissions(value)
      : auth.hasPermission(value)
  }
  return auth.hasPermission(value)
}

function apply(el: HTMLElement, allowed: boolean, binding: CanBinding): void {
  if (binding.modifiers.disable) {
    if (allowed) {
      if (el.dataset.canDisabled === 'true') {
        el.removeAttribute('disabled')
        el.removeAttribute('aria-disabled')
        el.classList.remove('pointer-events-none', 'opacity-50', 'cursor-not-allowed')
        delete el.dataset.canDisabled
      }
      return
    }

    el.setAttribute('disabled', 'disabled')
    el.setAttribute('aria-disabled', 'true')
    el.classList.add('pointer-events-none', 'opacity-50', 'cursor-not-allowed')
    el.dataset.canDisabled = 'true'
    return
  }

  if (allowed) {
    if (el.dataset.canHidden === 'true') {
      el.style.display = el.dataset.canPrevDisplay ?? ''
      delete el.dataset.canHidden
      delete el.dataset.canPrevDisplay
    }
    return
  }

  if (el.dataset.canHidden !== 'true') {
    el.dataset.canPrevDisplay = el.style.display
    el.style.display = 'none'
    el.dataset.canHidden = 'true'
  }
}

function stopTracking(el: HTMLElement): void {
  scopes.get(el)?.stop()
  scopes.delete(el)
}

function startTracking(el: HTMLElement, binding: CanBinding): void {
  stopTracking(el)

  const scope = effectScope()
  scope.run(() => {
    const auth = useAuthStore(pinia)
    watchEffect(() => {
      // Sentuh state reaktif agar watcher ikut berjalan saat permission berubah.
      void auth.user
      void auth.role
      apply(el, evaluate(binding), binding)
    })
  })

  scopes.set(el, scope)
}

function snapshot(binding: CanBinding): string {
  return JSON.stringify({
    value: binding.value,
    modifiers: binding.modifiers,
  })
}

export const canDirective: Directive<HTMLElement, CanValue> = {
  mounted(el, binding) {
    const typed = binding as CanBinding
    snapshots.set(el, snapshot(typed))
    startTracking(el, typed)
  },
  updated(el, binding) {
    const typed = binding as CanBinding
    const next = snapshot(typed)
    if (snapshots.get(el) === next) return
    snapshots.set(el, next)
    startTracking(el, typed)
  },
  unmounted(el) {
    stopTracking(el)
    snapshots.delete(el)
  },
}
