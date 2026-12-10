<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import AppModal from '@/components/common/AppModal.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import { ApiError } from '@/api/errors'
import { getAuditLog } from '@/api/endpoints/logs'
import type { AuditDetail } from '@/api/types/logs'
import { formatDateTime } from '@/utils/format'

const props = defineProps<{
  open: boolean
  logId: string | null
}>()

const emit = defineEmits<{ close: [] }>()

const detail = ref<AuditDetail | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)

async function load(): Promise<void> {
  if (!props.logId) return
  loading.value = true
  error.value = null
  detail.value = null
  try {
    const response = await getAuditLog(props.logId)
    detail.value = response.data
  } catch (caught) {
    error.value = caught instanceof ApiError ? caught.message : 'Gagal memuat detail audit.'
  } finally {
    loading.value = false
  }
}

watch(
  () => [props.open, props.logId],
  ([open]) => {
    if (open) void load()
  },
  { immediate: true },
)

function stringify(value: unknown): string {
  if (value === null || value === undefined) return '—'
  if (typeof value === 'string') return value
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return String(value)
  }
}

const diffRows = computed(() => {
  const oldValues = detail.value?.old_values ?? {}
  const newValues = detail.value?.new_values ?? {}
  const keys = new Set([...Object.keys(oldValues), ...Object.keys(newValues)])

  return [...keys]
    .sort((a, b) => a.localeCompare(b))
    .map((key) => {
      const before = (oldValues as Record<string, unknown>)[key]
      const after = (newValues as Record<string, unknown>)[key]
      return {
        key,
        before: stringify(before),
        after: stringify(after),
        changed: JSON.stringify(before) !== JSON.stringify(after),
      }
    })
})
</script>

<template>
  <AppModal
    :open="open"
    title="Detail Audit Trail"
    description="Perbandingan data sebelum dan sesudah perubahan."
    size="xl"
    @close="emit('close')"
  >
    <div v-if="loading" class="space-y-3 py-4">
      <div v-for="n in 4" :key="n" class="h-9 animate-pulse rounded bg-slate-100" />
    </div>

    <InlineAlert v-else-if="error" :message="error" />

    <div v-else-if="detail" class="space-y-5">
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Waktu</p>
          <p class="mt-0.5 text-sm text-slate-700">{{ formatDateTime(detail.created_at) }}</p>
        </div>
        <div>
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">User</p>
          <p class="mt-0.5 text-sm text-slate-700">{{ detail.user_name || '—' }} ({{ detail.user_role || '—' }})</p>
        </div>
        <div>
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Modul / Aksi</p>
          <p class="mt-0.5 text-sm text-slate-700">{{ detail.module || '—' }} · {{ detail.action || '—' }}</p>
        </div>
        <div>
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Entity</p>
          <p class="mt-0.5 text-sm text-slate-700">
            {{ detail.entity_label || '—' }}
            <span class="text-xs text-slate-400">({{ detail.entity_type || '—' }})</span>
          </p>
        </div>
        <div>
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Request ID</p>
          <p class="mt-0.5 font-mono text-xs text-slate-700">{{ detail.request_id || '—' }}</p>
        </div>
        <div>
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">IP Address</p>
          <p class="mt-0.5 text-sm text-slate-700">{{ detail.ip_address || '—' }}</p>
        </div>
      </div>

      <p v-if="detail.description" class="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
        {{ detail.description }}
      </p>

      <div>
        <h4 class="text-sm font-semibold text-slate-800">Perbandingan Data</h4>
        <EmptyState
          v-if="!diffRows.length"
          title="Tidak ada data before/after"
          description="Audit ini tidak menyertakan perubahan field."
        />
        <div v-else class="mt-2 overflow-x-auto rounded-lg border border-slate-200">
          <table class="min-w-full divide-y divide-slate-200 text-sm">
            <thead class="bg-slate-50">
              <tr>
                <th class="px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Field</th>
                <th class="px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Sebelum</th>
                <th class="px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-500">Sesudah</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <tr
                v-for="row in diffRows"
                :key="row.key"
                :class="row.changed ? 'bg-amber-50/60' : ''"
              >
                <td class="px-3 py-2 font-mono text-xs font-semibold text-slate-700">{{ row.key }}</td>
                <td class="whitespace-pre-wrap px-3 py-2 font-mono text-xs text-slate-600">{{ row.before }}</td>
                <td class="whitespace-pre-wrap px-3 py-2 font-mono text-xs" :class="row.changed ? 'font-semibold text-amber-800' : 'text-slate-600'">
                  {{ row.after }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <template #footer>
      <button type="button" class="btn btn-primary" @click="emit('close')">Tutup</button>
    </template>
  </AppModal>
</template>
