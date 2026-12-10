<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { KeyRound, Loader2, Plus, RefreshCw, ShieldCheck, UserCog } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import ReportTable, { type ReportColumn } from '@/components/reports/ReportTable.vue'
import AppModal from '@/components/common/AppModal.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import SearchField from '@/components/common/SearchField.vue'
import ConfirmActionModal from '@/components/common/ConfirmActionModal.vue'
import { ApiError } from '@/api/errors'
import {
  createUser,
  getUserPermissions,
  listPermissionCatalog,
  listUsers,
  resetUserPermissions,
  updateUserPermissions,
  updateUserRole,
  updateUserStatus,
} from '@/api/endpoints/users'
import type { UserRole } from '@/api/types'
import type {
  PermissionCatalogItem,
  PublicUser,
  UserCreateRequest,
} from '@/api/types/users'
import { useAuthStore } from '@/stores/auth'
import { useToastStore } from '@/stores/toast'
import { formatDateTime, formatNumber } from '@/utils/format'

const auth = useAuthStore()
const toast = useToastStore()

const users = ref<PublicUser[]>([])
const loading = ref(false)
const error = ref<string | null>(null)
const roleFilter = ref<'' | UserRole>('')
const activeFilter = ref<'' | 'true' | 'false'>('')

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

const columns: ReportColumn[] = [
  { key: 'name', label: 'Nama', width: '16rem' },
  { key: 'account', label: 'Akun' },
  { key: 'role', label: 'Role' },
  { key: 'status', label: 'Status' },
  { key: 'last_login_at', label: 'Login Terakhir' },
  { key: 'actions', label: 'Aksi', align: 'right', width: '11rem' },
]

onMounted(load)

watch([roleFilter, activeFilter], () => {
  void load()
})

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    const response = await listUsers({
      role: roleFilter.value || undefined,
      is_active:
        activeFilter.value === '' ? undefined : activeFilter.value === 'true',
    })
    users.value = response.data ?? []
  } catch (caught) {
    users.value = []
    error.value = caught instanceof ApiError ? caught.message : 'Gagal memuat pengguna.'
  } finally {
    loading.value = false
  }
}

function rowValue(row: Record<string, unknown>, key: string): unknown {
  return row[key]
}

// ---------------------------------------------------------------------------
// Create user
// ---------------------------------------------------------------------------

const createOpen = ref(false)
const createSubmitting = ref(false)
const createError = ref<string | null>(null)
const createForm = reactive({
  username: '',
  name: '',
  email: '',
  password: '',
  role: 'staff' as UserRole,
})

function openCreate(): void {
  Object.assign(createForm, {
    username: '',
    name: '',
    email: '',
    password: '',
    role: 'staff' as UserRole,
  })
  createError.value = null
  createOpen.value = true
}

async function submitCreate(): Promise<void> {
  createError.value = null
  if (createForm.username.trim().length < 3) {
    createError.value = 'Username minimal 3 karakter.'
    return
  }
  if (!createForm.name.trim()) {
    createError.value = 'Nama wajib diisi.'
    return
  }
  if (createForm.password.length < 8) {
    createError.value = 'Password minimal 8 karakter.'
    return
  }
  if (createForm.email.trim() && !createForm.email.includes('@')) {
    createError.value = 'Format email tidak valid.'
    return
  }

  createSubmitting.value = true
  try {
    const payload: UserCreateRequest = {
      username: createForm.username.trim(),
      name: createForm.name.trim(),
      email: createForm.email.trim() || undefined,
      password: createForm.password,
      role: createForm.role,
    }
    const created = await createUser(payload)
    toast.success('Pengguna dibuat', `${created.name} berhasil ditambahkan.`)
    createOpen.value = false
    await load()
  } catch (caught) {
    createError.value =
      caught instanceof ApiError ? caught.message : 'Gagal membuat pengguna.'
  } finally {
    createSubmitting.value = false
  }
}

// ---------------------------------------------------------------------------
// Role
// ---------------------------------------------------------------------------

const roleOpen = ref(false)
const roleTarget = ref<PublicUser | null>(null)
const roleSubmitting = ref(false)
const roleError = ref<string | null>(null)
const roleForm = reactive({
  role: 'staff' as UserRole,
  applyTemplate: true,
})

function openRole(user: PublicUser): void {
  roleTarget.value = user
  roleForm.role = user.role
  roleForm.applyTemplate = true
  roleError.value = null
  roleOpen.value = true
}

