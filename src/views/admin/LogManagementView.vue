<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { CheckCircle2, Eye, RefreshCw } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import SearchField from '@/components/common/SearchField.vue'
import ReportTable, { type ReportColumn } from '@/components/reports/ReportTable.vue'
import PaginationBar from '@/components/common/PaginationBar.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import NumberInput from '@/components/common/NumberInput.vue'
import ConfirmActionModal from '@/components/common/ConfirmActionModal.vue'
import AuditDetailModal from '@/components/logs/AuditDetailModal.vue'
import ErrorDetailModal from '@/components/logs/ErrorDetailModal.vue'
import { ApiError } from '@/api/errors'
import { listAuditLogs, listErrorLogs, resolveErrorLog } from '@/api/endpoints/logs'
import { listUsers } from '@/api/endpoints/users'
import type {
  AuditModule,
  AuditRow,
  ErrorDetail,
  ErrorRow,
  ErrorSeverity,
} from '@/api/types/logs'
import type { PublicUser } from '@/api/types/users'
import { usePaginatedList } from '@/composables/usePaginatedList'
import { usePermission } from '@/composables/usePermission'
import { useAuthStore } from '@/stores/auth'
import { useToastStore } from '@/stores/toast'
import { daysAgoDateString, todayDateString } from '@/utils/date'
import { formatDateTime } from '@/utils/format'

const auth = useAuthStore()
const toast = useToastStore()
const { can } = usePermission()

const canViewErrors = computed(() => can('log.error.read'))
const tab = ref<'audit' | 'error'>('audit')

const users = ref<PublicUser[]>([])

// Audit filters
const auditStart = ref(daysAgoDateString(29))
const auditEnd = ref(todayDateString())
const auditModule = ref<'' | AuditModule>('')
const auditAction = ref('')
const auditUserId = ref('')

// Error filters
const errorStart = ref(daysAgoDateString(29))
const errorEnd = ref(todayDateString())
const errorSeverity = ref<'' | ErrorSeverity>('')
const errorStatusCode = ref('')
const errorRequestId = ref('')
const errorUserId = ref('')
const errorResolved = ref<'' | 'true' | 'false'>('')

onMounted(async () => {
  if (!auth.isOwner) return
  try {
    const response = await listUsers()
    users.value = response.data
  } catch {
    users.value = []
  }
})

const {
  items: auditItems,
  meta: auditMeta,
  page: auditPage,
  limit: auditLimit,
  search: auditSearch,
  loading: auditLoading,
  error: auditError,
  load: auditLoad,
  resetAndLoad: auditReset,
  changePage: auditChangePage,
  changeLimit: auditChangeLimit,
} = usePaginatedList<AuditRow>((params) =>
  listAuditLogs({
    page: params.page,
    limit: params.limit,
    search: params.search || undefined,
    tanggal_awal: auditStart.value || undefined,
    tanggal_akhir: auditEnd.value || undefined,
    module: auditModule.value || undefined,
    action: auditAction.value.trim() || undefined,
    user_id: auditUserId.value || undefined,
  }),
)

const {
  items: errorItems,
  meta: errorMeta,
  page: errorPage,
  limit: errorLimit,
  loading: errorLoading,
  error: errorListError,
  load: errorLoad,
  resetAndLoad: errorReset,
  changePage: errorChangePage,
  changeLimit: errorChangeLimit,
} = usePaginatedList<ErrorRow>(
  (params) =>
    listErrorLogs({
      page: params.page,
      limit: params.limit,
      tanggal_awal: errorStart.value || undefined,
      tanggal_akhir: errorEnd.value || undefined,
      severity: errorSeverity.value || undefined,
      status_code: errorStatusCode.value ? Number(errorStatusCode.value) : undefined,
      request_id: errorRequestId.value.trim() || undefined,
      user_id: errorUserId.value || undefined,
      is_resolved: errorResolved.value === '' ? undefined : errorResolved.value === 'true',
    }),
  { autoLoad: false },
)

const errorLoaded = ref(false)

function ensureErrorLoaded(): void {
  if (!canViewErrors.value || errorLoaded.value) return
  errorLoaded.value = true
  errorReset()
}

watch(tab, (value) => {
  if (value === 'error') ensureErrorLoaded()
})

watch([auditStart, auditEnd, auditModule, auditAction, auditUserId], () => auditReset())
watch(
  [
    errorStart,
    errorEnd,
    errorSeverity,
    errorStatusCode,
    errorRequestId,
    errorUserId,
    errorResolved,
  ],
  () => {
    if (errorLoaded.value) errorReset()
  },
)

