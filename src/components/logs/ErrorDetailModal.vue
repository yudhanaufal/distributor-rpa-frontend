<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { CheckCircle2 } from '@lucide/vue'
import AppModal from '@/components/common/AppModal.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import { ApiError } from '@/api/errors'
import { getErrorLog } from '@/api/endpoints/logs'
import type { ErrorDetail } from '@/api/types/logs'
import { formatDateTime } from '@/utils/format'

const props = defineProps<{
  open: boolean
  errorId: string | null
}>()

const emit = defineEmits<{ close: []; resolve: [error: ErrorDetail] }>()

const detail = ref<ErrorDetail | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)

async function load(): Promise<void> {
  if (!props.errorId) return
  loading.value = true
  error.value = null
  detail.value = null
  try {
    const response = await getErrorLog(props.errorId)
    detail.value = response.data
  } catch (caught) {
    error.value = caught instanceof ApiError ? caught.message : 'Gagal memuat detail error.'
  } finally {
    loading.value = false
  }
}

watch(
  () => [props.open, props.errorId],
  ([open]) => {
    if (open) void load()
  },
  { immediate: true },
)

function severityTone(severity?: string): string {
  if (severity === 'CRITICAL') return 'bg-rose-50 text-rose-700 ring-rose-200'
  if (severity === 'ERROR') return 'bg-orange-50 text-orange-700 ring-orange-200'
  return 'bg-amber-50 text-amber-700 ring-amber-200'
}

const payloadText = computed(() => {
  const payload = detail.value?.request_payload
  if (!payload) return '—'
  try {
    return JSON.stringify(payload, null, 2)
  } catch {
    return String(payload)
  }
})
</script>

<template>
  <AppModal
    :open="open"
    title="Detail Error Log"
    description="Payload tersensor beserta request ID untuk diagnosis."
    size="xl"
    @close="emit('close')"
  >
    <div v-if="loading" class="space-y-3 py-4">
      <div v-for="n in 4" :key="n" class="h-9 animate-pulse rounded bg-slate-100" />
    </div>

    <InlineAlert v-else-if="error" :message="error" />

    <div v-else-if="detail" class="space-y-5">
      <div class="flex flex-wrap items-center gap-2">
        <span class="badge ring-1 ring-inset" :class="severityTone(detail.severity)">
          {{ detail.severity }}
        </span>
        <span class="badge bg-slate-100 text-slate-700">{{ detail.status_code }}</span>
        <span
          class="badge ring-1 ring-inset"
          :class="detail.is_resolved ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-amber-50 text-amber-700 ring-amber-200'"
        >
          {{ detail.is_resolved ? 'Resolved' : 'Belum Resolved' }}
        </span>
        <span class="font-mono text-xs text-slate-500">{{ detail.request_id }}</span>
      </div>

      <div class="grid gap-4 sm:grid-cols-2">
        <div>
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Waktu</p>
          <p class="mt-0.5 text-sm text-slate-700">{{ formatDateTime(detail.created_at) }}</p>
        </div>
        <div>
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Endpoint</p>
          <p class="mt-0.5 font-mono text-xs text-slate-700">{{ detail.http_method }} {{ detail.endpoint }}</p>
        </div>
        <div>
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Error Code</p>
          <p class="mt-0.5 font-mono text-xs text-slate-700">{{ detail.error_code || '—' }}</p>
        </div>
        <div>
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">User ID</p>
          <p class="mt-0.5 font-mono text-xs text-slate-700">{{ detail.user_id || '—' }}</p>
        </div>
      </div>

      <div class="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-800">
        {{ detail.error_message }}
      </div>

      <div v-if="detail.is_resolved" class="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
        Diselesaikan oleh {{ detail.resolved_by || '—' }} pada {{ formatDateTime(detail.resolved_at) }}.
      </div>

      <div>
        <h4 class="text-sm font-semibold text-slate-800">Request Payload (tersensor)</h4>
        <pre class="mt-1 max-h-64 overflow-auto rounded-lg bg-slate-950 p-3 text-xs text-slate-100">{{ payloadText }}</pre>
      </div>

      <div v-if="detail.stack_trace">
        <h4 class="text-sm font-semibold text-slate-800">Stack Trace</h4>
        <pre class="mt-1 max-h-64 overflow-auto rounded-lg bg-slate-950 p-3 text-xs text-rose-200">{{ detail.stack_trace }}</pre>
      </div>
    </div>

    <template #footer>
      <button type="button" class="btn btn-secondary" @click="emit('close')">Tutup</button>
      <button
        v-if="detail && !detail.is_resolved"
        v-can="'log.error.resolve'"
        type="button"
        class="btn btn-primary"
        @click="emit('resolve', detail)"
      >
        <CheckCircle2 class="h-4 w-4" />
        Tandai Resolved
      </button>
    </template>
  </AppModal>
</template>
