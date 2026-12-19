<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import {
  ArrowLeft,
  HandCoins,
  Loader2,
  MapPin,
  RefreshCw,
  ShieldAlert,
} from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import DataTable from '@/components/common/DataTable.vue'
import InlineAlert from '@/components/common/InlineAlert.vue'
import type { DataTableColumn } from '@/components/common/table'
import PenempatanModal from '@/components/keuangan/PenempatanModal.vue'
import AngsuranModal from '@/components/keuangan/AngsuranModal.vue'
import PembalikanAngsuranModal from '@/components/keuangan/PembalikanAngsuranModal.vue'
import { getInventoryItem } from '@/api/endpoints/inventaris'
import { ApiError } from '@/api/errors'
import type {
  InstallmentData,
  InventoryItemDetailData,
  PlacementData,
} from '@/api/types/asset'
import {
  installmentStatusConfig,
  inventoryStatusLabels,
  inventoryStatusTones,
} from '@/utils/inventaris'
import { usePermission } from '@/composables/usePermission'
import { formatDateTime, formatRupiah } from '@/utils/format'

const route = useRoute()
const { can } = usePermission()
const itemId = String(route.params.id)

const item = ref<InventoryItemDetailData | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)

const canPlace = computed(() => can('keuangan.inventaris.penempatan'))
const canPay = computed(() => can('keuangan.inventaris.angsuran'))
const canReverse = computed(() => can('keuangan.inventaris.pembalikan'))
const isLunas = computed(() => item.value?.status === 'LUNAS')

async function loadItem(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    item.value = await getInventoryItem(itemId)
  } catch (caught) {
    error.value =
      caught instanceof ApiError ? caught.message : 'Gagal memuat detail barang inventaris.'
  } finally {
    loading.value = false
  }
}

void loadItem()

// ---------------------------------------------------------------------------
// Modal aksi
// ---------------------------------------------------------------------------

const placementOpen = ref(false)
const angsuranOpen = ref(false)
const reverseOpen = ref(false)
const selectedInstallment = ref<InstallmentData | null>(null)

function openReverse(installment: InstallmentData): void {
  selectedInstallment.value = installment
  reverseOpen.value = true
}

function handleSaved(): void {
  placementOpen.value = false
  angsuranOpen.value = false
  reverseOpen.value = false
  selectedInstallment.value = null
  void loadItem()
}

function canReverseInstallment(installment: InstallmentData): boolean {
  return (
    canReverse.value &&
    installment.status === 'AKTIF' &&
    !installment.reversal_of_id
  )
}

const infoCards = computed(() => {
  const current = item.value
  if (!current) return []
  return [
    {
      label: 'Nominal Barang',
      value: formatRupiah(current.nominal_barang),
      tone: 'text-slate-900',
    },
    {
      label: 'Total Dibayar',
      value: formatRupiah(current.total_dibayar),
      tone: 'text-emerald-700',
    },
    {
      label: 'Sisa Kurang Bayar',
      value: formatRupiah(current.sisa_kurang_bayar),
      tone: Number(current.sisa_kurang_bayar) > 0 ? 'text-amber-700' : 'text-slate-500',
    },
    {
      label: 'Lokasi Saat Ini',
      value: current.lokasi || '—',
      tone: 'text-slate-900',
    },
  ]
})

const placementColumns: DataTableColumn[] = [
  { key: 'tanggal', label: 'Tanggal', width: '9rem' },
  { key: 'lokasi', label: 'Lokasi' },
  { key: 'keterangan', label: 'Keterangan' },
  { key: 'created_by', label: 'Dicatat Oleh', width: '10rem' },
  { key: 'created_at', label: 'Dicatat Pada', width: '12rem' },
]

const installmentColumns: DataTableColumn[] = [
  { key: 'tanggal', label: 'Tanggal', width: '8rem' },
  { key: 'nomor', label: 'Nomor Angsuran', width: '10rem' },
  { key: 'nominal', label: 'Nominal Bayar', align: 'right' },
  { key: 'sisa', label: 'Sisa Setelah Bayar', align: 'right' },
  { key: 'sumber', label: 'Sumber Dana' },
  { key: 'keterangan', label: 'Keterangan' },
  { key: 'status', label: 'Status', width: '7rem' },
  { key: 'actions', label: 'Aksi', align: 'right', width: '5rem' },
]
</script>

