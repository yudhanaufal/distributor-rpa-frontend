<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Loader2, Upload } from '@lucide/vue'
import AppModal from '@/components/common/AppModal.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import { ApiError } from '@/api/errors'
import {
  downloadCustomersImportTemplate,
  downloadItemsImportTemplate,
  importCustomers,
  importItems,
} from '@/api/endpoints/master'
import type { ImportSummary } from '@/api/types/master'
import { useToastStore } from '@/stores/toast'
import { saveDownloadedFile } from '@/utils/download'

const props = withDefaults(
  defineProps<{
    open: boolean
    kind: 'items' | 'customers'
    title?: string
    description?: string
  }>(),
  {
    title: undefined,
    description: undefined,
  },
)

const emit = defineEmits<{ close: []; saved: [] }>()

const toast = useToastStore()

const file = ref<File | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)
const previewResult = ref<ImportSummary | null>(null)
const downloading = ref(false)
const previewing = ref(false)
const saving = ref(false)
const error = ref<string | null>(null)

const isCustomers = computed(() => props.kind === 'customers')
const modalTitle = computed(
  () => props.title ?? (isCustomers.value ? 'Import Pelanggan dari Excel' : 'Import Barang dari Excel'),
)
const modalDescription = computed(
  () =>
    props.description ??
    (isCustomers.value
      ? 'Unggah file .xlsx sesuai template pelanggan (termasuk kolom NIK). Preview memvalidasi tanpa menyimpan.'
      : 'Unggah file .xlsx sesuai template barang. Preview memvalidasi tanpa menyimpan.'),
)
const busy = computed(() => downloading.value || previewing.value || saving.value)
const canSave = computed(
  () =>
    Boolean(previewResult.value) &&
    !previewResult.value?.saved &&
    (previewResult.value?.success_rows ?? 0) > 0,
)

function reset(): void {
  file.value = null
  previewResult.value = null
  error.value = null
  if (fileInput.value) fileInput.value.value = ''
}

watch(
  () => props.open,
  (open) => {
    if (open) reset()
  },
  { immediate: true },
)

function errorMessage(caught: unknown, fallback: string): string {
  return caught instanceof ApiError ? caught.message : fallback
}

async function downloadTemplate(): Promise<void> {
  if (busy.value) return
  downloading.value = true
  error.value = null
  try {
    const result = isCustomers.value
      ? await downloadCustomersImportTemplate()
      : await downloadItemsImportTemplate()
    saveDownloadedFile(result)
    toast.success('Template diunduh', result.filename)
  } catch (caught) {
    error.value = errorMessage(caught, 'Gagal mengunduh template. Silakan coba lagi.')
  } finally {
    downloading.value = false
  }
}

function onFileChange(event: Event): void {
  const input = event.target as HTMLInputElement
  const selected = input.files?.[0] ?? null
  previewResult.value = null
  error.value = null

  if (!selected) {
    file.value = null
    return
  }

  if (!selected.name.toLowerCase().endsWith('.xlsx')) {
    file.value = null
    input.value = ''
    error.value = 'File harus berformat Excel (.xlsx).'
    return
  }

  file.value = selected
}

async function upload(preview: boolean): Promise<void> {
  if (!file.value || busy.value) return

  if (preview) previewing.value = true
  else saving.value = true
  error.value = null

  try {
    const result = isCustomers.value
      ? await importCustomers(file.value, preview)
      : await importItems(file.value, preview)

    previewResult.value = result

    if (!preview && result.saved) {
      toast.success(
        'Import selesai',
        `${result.success_rows} baris berhasil disimpan` +
          (result.failed_rows > 0 ? `, ${result.failed_rows} baris gagal.` : '.'),
      )
      emit('saved')
    } else if (preview && result.failed_rows > 0) {
      toast.warning(
        'Preview menemukan kesalahan',
        `${result.failed_rows} baris perlu diperbaiki sebelum disimpan.`,
      )
    }
  } catch (caught) {
    error.value = errorMessage(
      caught,
      preview ? 'Gagal memvalidasi file.' : 'Gagal menyimpan import.',
    )
  } finally {
    previewing.value = false
    saving.value = false
  }
}
</script>

