<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import { Loader2, MapPin } from '@lucide/vue'
import AppModal from '@/components/common/AppModal.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import { ApiError } from '@/api/errors'
import { addInventoryPlacement } from '@/api/endpoints/inventaris'
import type { InventoryItemData, PlacementActionData } from '@/api/types/asset'
import { useFormErrors } from '@/composables/useFormErrors'
import { useToastStore } from '@/stores/toast'
import { todayDateString } from '@/utils/date'

const props = defineProps<{
  open: boolean
  item: InventoryItemData | null
}>()

const emit = defineEmits<{ close: []; saved: [data: PlacementActionData] }>()

const toast = useToastStore()
const { errors, reset: resetErrors, set: setError, hasErrors } = useFormErrors()

const formId = 'penempatan-form'
const submitting = ref(false)
const formError = ref<string | null>(null)

const form = reactive({
  lokasi: '',
  tanggal: todayDateString(),
  keterangan: '',
})

watch(
  () => props.open,
  (open) => {
    if (!open) return
    Object.assign(form, {
      lokasi: props.item?.lokasi ?? '',
      tanggal: todayDateString(),
      keterangan: '',
    })
    resetErrors()
    formError.value = null
  },
  { immediate: true },
)

function validate(): boolean {
  resetErrors()

  const lokasi = form.lokasi.trim()
  if (!lokasi) setError('lokasi', 'Lokasi wajib diisi.')
  else if (lokasi.length > 150) setError('lokasi', 'Lokasi maksimal 150 karakter.')

  if (!form.tanggal) setError('tanggal', 'Tanggal wajib diisi.')
  else if (!/^\d{4}-\d{2}-\d{2}$/.test(form.tanggal)) {
    setError('tanggal', 'Format tanggal harus YYYY-MM-DD.')
  }

  if (form.keterangan.trim().length > 1000) {
    setError('keterangan', 'Keterangan maksimal 1000 karakter.')
  }

  return !hasErrors()
}

async function submit(): Promise<void> {
  if (submitting.value || !validate() || !props.item) return

  submitting.value = true
  formError.value = null

  try {
    const notes = form.keterangan.trim()
    const result = await addInventoryPlacement(props.item.id, {
      lokasi: form.lokasi.trim(),
      tanggal: form.tanggal,
      ...(notes ? { keterangan: notes } : {}),
    })
    toast.success(
      'Penempatan tercatat',
      `${result.barang.nama_barang} dipindahkan ke ${result.penempatan.lokasi}.`,
    )
    emit('saved', result)
    emit('close')
  } catch (caught) {
    formError.value =
      caught instanceof ApiError
        ? caught.message
        : 'Gagal mencatat penempatan barang. Silakan coba lagi.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <AppModal
    :open="open"
    title="Catat Penempatan Barang"
    description="Riwayat penempatan bersifat immutable; lokasi barang diperbarui ke lokasi terbaru."
    :dismissible="!submitting"
    @close="emit('close')"
  >
    <form :id="formId" class="space-y-4" novalidate @submit.prevent="submit">
      <InlineAlert :message="formError" />

      <div v-if="item" class="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
        <MapPin class="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
        <div class="min-w-0">
          <p class="font-medium text-slate-800">{{ item.nama_barang }}</p>
          <p class="mt-0.5 text-xs text-slate-500">Lokasi saat ini: {{ item.lokasi || '—' }}</p>
        </div>
      </div>

      <div>
        <label :for="`${formId}-lokasi`" class="label">
          Lokasi Baru <span class="text-rose-500">*</span>
        </label>
        <input
          :id="`${formId}-lokasi`"
          v-model="form.lokasi"
          type="text"
          class="input"
          placeholder="Contoh: Gudang RPA Rak B"
          maxlength="150"
          :disabled="submitting"
        />
        <p v-if="errors.lokasi" class="mt-1 text-xs text-rose-600">{{ errors.lokasi }}</p>
      </div>

      <div>
        <label :for="`${formId}-tanggal`" class="label">
          Tanggal Penempatan <span class="text-rose-500">*</span>
        </label>
        <input
          :id="`${formId}-tanggal`"
          v-model="form.tanggal"
          type="date"
          class="input"
          :disabled="submitting"
        />
        <p v-if="errors.tanggal" class="mt-1 text-xs text-rose-600">{{ errors.tanggal }}</p>
      </div>

      <div>
        <label :for="`${formId}-keterangan`" class="label">
          Keterangan <span class="font-normal text-slate-400">(opsional)</span>
        </label>
        <textarea
          :id="`${formId}-keterangan`"
          v-model="form.keterangan"
          rows="3"
          maxlength="1000"
          class="input resize-y"
          placeholder="Contoh: Pindah rak setelah renovasi"
          :disabled="submitting"
        />
        <div class="mt-1 flex items-center justify-between text-xs">
          <span v-if="errors.keterangan" class="text-rose-600">{{ errors.keterangan }}</span>
          <span v-else class="text-slate-400">Maksimal 1000 karakter.</span>
          <span class="tabular-nums text-slate-400">{{ form.keterangan.length }}/1000</span>
        </div>
      </div>
    </form>

    <template #footer>
      <button type="button" class="btn btn-secondary" :disabled="submitting" @click="emit('close')">
        Batal
      </button>
      <button type="submit" :form="formId" class="btn btn-primary" :disabled="submitting">
        <Loader2 v-if="submitting" class="h-4 w-4 animate-spin" />
        Simpan Penempatan
      </button>
    </template>
  </AppModal>
</template>
