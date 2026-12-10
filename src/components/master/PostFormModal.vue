<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { Loader2 } from '@lucide/vue'
import AppModal from '@/components/common/AppModal.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import { ApiError } from '@/api/errors'
import { createPost, updatePost } from '@/api/endpoints/master'
import type { MasterPost, PostCategory, PostCreateRequest } from '@/api/types/master'
import { useFormErrors } from '@/composables/useFormErrors'
import { useToastStore } from '@/stores/toast'

const props = defineProps<{
  open: boolean
  post?: MasterPost | null
  categoryType: PostCategory
  categoryLabel: string
}>()

const emit = defineEmits<{ close: []; saved: [] }>()

const toast = useToastStore()
const { errors, reset: resetErrors, set: setError, hasErrors } = useFormErrors()

const formId = 'post-form'
const submitting = ref(false)
const formError = ref<string | null>(null)

const form = reactive({
  name: '',
  is_active: true,
})

const isEdit = computed(() => Boolean(props.post))
const title = computed(() => (isEdit.value ? 'Ubah Pos' : 'Tambah Pos'))

function resetForm(): void {
  Object.assign(form, {
    name: props.post?.name ?? '',
    is_active: props.post?.is_active ?? true,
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
  if (!name) setError('name', 'Nama pos wajib diisi.')
  else if (name.length > 120) setError('name', 'Nama pos maksimal 120 karakter.')

  return !hasErrors()
}

async function submit(): Promise<void> {
  if (submitting.value || !validate()) return

  const name = form.name.trim()
  submitting.value = true
  formError.value = null

  try {
    if (props.post) {
      // category_type tidak pernah dikirim saat update (ditolak backend).
      await updatePost(props.post.id, { name, is_active: form.is_active })
      toast.success('Pos diperbarui', `${name} berhasil disimpan.`)
    } else {
      const payload: PostCreateRequest = {
        name,
        category_type: props.categoryType,
        is_active: form.is_active,
      }
      await createPost(payload)
      toast.success('Pos ditambahkan', `${name} berhasil dibuat.`)
    }
    emit('saved')
  } catch (caught) {
    formError.value =
      caught instanceof ApiError
        ? caught.message
        : 'Gagal menyimpan pos. Silakan coba lagi.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <AppModal
    :open="open"
    :title="title"
    :description="`Master pos kategori ${categoryLabel}. Kategori bersifat tetap.`"
    size="sm"
    :dismissible="!submitting"
    @close="emit('close')"
  >
    <form :id="formId" class="space-y-4" novalidate @submit.prevent="submit">
      <InlineAlert :message="formError" />

      <div>
        <span class="label">Kategori</span>
        <div class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700">
          {{ categoryLabel }}
        </div>
        <p class="mt-1 text-xs text-slate-400">
          Kategori pos tidak dapat diubah setelah dibuat.
        </p>
      </div>

      <div>
        <label :for="`${formId}-name`" class="label">
          Nama Pos <span class="text-rose-500">*</span>
        </label>
        <input
          :id="`${formId}-name`"
          v-model="form.name"
          type="text"
          class="input"
          placeholder="Listrik"
          maxlength="120"
          :disabled="submitting"
        />
        <p v-if="errors.name" class="mt-1 text-xs text-rose-600">{{ errors.name }}</p>
        <p class="mt-1 text-xs text-slate-400">
          Nama pos harus unik dalam kategori yang sama.
        </p>
      </div>

      <label class="flex items-start gap-3 rounded-lg border border-slate-200 p-3">
        <input
          v-model="form.is_active"
          type="checkbox"
          class="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
          :disabled="submitting"
        />
        <span>
          <span class="block text-sm font-medium text-slate-700">Pos aktif</span>
          <span class="mt-0.5 block text-xs text-slate-500">
            Pos nonaktif tidak dapat dipilih pada transaksi keuangan baru.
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
        {{ isEdit ? 'Simpan Perubahan' : 'Tambah Pos' }}
      </button>
    </template>
  </AppModal>
</template>