<template>
  <AppModal
    :open="open"
    :title="modalTitle"
    :description="modalDescription"
    size="lg"
    :dismissible="!busy"
    @close="emit('close')"
  >
    <div class="space-y-4">
      <InlineAlert :message="error" />

      <div class="flex flex-wrap items-center gap-2 rounded-lg border border-brand-200 bg-brand-50/60 p-3">
        <div class="min-w-0 flex-1 text-sm text-brand-900">
          <p class="font-medium">Langkah 1 — Unduh template</p>
          <p class="mt-0.5 text-xs text-brand-700">
            Isi sesuai kolom header; baris header berada di baris pertama.
          </p>
        </div>
        <button type="button" class="btn btn-secondary" :disabled="busy" @click="downloadTemplate">
          <Loader2 v-if="downloading" class="h-4 w-4 animate-spin" />
          <Download v-else class="h-4 w-4" />
          Download Template
        </button>
      </div>

      <div class="rounded-lg border border-slate-200 p-3">
        <p class="text-sm font-medium text-slate-800">Langkah 2 — Pilih file Excel (.xlsx)</p>
        <div class="mt-2 flex flex-wrap items-center gap-2">
          <input
            ref="fileInput"
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            class="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-medium file:text-slate-700 hover:file:bg-slate-200 sm:w-auto"
            :disabled="busy"
            @change="onFileChange"
          />
          <button
            type="button"
            class="btn btn-secondary"
            :disabled="!file || busy"
            @click="upload(true)"
          >
            <Loader2 v-if="previewing" class="h-4 w-4 animate-spin" />
            <FileSpreadsheet v-else class="h-4 w-4" />
            Preview
          </button>
        </div>
        <p v-if="file" class="mt-2 text-xs text-slate-500">
          File terpilih: <span class="font-medium text-slate-700">{{ file.name }}</span>
        </p>
      </div>

      <div v-if="previewResult" class="space-y-3 rounded-lg border border-slate-200 p-3">
        <div class="flex items-center gap-2">
          <CheckCircle2
            v-if="previewResult.saved || previewResult.failed_rows === 0"
            class="h-4 w-4 text-emerald-600"
          />
          <AlertTriangle v-else class="h-4 w-4 text-amber-600" />
          <p class="text-sm font-semibold text-slate-800">
            {{ previewResult.saved ? 'Hasil Import' : 'Hasil Preview' }}
          </p>
        </div>

        <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div class="rounded-lg bg-slate-50 px-3 py-2">
            <p class="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Total Baris</p>
            <p class="mt-0.5 text-base font-semibold tabular-nums text-slate-800">
              {{ previewResult.total_rows }}
            </p>
          </div>
          <div class="rounded-lg bg-emerald-50 px-3 py-2">
            <p class="text-[10px] font-semibold uppercase tracking-wide text-emerald-700">Valid</p>
            <p class="mt-0.5 text-base font-semibold tabular-nums text-emerald-800">
              {{ previewResult.success_rows }}
            </p>
          </div>
          <div class="rounded-lg bg-rose-50 px-3 py-2">
            <p class="text-[10px] font-semibold uppercase tracking-wide text-rose-700">Gagal</p>
            <p class="mt-0.5 text-base font-semibold tabular-nums text-rose-800">
              {{ previewResult.failed_rows }}
            </p>
          </div>
          <div class="rounded-lg bg-slate-50 px-3 py-2">
            <p class="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Status</p>
            <p class="mt-0.5 text-sm font-semibold text-slate-800">
              {{ previewResult.saved ? 'Tersimpan' : 'Belum disimpan' }}
            </p>
          </div>
        </div>

        <div v-if="previewResult.errors?.length" class="overflow-x-auto rounded-lg border border-rose-200">
          <table class="min-w-full divide-y divide-rose-100 text-sm">
            <thead class="bg-rose-50">
              <tr>
                <th class="w-24 px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-rose-700">
                  Baris
                </th>
                <th class="px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-rose-700">
                  Pesan Kesalahan
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-rose-50 bg-white">
              <tr v-for="(item, index) in previewResult.errors" :key="`${item.row}-${index}`">
                <td class="px-3 py-2 font-mono text-xs text-rose-700">{{ item.row }}</td>
                <td class="px-3 py-2 text-slate-700">{{ item.message }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <p v-if="!previewResult.saved && previewResult.success_rows > 0" class="text-xs text-slate-500">
          Baris valid akan disimpan; baris gagal tetap dilaporkan.
        </p>
      </div>
    </div>

    <template #footer>
      <button type="button" class="btn btn-secondary" :disabled="busy" @click="emit('close')">
        Tutup
      </button>
      <button
        v-if="canSave"
        type="button"
        class="btn btn-primary"
        :disabled="busy"
        @click="upload(false)"
      >
        <Loader2 v-if="saving" class="h-4 w-4 animate-spin" />
        <Upload v-else class="h-4 w-4" />
        Simpan {{ previewResult?.success_rows }} Baris Valid
      </button>
    </template>
  </AppModal>
</template>