async function submitRole(): Promise<void> {
  if (!roleTarget.value) return
  roleSubmitting.value = true
  roleError.value = null
  try {
    const updated = await updateUserRole(roleTarget.value.id, {
      role: roleForm.role,
      apply_role_template: roleForm.applyTemplate,
    })
    toast.success('Role diperbarui', `${updated.name} sekarang ${roleLabels[updated.role]}.`)
    roleOpen.value = false
    await load()
  } catch (caught) {
    roleError.value = caught instanceof ApiError ? caught.message : 'Gagal mengubah role.'
  } finally {
    roleSubmitting.value = false
  }
}

// ---------------------------------------------------------------------------
// Status
// ---------------------------------------------------------------------------

const statusOpen = ref(false)
const statusTarget = ref<PublicUser | null>(null)
const statusSubmitting = ref(false)
const statusError = ref<string | null>(null)

function openStatus(user: PublicUser): void {
  statusTarget.value = user
  statusError.value = null
  statusOpen.value = true
}

const statusIsDeactivating = computed(() => Boolean(statusTarget.value?.is_active))

async function confirmStatus(): Promise<void> {
  if (!statusTarget.value) return
  statusSubmitting.value = true
  statusError.value = null
  try {
    const updated = await updateUserStatus(statusTarget.value.id, {
      is_active: !statusTarget.value.is_active,
    })
    toast.success(
      'Status pengguna diperbarui',
      `${updated.name} kini ${updated.is_active ? 'aktif' : 'nonaktif'}.`,
    )
    statusOpen.value = false
    await load()
  } catch (caught) {
    statusError.value =
      caught instanceof ApiError ? caught.message : 'Gagal mengubah status pengguna.'
  } finally {
    statusSubmitting.value = false
  }
}

// ---------------------------------------------------------------------------
// Permissions
// ---------------------------------------------------------------------------

const permissionsOpen = ref(false)
const permissionsTarget = ref<PublicUser | null>(null)
const catalog = ref<PermissionCatalogItem[]>([])
const catalogLoading = ref(false)
const permissionsLoading = ref(false)
const permissionsSaving = ref(false)
const permissionsResetting = ref(false)
const permissionsError = ref<string | null>(null)
const permissionSearch = ref('')
const selectedPermissions = ref<string[]>([])

const isOwnerTarget = computed(() => permissionsTarget.value?.role === 'owner')

async function ensureCatalog(): Promise<void> {
  if (catalog.value.length || catalogLoading.value) return
  catalogLoading.value = true
  try {
    const response = await listPermissionCatalog()
    catalog.value = response.data ?? []
  } catch {
    catalog.value = []
  } finally {
    catalogLoading.value = false
  }
}

async function openPermissions(user: PublicUser): Promise<void> {
  permissionsTarget.value = user
  permissionsError.value = null
  permissionSearch.value = ''
  selectedPermissions.value = []
  permissionsOpen.value = true
  permissionsLoading.value = true

  try {
    await ensureCatalog()
    const response = await getUserPermissions(user.id)
    selectedPermissions.value = [...(response.data.permissions ?? [])]
  } catch (caught) {
    permissionsError.value =
      caught instanceof ApiError ? caught.message : 'Gagal memuat hak akses.'
  } finally {
    permissionsLoading.value = false
  }
}

const filteredCatalog = computed(() => {
  const query = permissionSearch.value.trim().toLowerCase()
  if (!query) return catalog.value
  return catalog.value.filter(
    (permission) =>
      permission.code.toLowerCase().includes(query) ||
      permission.name.toLowerCase().includes(query),
  )
})

const groupedPermissions = computed(() => {
  const groups = new Map<string, PermissionCatalogItem[]>()
  for (const permission of filteredCatalog.value) {
    const list = groups.get(permission.module) ?? []
    list.push(permission)
    groups.set(permission.module, list)
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([module, items]) => ({ module, items }))
})

function isChecked(code: string): boolean {
  return selectedPermissions.value.includes(code)
}

function togglePermission(code: string): void {
  if (isOwnerTarget.value || permissionsSaving.value) return
  selectedPermissions.value = isChecked(code)
    ? selectedPermissions.value.filter((item) => item !== code)
    : [...selectedPermissions.value, code]
}

function moduleAllChecked(items: PermissionCatalogItem[]): boolean {
  return items.every((item) => isChecked(item.code))
}

function toggleModule(items: PermissionCatalogItem[]): void {
  if (isOwnerTarget.value || permissionsSaving.value) return
  const codes = items.map((item) => item.code)
  const next = new Set(selectedPermissions.value)
  if (moduleAllChecked(items)) {
    for (const code of codes) next.delete(code)
  } else {
    for (const code of codes) next.add(code)
  }
  selectedPermissions.value = [...next]
}

