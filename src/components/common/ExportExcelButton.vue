<script setup lang="ts">
import { ref } from 'vue'
import { Download, Loader2 } from '@lucide/vue'
import type { ExcelColumn } from '@/utils/excel'
import { exportRowsToExcel } from '@/utils/excel'
import { useToastStore } from '@/stores/toast'

const props = withDefaults(
  defineProps<{
    fileName: string
    sheetName: string
    title?: string
    subtitle?: string
    columns: ExcelColumn[]
    rows: Record<string, unknown>[]
    disabled?: boolean
  }>(),
  {
    title: undefined,
    subtitle: undefined,
    disabled: false,
  },
)

const toast = useToastStore()
const exporting = ref(false)

async function exportExcel(): Promise<void> {
  if (exporting.value || props.disabled) return
  exporting.value = true

  try {
    await exportRowsToExcel({
      fileName: props.fileName,
      sheetName: props.sheetName,
      title: props.title,
      subtitle: props.subtitle,
      columns: props.columns,
      rows: props.rows,
    })
    toast.success('Ekspor Excel berhasil', props.fileName)
  } catch {
    toast.error('Ekspor Excel gagal', 'Silakan coba lagi.')
  } finally {
    exporting.value = false
  }
}
</script>

<template>
  <button
    type="button"
    class="btn btn-secondary"
    :disabled="disabled || exporting || !rows.length"
    :title="rows.length ? 'Ekspor ke Excel (.xlsx)' : 'Belum ada data untuk diekspor'"
    @click="exportExcel"
  >
    <Loader2 v-if="exporting" class="h-4 w-4 animate-spin" />
    <Download v-else class="h-4 w-4" />
    Ekspor Excel
  </button>
</template>
