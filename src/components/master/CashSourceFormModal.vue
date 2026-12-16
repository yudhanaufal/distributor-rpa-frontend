<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { Loader2 } from '@lucide/vue'
import AppModal from '@/components/common/AppModal.vue'
import CurrencyInput from '@/components/common/CurrencyInput.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import { ApiError } from '@/api/errors'
import { createCashSource, updateCashSource } from '@/api/endpoints/master'
import type { CashSource, CashSourceCreateRequest } from '@/api/types/master'
import { useFormErrors } from '@/composables/useFormErrors'
import { formatRupiah } from '@/utils/format'
import { useToastStore } from '@/stores/toast'

const props = defineProps<{
  open: boolean
  cashSource?: CashSource | null
}>()

const emit = defineEmits<{ close: []; saved: [] }>()

const toast = useToastStore()
const { errors, reset: resetErrors, set: setError, hasErrors } = useFormErrors()

const formId = 'cash-source-form'
const submitting = ref(false)
const formError = ref<string | null>(null)

const form = reactive({
  name: '',
  initial_balance: null as number | null,
  is_active: true,
})

const isEdit = computed(() => Boolean(props.cashSource))
const title = computed(() => (isEdit.value ? 'Ubah Sumber Uang' : 'Tambah Sumber Uang'))

function resetForm(): void {
  Object.assign(form, {
    name: props.cashSource?.name ?? '',
    initial_balance: props.cashSource?.initial_balance ?? null,
    is_active: props.cashSource?.is_active ?? true,
  })
  resetErrors()
  formError.value = null
}

watch(
  () => props.open,
  (open) => {
    if (open) resetForm()
  },
  { immediate: true },
)

function validate(): boolean {
  resetErrors()

  const name = form.name.trim()
  if (!name) setError('name', 'Nama sumber uang wajib diisi.')
  else if (name.length > 100) {
    setError('name', 'Nama sumber uang maksimal 100 karakter.')
  }

  if (!isEdit.value) {
    const balance = Number(form.initial_balance ?? 0)
    if (!Number.isFinite(balance) || balance < 0) {
      setError('initial_balance', 'Saldo awal tidak boleh negatif.')
    }
  }

  return !hasErrors()
}

async function submit(): Promise<void> {
  if (submitting.value || !validate()) return

  const name = form.name.trim()
  submitting.value = true
  formError.value = null

  try {
    if (props.cashSource) {
      // initial_balance/current_balance tidak boleh dikirim saat update.
      await updateCashSource(props.cashSource.id, { name, is_active: form.is_active })
      toast.success('Sumber uang diperbarui', `${name} berhasil disimpan.`)
    } else {
      const payload: CashSourceCreateRequest = {
        name,
        initial_balance: Number(form.initial_balance ?? 0),
        is_active: form.is_active,
      }
      await createCashSource(payload)
      toast.success('Sumber uang ditambahkan', `${name} berhasil dibuat.`)
    }
    emit('saved')
  } catch (caught) {
    formError.value =
      caught instanceof ApiError
        ? caught.message
        : 'Gagal menyimpan sumber uang. Silakan coba lagi.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <AppModal
    :open="open"
    :title="title"
    description="Kas atau rekening bank yang dipakai pada transaksi keuangan."
    :dismissible="!submitting"
    @close="emit('close')"
  >
    <form :id="formId" class="space-y-4" novalidate @submit.prevent="submit">
      <InlineAlert :message="formError" />

      <div>
        <label :for="`${formId}-name`" class="label">
          Nama Sumber Uang <span class="text-rose-500">*</span>
        </label>
        <input
          :id="`${formId}-name`"
          v-model="form.name"
          type="text"
          class="input"
          placeholder="Cash / BCA Operasional"
          maxlength="100"
          :disabled="submitting"
        />
        <p v-if="errors.name" class="mt-1 text-xs text-rose-600">{{ errors.name }}</p>
        <p class="mt-1 text-xs text-slate-400">Nama sumber uang harus unik.</p>
      </div>

      <div v-if="!isEdit">
        <label :for="`${formId}-balance`" class="label">Saldo Awal</label>
        <CurrencyInput
          :id="`${formId}-balance`"
          v-model="form.initial_balance"
          :disabled="submitting"
        />
        <p v-if="errors.initial_balance" class="mt-1 text-xs text-rose-600">
          {{ errors.initial_balance }}
        </p>
        <p class="mt-1 text-xs text-slate-400">
          Saldo saat ini akan diinisialisasi sama dengan saldo awal.
        </p>
      </div>

      <div v-else class="grid gap-3 sm:grid-cols-2">
        <div class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Saldo Awal
          </p>
          <p class="mt-0.5 text-sm font-semibold tabular-nums text-slate-800">
            {{ formatRupiah(cashSource?.initial_balance) }}
          </p>
        </div>
        <div class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Saldo Saat Ini
          </p>
          <p class="mt-0.5 text-sm font-semibold tabular-nums text-slate-800">
            {{ formatRupiah(cashSource?.current_balance) }}
          </p>
        </div>
      </div>

      <InlineAlert
        v-if="isEdit"
        tone="info"
        message="Saldo tidak dapat diubah dari master. Perubahan saldo hanya melalui transaksi keuangan."
      />

      <label class="flex items-start gap-3 rounded-lg border border-slate-200 p-3">
        <input
          v-model="form.is_active"
          type="checkbox"
          class="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
          :disabled="submitting"
        />
        <span>
          <span class="block text-sm font-medium text-slate-700">Sumber uang aktif</span>
          <span class="mt-0.5 block text-xs text-slate-500">
            Sumber uang nonaktif tidak dapat dipilih pada transaksi baru.
          </span>
        </span>
      </label>
    </form>

    <template #footer>
      <button
        type="button"
        class="btn btn-secondary"
        :disabled="submitting"
        @click="emit('close')"
      >
        Batal
      </button>
      <button type="submit" :form="formId" class="btn btn-primary" :disabled="submitting">
        <Loader2 v-if="submitting" class="h-4 w-4 animate-spin" />
        {{ isEdit ? 'Simpan Perubahan' : 'Tambah Sumber Uang' }}
      </button>
    </template>
  </AppModal>
</template>