const auditColumns: ReportColumn[] = [
  { key: 'created_at', label: 'Waktu', width: '11rem' },
  { key: 'user_name', label: 'User' },
  { key: 'user_role', label: 'Role' },
  { key: 'module', label: 'Modul' },
  { key: 'action', label: 'Aksi' },
  { key: 'entity_label', label: 'Entity' },
  { key: 'description', label: 'Deskripsi' },
  { key: 'request_id', label: 'Request ID' },
  { key: 'actions', label: 'Aksi', align: 'right', width: '5rem' },
]

const errorColumns: ReportColumn[] = [
  { key: 'created_at', label: 'Waktu', width: '11rem' },
  { key: 'severity', label: 'Severity' },
  { key: 'status_code', label: 'Status', align: 'center' },
  { key: 'endpoint', label: 'Endpoint' },
  { key: 'error_message', label: 'Error' },
  { key: 'request_id', label: 'Request ID' },
  { key: 'resolved', label: 'Resolved' },
  { key: 'actions', label: 'Aksi', align: 'right', width: '7rem' },
]

const auditDetailOpen = ref(false)
const auditDetailId = ref<string | null>(null)

function openAudit(row: AuditRow): void {
  auditDetailId.value = row.id
  auditDetailOpen.value = true
}

const errorDetailOpen = ref(false)
const errorDetailId = ref<string | null>(null)

function openError(row: ErrorRow): void {
  errorDetailId.value = row.id
  errorDetailOpen.value = true
}

const resolveOpen = ref(false)
const resolveTarget = ref<ErrorDetail | ErrorRow | null>(null)
const resolveSubmitting = ref(false)
const resolveError = ref<string | null>(null)

function openResolve(row: ErrorDetail | ErrorRow): void {
  errorDetailOpen.value = false
  resolveTarget.value = row
  resolveError.value = null
  resolveOpen.value = true
}

async function confirmResolve(): Promise<void> {
  if (!resolveTarget.value) return
  resolveSubmitting.value = true
  resolveError.value = null
  try {
    const response = await resolveErrorLog(resolveTarget.value.id)
    toast.success('Error ditandai resolved', response.data.request_id ?? '')
    resolveOpen.value = false
    resolveTarget.value = null
    await errorLoad()
  } catch (caught) {
    resolveError.value =
      caught instanceof ApiError ? caught.message : 'Gagal menandai error sebagai resolved.'
  } finally {
    resolveSubmitting.value = false
  }
}

function severityTone(severity?: string): string {
  if (severity === 'CRITICAL') return 'bg-rose-50 text-rose-700 ring-rose-200'
  if (severity === 'ERROR') return 'bg-orange-50 text-orange-700 ring-orange-200'
  return 'bg-amber-50 text-amber-700 ring-amber-200'
}

function resolvedLabel(row: ErrorRow): string {
  return row.is_resolved ? 'Resolved' : 'Belum'
}