<template>
  <div class="space-y-5">
    <div>
      <RouterLink
        :to="{ name: 'keuangan-inventaris' }"
        class="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-700"
      >
        <ArrowLeft class="h-3.5 w-3.5" />
        Kembali ke Inventaris
      </RouterLink>
    </div>

    <PageHeader
      :title="item?.nama_barang ?? 'Detail Barang Inventaris'"
      :description="
        item
          ? `Diterima dari ${item.diterima_dari || '—'} · dicatat oleh ${item.created_by_name || '—'}.`
          : 'Detail barang inventaris beserta riwayat penempatan dan angsuran.'
      "
    >
      <template #actions>
        <button
          v-can="'keuangan.inventaris.penempatan'"
          v-if="item"
          type="button"
          class="btn btn-secondary"
          @click="placementOpen = true"
        >
          <MapPin class="h-4 w-4" />
          Catat Penempatan
        </button>
        <button
          v-can="'keuangan.inventaris.angsuran'"
          v-if="item"
          type="button"
          class="btn btn-primary"
          :disabled="isLunas"
          :title="isLunas ? 'Barang sudah LUNAS' : 'Catat pembayaran angsuran'"
          @click="angsuranOpen = true"
        >
          <HandCoins class="h-4 w-4" />
          Bayar Angsuran
        </button>
      </template>
    </PageHeader>

    <div
      v-if="loading && !item"
      class="card flex items-center justify-center gap-2 py-12 text-sm text-slate-500"
    >
      <Loader2 class="h-4 w-4 animate-spin" />
      Memuat detail barang inventaris…
    </div>

    <div v-else-if="error && !item" class="card p-6">
      <InlineAlert :message="error" />
      <button type="button" class="btn btn-secondary mt-3" @click="loadItem">Coba lagi</button>
    </div>

    <template v-else-if="item">
      <div class="flex flex-wrap items-center gap-2">
        <span
          class="badge ring-1 ring-inset"
          :class="inventoryStatusTones[item.status] ?? 'bg-slate-100 text-slate-600 ring-slate-200'"
        >
          {{ inventoryStatusLabels[item.status] ?? item.status }}
        </span>
        <span class="badge bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200">
          Diterima dari: {{ item.diterima_dari || '—' }}
        </span>
        <span
          v-if="item.created_at"
          class="badge bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200"
        >
          Dibuat {{ formatDateTime(item.created_at) }}
        </span>
      </div>

      <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div v-for="card in infoCards" :key="card.label" class="card px-4 py-3.5">
          <p class="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            {{ card.label }}
          </p>
          <p class="mt-0.5 truncate text-base font-semibold tabular-nums" :class="card.tone">
            {{ card.value }}
          </p>
        </div>
      </div>

      <div v-if="isLunas" class="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-700">
        Barang ini sudah LUNAS. Penempatan tetap dapat dicatat, namun pembayaran angsuran baru
        tidak tersedia.
      </div>

      <!-- Riwayat penempatan -->
      <div class="card overflow-hidden">
        <div class="card-header">
          <div>
            <h3 class="card-title">Riwayat Penempatan</h3>
            <p class="mt-0.5 text-xs text-slate-500">
              Riwayat immutable; penempatan baru memperbarui lokasi barang ke lokasi terbaru.
            </p>
          </div>
          <button
            type="button"
            class="btn btn-secondary px-3 py-1.5"
            :disabled="loading"
            title="Muat ulang"
            @click="loadItem"
          >
            <RefreshCw class="h-3.5 w-3.5" :class="loading ? 'animate-spin' : ''" />
          </button>
        </div>

        <DataTable
          :columns="placementColumns"
          :items="item.riwayat_penempatan ?? []"
          empty-title="Belum ada riwayat penempatan"
          empty-description="Penempatan awal tercatat otomatis saat barang ditambahkan."
        >
          <template #row="{ item: placement }">
            <td class="px-4 py-3 whitespace-nowrap text-slate-600">
              {{ (placement as PlacementData).tanggal }}
            </td>
            <td class="px-4 py-3 font-medium text-slate-800">
              {{ (placement as PlacementData).lokasi }}
            </td>
            <td class="max-w-xs px-4 py-3">
              <p class="truncate text-slate-600" :title="(placement as PlacementData).keterangan">
                {{ (placement as PlacementData).keterangan || '—' }}
              </p>
            </td>
            <td class="px-4 py-3 text-slate-600">
              {{ (placement as PlacementData).created_by_name || '—' }}
            </td>
            <td class="px-4 py-3 whitespace-nowrap text-slate-600">
              {{ formatDateTime((placement as PlacementData).created_at) }}
            </td>
          </template>
        </DataTable>
      </div>

      <!-- Riwayat angsuran -->
      <div class="card overflow-hidden">
        <div class="card-header">
          <div>
            <h3 class="card-title">Riwayat Angsuran</h3>
            <p class="mt-0.5 text-xs text-slate-500">
              Pembayaran dari sub-dana aktif beserta status pembalikan.
            </p>
          </div>
        </div>

        <DataTable
          :columns="installmentColumns"
          :items="item.riwayat_angsuran ?? []"
          empty-title="Belum ada pembayaran angsuran"
          empty-description="Catat pembayaran angsuran pertama menggunakan tombol Bayar Angsuran."
        >
          <template #row="{ item: installment }">
            <td class="px-4 py-3 whitespace-nowrap text-slate-600">
              {{ (installment as InstallmentData).tanggal }}
            </td>
            <td class="px-4 py-3 whitespace-nowrap">
              <p class="font-mono text-xs font-semibold text-slate-800">
                {{ (installment as InstallmentData).nomor_angsuran || '—' }}
              </p>
            </td>
            <td class="px-4 py-3 text-right font-semibold tabular-nums text-slate-800">
              {{ formatRupiah((installment as InstallmentData).nominal_bayar) }}
            </td>
            <td class="px-4 py-3 text-right tabular-nums text-slate-600">
              {{ formatRupiah((installment as InstallmentData).sisa_setelah_bayar) }}
            </td>
            <td class="px-4 py-3 text-slate-600">
              {{ (installment as InstallmentData).sumber_dana?.nama || '—' }}
            </td>
            <td class="max-w-xs px-4 py-3">
              <p
                class="truncate text-slate-600"
                :title="(installment as InstallmentData).keterangan"
              >
                {{ (installment as InstallmentData).keterangan || '—' }}
              </p>
              <p
                v-if="(installment as InstallmentData).reversal_of_id"
                class="mt-0.5 text-[11px] font-medium text-slate-400"
              >
                Baris pembalik angsuran
              </p>
              <p
                v-if="(installment as InstallmentData).reversal_reason"
                class="mt-0.5 truncate text-[11px] text-rose-500"
                :title="(installment as InstallmentData).reversal_reason"
              >
                Alasan: {{ (installment as InstallmentData).reversal_reason }}
              </p>
              <span
                v-if="(installment as InstallmentData).causes_negative"
                class="mt-1 inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-200"
              >
                Saldo minus
              </span>
            </td>
            <td class="px-4 py-3">
              <span
                class="badge whitespace-nowrap ring-1 ring-inset"
                :class="
                  installmentStatusConfig((installment as InstallmentData).status).classes
                "
              >
                <span
                  class="h-1.5 w-1.5 rounded-full"
                  :class="installmentStatusConfig((installment as InstallmentData).status).dot"
                />
                {{ installmentStatusConfig((installment as InstallmentData).status).label }}
              </span>
            </td>
            <td class="px-4 py-3 text-right">
              <button
                v-if="canReverseInstallment(installment as InstallmentData)"
                type="button"
                class="btn btn-secondary px-2.5 py-1.5 text-rose-700"
                title="Balik angsuran"
                @click="openReverse(installment as InstallmentData)"
              >
                <ShieldAlert class="h-3.5 w-3.5" />
                <span class="sr-only">Balik angsuran</span>
              </button>
            </td>
          </template>
        </DataTable>
      </div>
    </template>

    <PenempatanModal
      :open="placementOpen"
      :item="item"
      @close="placementOpen = false"
      @saved="handleSaved"
    />

    <AngsuranModal
      :open="angsuranOpen"
      :item="item"
      @close="angsuranOpen = false"
      @saved="handleSaved"
    />

    <PembalikanAngsuranModal
      :open="reverseOpen"
      :installment="selectedInstallment"
      @close="reverseOpen = false"
      @saved="handleSaved"
    />
  </div>
</template>