async function savePermissions(): Promise<void> {
  if (!permissionsTarget.value || isOwnerTarget.value) return
  permissionsSaving.value = true
  permissionsError.value = null
  try {
    const response = await updateUserPermissions(permissionsTarget.value.id, {
      permissions: [...selectedPermissions.value],
    })
    selectedPermissions.value = [...(response.data.permissions ?? [])]
    toast.success(
      'Hak akses disimpan',
      `${formatNumber(selectedPermissions.value.length)} permission aktif.`,
    )
  } catch (caught) {
    permissionsError.value =
      caught instanceof ApiError ? caught.message : 'Gagal menyimpan hak akses.'
  } finally {
    permissionsSaving.value = false
  }
}

async function resetPermissions(): Promise<void> {
  if (!permissionsTarget.value || isOwnerTarget.value) return
  permissionsResetting.value = true
  permissionsError.value = null
  try {
    const response = await resetUserPermissions(permissionsTarget.value.id)
    selectedPermissions.value = [...(response.data.permissions ?? [])]
    toast.success('Hak akses direset', 'Permission mengikuti template role.')
  } catch (caught) {
    permissionsError.value =
      caught instanceof ApiError ? caught.message : 'Gagal mereset hak akses.'
  } finally {
    permissionsResetting.value = false
  }
}
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      title="Manajemen User & Akses"
      description="Kelola akun, role, status aktif, dan permission custom pengguna."
    >
      <template #actions>
        <button v-can="'users.account.create'" type="button" class="btn btn-primary" @click="openCreate">
          <Plus class="h-4 w-4" />
          Tambah User
        </button>
      </template>
    </PageHeader>

    <div class="card p-4">
      <div class="flex flex-wrap items-end gap-3">
        <div class="w-44">
          <label for="um-role" class="label">Role</label>
          <select id="um-role" v-model="roleFilter" class="input">
            <option value="">Semua role</option>
            <option v-for="(label, value) in roleLabels" :key="value" :value="value">{{ label }}</option>
          </select>
        </div>
        <div class="w-44">
          <label for="um-active" class="label">Status</label>
          <select id="um-active" v-model="activeFilter" class="input">
            <option value="">Semua status</option>
            <option value="true">Aktif</option>
            <option value="false">Nonaktif</option>
          </select>
        </div>
        <button type="button" class="btn btn-secondary" :disabled="loading" @click="load">
          <RefreshCw class="h-4 w-4" :class="loading ? 'animate-spin' : ''" />
          Muat Ulang
        </button>
      </div>
    </div>

    <div class="card overflow-hidden">
      <InlineAlert v-if="error" class="m-4" :message="error" />
      <ReportTable
        v-else
        :columns="columns"
        :rows="users"
        :loading="loading"
        empty-title="Belum ada pengguna"
        @retry="load"
      >
        <template #cell="{ row, column }">
          <template v-if="column.key === 'name'">
            <p class="font-medium text-slate-800">{{ row.name }}</p>
            <p v-if="row.id === auth.user?.id" class="text-[11px] text-brand-600">Akun Anda</p>
          </template>
          <template v-else-if="column.key === 'account'">
            <p class="font-mono text-xs text-slate-700">{{ row.username }}</p>
            <p class="text-xs text-slate-400">{{ row.email || '—' }}</p>
          </template>
          <template v-else-if="column.key === 'role'">
            <span class="badge ring-1 ring-inset" :class="roleTones[row.role]">
              {{ roleLabels[row.role] }}
            </span>
          </template>
          <template v-else-if="column.key === 'status'">
            <span
              class="badge ring-1 ring-inset"
              :class="row.is_active ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-slate-100 text-slate-500 ring-slate-200'"
            >
              {{ row.is_active ? 'Aktif' : 'Nonaktif' }}
            </span>
          </template>
          <template v-else-if="column.key === 'last_login_at'">
            {{ formatDateTime(row.last_login_at) }}
          </template>
          <template v-else-if="column.key === 'actions'">
            <div class="flex items-center justify-end gap-1">
              <button
                v-can="'users.permission.read'"
                type="button"
                class="btn btn-secondary px-2 py-1.5"
                title="Hak akses"
                @click="openPermissions(row)"
              >
                <KeyRound class="h-3.5 w-3.5" />
                <span class="sr-only">Hak akses {{ row.username }}</span>
              </button>
              <button
                v-can="'users.role.update'"
                type="button"
                class="btn btn-secondary px-2 py-1.5"
                title="Ubah role"
                @click="openRole(row)"
              >
                <UserCog class="h-3.5 w-3.5" />
                <span class="sr-only">Ubah role {{ row.username }}</span>
              </button>
              <button
                v-can="'users.status.update'"
                type="button"
                class="btn btn-secondary px-2 py-1.5"
                :class="row.is_active ? 'text-rose-600 hover:bg-rose-50' : 'text-emerald-600 hover:bg-emerald-50'"
                :disabled="row.is_active && row.id === auth.user?.id"
                :title="row.is_active && row.id === auth.user?.id ? 'Tidak dapat menonaktifkan akun sendiri' : row.is_active ? 'Nonaktifkan' : 'Aktifkan'"
                @click="openStatus(row)"
              >
                <ShieldCheck class="h-3.5 w-3.5" />
                <span class="sr-only">{{ row.is_active ? 'Nonaktifkan' : 'Aktifkan' }} {{ row.username }}</span>
              </button>
            </div>
          </template>
          <template v-else>{{ rowValue(row as unknown as Record<string, unknown>, column.key) ?? '—' }}</template>
        </template>
      </ReportTable>
    </div>

    <!-- Create user -->
    <AppModal
      :open="createOpen"
      title="Tambah Pengguna"
      description="Permission awal mengikuti template role; dapat disesuaikan setelah akun dibuat."
      :dismissible="!createSubmitting"
      @close="createOpen = false"
    >
      <div class="space-y-4">
        <InlineAlert :message="createError" />
        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <label for="cu-username" class="label">Username <span class="text-rose-500">*</span></label>
            <input id="cu-username" v-model="createForm.username" type="text" class="input" maxlength="50" :disabled="createSubmitting" />
          </div>
          <div>
            <label for="cu-name" class="label">Nama Lengkap <span class="text-rose-500">*</span></label>
            <input id="cu-name" v-model="createForm.name" type="text" class="input" maxlength="100" :disabled="createSubmitting" />
          </div>
          <div>
            <label for="cu-email" class="label">Email</label>
            <input id="cu-email" v-model="createForm.email" type="email" class="input" maxlength="150" :disabled="createSubmitting" />
          </div>
          <div>
            <label for="cu-role" class="label">Role</label>
            <select id="cu-role" v-model="createForm.role" class="input" :disabled="createSubmitting">
              <option v-for="(label, value) in roleLabels" :key="value" :value="value">{{ label }}</option>
            </select>
          </div>
          <div class="sm:col-span-2">
            <label for="cu-password" class="label">Password Awal <span class="text-rose-500">*</span></label>
            <input id="cu-password" v-model="createForm.password" type="password" class="input" maxlength="72" autocomplete="new-password" :disabled="createSubmitting" />
            <p class="mt-1 text-xs text-slate-400">Minimal 8 karakter.</p>
          </div>
        </div>
      </div>
      <template #footer>
        <button type="button" class="btn btn-secondary" :disabled="createSubmitting" @click="createOpen = false">Batal</button>
        <button type="button" class="btn btn-primary" :disabled="createSubmitting" @click="submitCreate">
          <Loader2 v-if="createSubmitting" class="h-4 w-4 animate-spin" />
          Buat Pengguna
        </button>
      </template>
    </AppModal>

    <!-- Role -->
    <AppModal
      :open="roleOpen"
      title="Ubah Role Pengguna"
      :description="roleTarget ? roleTarget.name : undefined"
      size="sm"
      :dismissible="!roleSubmitting"
      @close="roleOpen = false"
    >
      <div class="space-y-4">
        <InlineAlert :message="roleError" />
        <div>
          <label for="ur-role" class="label">Role</label>
          <select id="ur-role" v-model="roleForm.role" class="input" :disabled="roleSubmitting">
            <option v-for="(label, value) in roleLabels" :key="value" :value="value">{{ label }}</option>
          </select>
        </div>
        <label class="flex items-start gap-3 rounded-lg border border-slate-200 p-3">
          <input v-model="roleForm.applyTemplate" type="checkbox" class="mt-0.5" :disabled="roleSubmitting" />
          <span>
            <span class="block text-sm font-medium text-slate-700">Reset permission ke template role</span>
            <span class="mt-0.5 block text-xs text-slate-500">
              Jika dimatikan, permission custom yang ada dipertahankan.
            </span>
          </span>
        </label>
      </div>
      <template #footer>
        <button type="button" class="btn btn-secondary" :disabled="roleSubmitting" @click="roleOpen = false">Batal</button>
        <button type="button" class="btn btn-primary" :disabled="roleSubmitting" @click="submitRole">
          <Loader2 v-if="roleSubmitting" class="h-4 w-4 animate-spin" />
          Simpan Role
        </button>
      </template>
    </AppModal>

    <!-- Status -->
    <ConfirmActionModal
      :open="statusOpen"
      :title="statusIsDeactivating ? 'Nonaktifkan Pengguna' : 'Aktifkan Pengguna'"
      :description="statusTarget ? statusTarget.name : undefined"
      :confirm-label="statusIsDeactivating ? 'Nonaktifkan' : 'Aktifkan'"
      :danger="statusIsDeactivating"
      :submitting="statusSubmitting"
      :error-message="statusError"
      @close="statusOpen = false"
      @confirm="confirmStatus"
    >
      <p v-if="statusTarget">
        Akun <strong>{{ statusTarget.username }}</strong> akan
        {{ statusIsDeactivating ? 'dinonaktifkan dan tidak dapat login' : 'diaktifkan kembali' }}.
      </p>
    </ConfirmActionModal>

    <!-- Permissions -->
    <AppModal
      :open="permissionsOpen"
      title="Hak Akses Pengguna"
      :description="permissionsTarget ? `${permissionsTarget.name} · ${roleLabels[permissionsTarget.role]}` : undefined"
      size="xl"
      :dismissible="!permissionsSaving && !permissionsResetting"
      @close="permissionsOpen = false"
    >
      <div class="space-y-4">
        <InlineAlert :message="permissionsError" />
        <InlineAlert
          v-if="isOwnerTarget"
          tone="info"
          message="Owner memiliki seluruh permission sistem. Hak akses owner tidak dapat diubah."
        />

        <div class="flex flex-wrap items-center gap-3">
          <div class="min-w-64 flex-1">
            <SearchField v-model="permissionSearch" placeholder="Cari kode atau nama permission…" />
          </div>
          <span class="text-xs text-slate-500">
            {{ formatNumber(selectedPermissions.length) }} permission dipilih
          </span>
        </div>

        <div v-if="catalogLoading || permissionsLoading" class="space-y-2">
          <div v-for="n in 5" :key="n" class="h-10 animate-pulse rounded bg-slate-100" />
        </div>

        <div v-else class="max-h-[55vh] space-y-4 overflow-y-auto pr-1">
          <section v-for="group in groupedPermissions" :key="group.module" class="rounded-lg border border-slate-200">
            <div class="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-3 py-2">
              <p class="text-sm font-semibold text-slate-800">{{ group.module }}</p>
              <button
                type="button"
                class="text-xs font-medium text-brand-600 hover:underline disabled:cursor-not-allowed disabled:text-slate-300"
                :disabled="isOwnerTarget || permissionsSaving"
                @click="toggleModule(group.items)"
              >
                {{ moduleAllChecked(group.items) ? 'Kosongkan modul' : 'Pilih semua' }}
              </button>
            </div>
            <div class="grid gap-2 p-3 sm:grid-cols-2">
              <label
                v-for="permission in group.items"
                :key="permission.code"
                class="flex items-start gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-slate-50"
                :class="isOwnerTarget ? 'opacity-70' : 'cursor-pointer'"
              >
                <input
                  type="checkbox"
                  class="mt-0.5"
                  :checked="isChecked(permission.code)"
                  :disabled="isOwnerTarget || permissionsSaving || permissionsResetting"
                  @change="togglePermission(permission.code)"
                />
                <span>
                  <span class="block font-medium text-slate-700">{{ permission.name }}</span>
                  <span class="block font-mono text-[11px] text-slate-400">{{ permission.code }}</span>
                </span>
              </label>
            </div>
          </section>
          <p v-if="!groupedPermissions.length" class="py-6 text-center text-sm text-slate-500">
            Tidak ada permission yang cocok.
          </p>
        </div>
      </div>

      <template #footer>
        <button
          v-if="!isOwnerTarget"
          type="button"
          class="btn btn-secondary"
          :disabled="permissionsSaving || permissionsResetting"
          @click="resetPermissions"
        >
          <Loader2 v-if="permissionsResetting" class="h-4 w-4 animate-spin" />
          Reset ke Template Role
        </button>
        <button type="button" class="btn btn-secondary" :disabled="permissionsSaving || permissionsResetting" @click="permissionsOpen = false">
          Tutup
        </button>
        <button
          v-if="!isOwnerTarget"
          type="button"
          class="btn btn-primary"
          :disabled="permissionsSaving || permissionsResetting || permissionsLoading"
          @click="savePermissions"
        >
          <Loader2 v-if="permissionsSaving" class="h-4 w-4 animate-spin" />
          Simpan Hak Akses
        </button>
      </template>
    </AppModal>
  </div>
</template>