function rowValue(row: Record<string, unknown>, key: string): unknown {
  return row[key]
}
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="Log Aktivitas & Error"
      description="Audit trail append-only dengan diff before/after, serta error log teknis dengan request ID."
    >
      <template #actions>
        <button
          v-if="tab === 'audit'"
          type="button"
          class="btn btn-secondary"
          :disabled="auditLoading"
          @click="auditLoad"
        >
          <RefreshCw class="h-4 w-4" :class="auditLoading ? 'animate-spin' : ''" />
          Muat Ulang
        </button>
        <button
          v-else
          type="button"
          class="btn btn-secondary"
          :disabled="errorLoading"
          @click="errorLoad"
        >
          <RefreshCw class="h-4 w-4" :class="errorLoading ? 'animate-spin' : ''" />
          Muat Ulang
        </button>
      </template>
    </PageHeader>

    <div class="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1">
      <button
        type="button"
        class="rounded-lg px-4 py-2 text-sm font-medium transition"
        :class="tab === 'audit' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-50'"
        @click="tab = 'audit'"
      >
        Audit Trail
      </button>
      <button
        v-if="canViewErrors"
        type="button"
        class="rounded-lg px-4 py-2 text-sm font-medium transition"
        :class="tab === 'error' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-50'"
        @click="tab = 'error'"
      >
        Error Log
      </button>
    </div>

    <template v-if="tab === 'audit'">
      <div class="card p-4">
        <div class="grid gap-3 lg:grid-cols-12">
          <div class="lg:col-span-4">
            <SearchField v-model="auditSearch" placeholder="Cari entity/deskripsi…" />
          </div>
          <div class="lg:col-span-2">
            <input v-model="auditStart" type="date" class="input" aria-label="Tanggal awal audit" />
          </div>
          <div class="lg:col-span-2">
            <input v-model="auditEnd" type="date" class="input" aria-label="Tanggal akhir audit" />
          </div>
          <div class="lg:col-span-2">
            <select v-model="auditModule" class="input" aria-label="Filter modul audit">
              <option value="">Semua modul</option>
              <option value="AUTH">AUTH</option>
              <option value="MASTER">MASTER</option>
              <option value="BARANG_MASUK">BARANG MASUK</option>
              <option value="BARANG_KELUAR">BARANG KELUAR</option>
              <option value="RETUR">RETUR</option>
              <option value="KEUANGAN">KEUANGAN</option>
            </select>
          </div>
          <div class="lg:col-span-2">
            <input v-model="auditAction" type="text" class="input" placeholder="Aksi, mis. OVERRIDE_PRICE" aria-label="Filter aksi audit" />
          </div>
          <div class="lg:col-span-3">
            <select v-if="users.length" v-model="auditUserId" class="input" aria-label="Filter user audit">
              <option value="">Semua user</option>
              <option v-for="user in users" :key="user.id" :value="user.id">
                {{ user.name }} ({{ user.role }})
              </option>
            </select>
            <input v-else v-model="auditUserId" type="text" class="input" placeholder="User ID (UUID)" aria-label="Filter user audit" />
          </div>
        </div>
      </div>

      <div class="card overflow-hidden">
        <InlineAlert v-if="auditError" class="m-4" :message="auditError" />
        <ReportTable
          v-else
          :columns="auditColumns"
          :rows="auditItems"
          :loading="auditLoading"
          empty-title="Belum ada aktivitas audit"
          @retry="auditLoad"
        >
          <template #cell="{ row, column }">
            <template v-if="column.key === 'created_at'">{{ formatDateTime(row.created_at) }}</template>
            <template v-else-if="column.key === 'user_name'">
              <p class="font-medium text-slate-800">{{ row.user_name || '—' }}</p>
              <p class="text-xs text-slate-400">{{ row.user_role }}</p>
            </template>
            <template v-else-if="column.key === 'request_id'">
              <span class="font-mono text-xs text-slate-500">{{ row.request_id || '—' }}</span>
            </template>
            <template v-else-if="column.key === 'entity_label'">
              <span class="font-mono text-xs">{{ row.entity_label || '—' }}</span>
              <p class="text-[11px] text-slate-400">{{ row.entity_type }}</p>
            </template>
            <template v-else-if="column.key === 'actions'">
              <button type="button" class="btn btn-secondary px-2.5 py-1.5" title="Detail audit" @click="openAudit(row)">
                <Eye class="h-3.5 w-3.5" />
                <span class="sr-only">Detail audit {{ row.id }}</span>
              </button>
            </template>
            <template v-else>{{ rowValue(row as unknown as Record<string, unknown>, column.key) ?? '—' }}</template>
          </template>
        </ReportTable>
        <PaginationBar
          :page="auditPage"
          :limit="auditLimit"
          :total="auditMeta.total"
          :total-pages="auditMeta.total_pages"
          :loading="auditLoading"
          @update:page="auditChangePage"
          @update:limit="auditChangeLimit"
        />
      </div>
    </template>

    <template v-else>
      <div class="card p-4">
        <div class="grid gap-3 lg:grid-cols-12">
          <div class="lg:col-span-2">
            <input v-model="errorStart" type="date" class="input" aria-label="Tanggal awal error" />
          </div>
          <div class="lg:col-span-2">
            <input v-model="errorEnd" type="date" class="input" aria-label="Tanggal akhir error" />
          </div>
          <div class="lg:col-span-2">
            <select v-model="errorSeverity" class="input" aria-label="Filter severity">
              <option value="">Semua severity</option>
              <option value="WARNING">WARNING</option>
              <option value="ERROR">ERROR</option>
              <option value="CRITICAL">CRITICAL</option>
            </select>
          </div>
          <div class="lg:col-span-1">
            <NumberInput
              :model-value="errorStatusCode ? Number(errorStatusCode) : null"
              integer
              class="input"
              placeholder="Status"
              aria-label="Filter status code"
              @update:model-value="errorStatusCode = $event === null ? '' : String($event)"
            />
          </div>
          <div class="lg:col-span-2">
            <input v-model="errorRequestId" type="text" class="input" placeholder="Request ID" aria-label="Filter request ID" />
          </div>
          <div class="lg:col-span-2">
            <input v-model="errorUserId" type="text" class="input" placeholder="User ID (UUID)" aria-label="Filter user error" />
          </div>
          <div class="lg:col-span-1">
            <select v-model="errorResolved" class="input" aria-label="Filter status resolved">
              <option value="">Semua</option>
              <option value="false">Belum</option>
              <option value="true">Resolved</option>
            </select>
          </div>
        </div>
      </div>

      <div class="card overflow-hidden">
        <InlineAlert v-if="errorListError" class="m-4" :message="errorListError" />
        <ReportTable
          v-else
          :columns="errorColumns"
          :rows="errorItems"
          :loading="errorLoading"
          empty-title="Belum ada error log"
          @retry="errorLoad"
        >
          <template #cell="{ row, column }">
            <template v-if="column.key === 'created_at'">{{ formatDateTime(row.created_at) }}</template>
            <template v-else-if="column.key === 'severity'">
              <span class="badge ring-1 ring-inset" :class="severityTone(row.severity)">
                {{ row.severity }}
              </span>
            </template>
            <template v-else-if="column.key === 'status_code'">
              <span class="font-mono text-xs">{{ row.status_code }}</span>
            </template>
            <template v-else-if="column.key === 'endpoint'">
              <p class="max-w-xs truncate font-mono text-xs" :title="row.endpoint">
                {{ row.http_method }} {{ row.endpoint }}
              </p>
            </template>
            <template v-else-if="column.key === 'error_message'">
              <p class="max-w-sm truncate" :title="row.error_message">{{ row.error_message }}</p>
              <p class="font-mono text-[11px] text-slate-400">{{ row.error_code }}</p>
            </template>
            <template v-else-if="column.key === 'request_id'">
              <span class="font-mono text-xs text-slate-500">{{ row.request_id }}</span>
            </template>
            <template v-else-if="column.key === 'resolved'">
              <span
                class="badge ring-1 ring-inset"
                :class="row.is_resolved ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-amber-50 text-amber-700 ring-amber-200'"
              >
                {{ resolvedLabel(row) }}
              </span>
            </template>
            <template v-else-if="column.key === 'actions'">
              <div class="flex items-center justify-end gap-1">
                <button type="button" class="btn btn-secondary px-2 py-1.5" title="Detail error" @click="openError(row)">
                  <Eye class="h-3.5 w-3.5" />
                  <span class="sr-only">Detail error {{ row.id }}</span>
                </button>
                <button
                  v-if="!row.is_resolved"
                  v-can="'log.error.resolve'"
                  type="button"
                  class="btn btn-secondary px-2 py-1.5 text-emerald-600 hover:bg-emerald-50"
                  title="Tandai resolved"
                  @click="openResolve(row)"
                >
                  <CheckCircle2 class="h-3.5 w-3.5" />
                  <span class="sr-only">Resolve {{ row.request_id }}</span>
                </button>
              </div>
            </template>
            <template v-else>{{ rowValue(row as unknown as Record<string, unknown>, column.key) ?? '—' }}</template>
          </template>
        </ReportTable>
        <PaginationBar
          :page="errorPage"
          :limit="errorLimit"
          :total="errorMeta.total"
          :total-pages="errorMeta.total_pages"
          :loading="errorLoading"
          @update:page="errorChangePage"
          @update:limit="errorChangeLimit"
        />
      </div>
    </template>

    <AuditDetailModal
      :open="auditDetailOpen"
      :log-id="auditDetailId"
      @close="auditDetailOpen = false"
    />

    <ErrorDetailModal
      :open="errorDetailOpen"
      :error-id="errorDetailId"
      @close="errorDetailOpen = false"
      @resolve="openResolve"
    />

    <ConfirmActionModal
      :open="resolveOpen"
      title="Tandai Error Resolved"
      description="Error akan ditandai sudah ditindaklanjuti."
      confirm-label="Tandai Resolved"
      :submitting="resolveSubmitting"
      :error-message="resolveError"
      @close="resolveOpen = false"
      @confirm="confirmResolve"
    >
      <p>
        Request ID
        <span class="font-mono font-semibold">{{ resolveTarget?.request_id }}</span>
        akan ditandai <strong>Resolved</strong> oleh akun Anda.
      </p>
    </ConfirmActionModal>
  </div>
</template>
