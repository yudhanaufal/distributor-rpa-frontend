<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { X } from '@lucide/vue'

const props = withDefaults(
  defineProps<{
    open: boolean
    title: string
    description?: string
    size?: 'sm' | 'md' | 'lg' | 'xl'
    dismissible?: boolean
  }>(),
  {
    description: undefined,
    size: 'md',
    dismissible: true,
  },
)

const emit = defineEmits<{ close: [] }>()

const panel = ref<HTMLElement | null>(null)
let previouslyFocused: HTMLElement | null = null

const widthClasses: Record<NonNullable<typeof props.size>, string> = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
}

const widthClass = computed(() => widthClasses[props.size])

function requestClose(): void {
  if (props.dismissible) emit('close')
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') requestClose()
}

function cleanup(): void {
  document.body.style.overflow = ''
  window.removeEventListener('keydown', onKeydown)
  previouslyFocused?.focus?.()
  previouslyFocused = null
}

watch(
  () => props.open,
  async (open) => {
    if (!open) {
      cleanup()
      return
    }

    previouslyFocused = document.activeElement as HTMLElement | null
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKeydown)

    await nextTick()
    const formControl = panel.value?.querySelector<HTMLElement>(
      '[autofocus], input:not([type="hidden"]), select, textarea',
    )
    const fallback = panel.value?.querySelector<HTMLElement>('button')
    ;(formControl ?? fallback)?.focus()
  },
  { immediate: true },
)

onBeforeUnmount(cleanup)
</script>

<template>
  <Teleport to="body">
    <Transition name="modal">
      <div
        v-if="open"
        class="app-no-print fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center"
        role="dialog"
        aria-modal="true"
        :aria-label="title"
      >
        <div
          class="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
          aria-hidden="true"
          @click="requestClose"
        />

        <div
          ref="panel"
          class="relative flex max-h-[90vh] w-full flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
          :class="widthClass"
        >
          <header class="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
            <div class="min-w-0">
              <h3 class="text-base font-semibold text-slate-900">{{ title }}</h3>
              <p v-if="description" class="mt-1 text-sm text-slate-500">
                {{ description }}
              </p>
            </div>
            <button
              type="button"
              class="-mr-1 rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Tutup dialog"
              :disabled="!dismissible"
              @click="requestClose"
            >
              <X class="h-5 w-5" />
            </button>
          </header>

          <div class="overflow-y-auto px-5 py-4">
            <slot />
          </div>

          <footer
            v-if="$slots.footer"
            class="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3"
          >
            <slot name="footer" />
          </footer>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.modal-enter-active,
.modal-leave-active {
  transition: opacity 0.18s ease;
}

.modal-enter-active > div:last-child,
.modal-leave-active > div:last-child {
  transition:
    transform 0.18s ease,
    opacity 0.18s ease;
}

.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}

.modal-enter-from > div:last-child,
.modal-leave-to > div:last-child {
  transform: translateY(8px) scale(0.98);
  opacity: 0;
}
</style>
