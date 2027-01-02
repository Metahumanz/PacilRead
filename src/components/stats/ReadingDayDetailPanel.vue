<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  deleteReadingStatRecord,
  formatDuration,
  updateReadingStatRecord,
  type ReadingStatRecordView,
} from '../../composables/useReadingStats'
import { notifyError, notifySuccess } from '../../composables/useNotifications'
import { confirmDialog } from '../../composables/useConfirmDialog'
import AppIcon from '../common/AppIcon.vue'
import BookCover from '../common/BookCover.vue'

const props = defineProps<{
  date: string
  records: ReadingStatRecordView[]
  loading: boolean
  isBookScope: boolean
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'open-book', bookId: number): void
  (e: 'changed'): void
}>()

const editingKey = ref<string | null>(null)
const editMinutes = ref(0)
const editChars = ref(0)
const saving = ref(false)

const recordKey = (r: ReadingStatRecordView) => `${r.date}|${r.sourceDeviceId}|${r.bookIdentity}`

const totalSeconds = computed(() => props.records.reduce((s, r) => s + r.durationSeconds, 0))
const totalChars = computed(() => props.records.reduce((s, r) => s + r.charCount, 0))

watch(() => props.date, () => {
  editingKey.value = null
})

const startEdit = (r: ReadingStatRecordView) => {
  editingKey.value = recordKey(r)
  editMinutes.value = Math.max(0, Math.round(r.durationSeconds / 60))
  editChars.value = Math.max(0, Math.round(r.charCount))
}

const cancelEdit = () => {
  editingKey.value = null
}

const saveEdit = async (r: ReadingStatRecordView) => {
  if (saving.value) return
  saving.value = true
  try {
    const ok = await updateReadingStatRecord(
      { date: r.date, sourceDeviceId: r.sourceDeviceId, bookIdentity: r.bookIdentity },
      { durationSeconds: Math.max(0, Math.round(editMinutes.value)) * 60, charCount: Math.max(0, Math.round(editChars.value)) },
    )
    if (ok) {
      notifySuccess('已修正该条阅读记录')
      editingKey.value = null
      emit('changed')
    }
  } catch (err) {
    notifyError(err instanceof Error ? err.message : '保存失败')
  } finally {
    saving.value = false
  }
}

const removeRecord = async (r: ReadingStatRecordView) => {
  const confirmed = await confirmDialog({
    title: '删除阅读记录',
    message: `确定删除 ${r.date}《${r.bookTitle}》的 ${formatDuration(r.durationSeconds)} 阅读记录吗？`,
    confirmText: '删除',
    tone: 'danger',
  })
  if (!confirmed) return
  try {
    const ok = await deleteReadingStatRecord({
      date: r.date,
      sourceDeviceId: r.sourceDeviceId,
      bookIdentity: r.bookIdentity,
    })
    if (ok) {
      notifySuccess('已删除该条阅读记录')
      emit('changed')
    }
  } catch (err) {
    notifyError(err instanceof Error ? err.message : '删除失败')
  }
}
</script>

<template>
  <div class="app-card p-4 sm:p-5 border border-[color-mix(in_srgb,var(--app-accent)_32%,var(--app-border))]">
    <div class="flex flex-wrap items-center justify-between gap-2 mb-3.5">
      <div class="flex flex-wrap items-center gap-2 min-w-0">
        <AppIcon name="calendar" :size="15" class="text-[var(--app-accent)] shrink-0" />
        <h4 class="text-[14px] font-semibold app-title">{{ date }} 当日明细</h4>
        <span class="app-badge px-2 py-0.5 text-[11px] font-medium">{{ formatDuration(totalSeconds) }}</span>
        <span v-if="totalChars > 0" class="app-badge px-2 py-0.5 text-[11px]">{{ totalChars.toLocaleString('zh-CN') }} 字</span>
      </div>
      <button
        type="button"
        class="app-icon-button w-7 h-7 flex items-center justify-center rounded-full shrink-0"
        title="收起当日明细"
        aria-label="收起当日明细"
        @click="emit('close')"
      >
        <AppIcon name="x" :size="14" />
      </button>
    </div>

    <div v-if="loading" class="py-6 text-center text-[12.5px] app-muted flex items-center justify-center gap-2">
      <AppIcon name="loader" :size="14" class="animate-spin" />
      <span>正在加载当日记录...</span>
    </div>

    <div v-else-if="records.length === 0" class="py-6 text-center text-[12.5px] app-muted">
      {{ date }} 没有阅读时长记录
    </div>

    <div v-else class="app-divide-y">
      <div
        v-for="rec in records"
        :key="recordKey(rec)"
        class="py-3 first:pt-1 last:pb-1 flex flex-col gap-2.5"
      >
        <div class="flex flex-wrap items-center gap-3">
          <button
            v-if="!isBookScope && rec.localBookId"
            type="button"
            class="shrink-0 rounded-[8px] overflow-hidden border border-[var(--app-border)]"
            @click="emit('open-book', rec.localBookId)"
          >
            <BookCover class="w-9 h-12" :cover-path="rec.coverPath" :title="rec.bookTitle" />
          </button>
          <div class="flex-1 min-w-[140px]">
            <div class="flex flex-wrap items-center gap-1.5 min-w-0">
              <button
                v-if="!isBookScope && rec.localBookId"
                type="button"
                class="text-[13.5px] font-semibold app-title truncate hover:text-[var(--app-accent)] transition-colors text-left"
                @click="emit('open-book', rec.localBookId)"
              >
                {{ rec.bookTitle }}
              </button>
              <span v-else class="text-[13.5px] font-semibold app-title truncate">{{ rec.bookTitle }}</span>
              <span class="app-badge px-1.5 py-0.5 text-[10px]">{{ rec.isLocalDevice ? '本机' : `设备 ${rec.shortDeviceId}` }}</span>
              <span v-if="rec.isAnomalous" class="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-500 inline-flex items-center gap-1">
                <AppIcon name="alert-circle" :size="10" />
                <span>疑似偏长</span>
              </span>
            </div>
            <div class="text-[11.5px] app-muted mt-0.5">
              {{ rec.bookAuthor }} · {{ formatDuration(rec.durationSeconds) }} · {{ rec.charCount.toLocaleString('zh-CN') }} 字
            </div>
          </div>

          <div v-if="editingKey !== recordKey(rec)" class="flex items-center gap-1.5 shrink-0 ml-auto">
            <button type="button" class="app-button px-2.5 py-1 text-[11.5px] inline-flex items-center gap-1" @click="startEdit(rec)">
              <AppIcon name="edit" :size="12" />
              <span>修正</span>
            </button>
            <button type="button" class="app-button app-button-danger px-2.5 py-1 text-[11.5px] inline-flex items-center gap-1" @click="removeRecord(rec)">
              <AppIcon name="trash" :size="12" />
              <span>删除</span>
            </button>
          </div>
        </div>

        <div v-if="editingKey === recordKey(rec)" class="flex flex-wrap items-end gap-2.5 pl-0 sm:pl-12">
          <label class="flex flex-col gap-1">
            <span class="text-[11px] app-muted">时长（分钟）</span>
            <input v-model.number="editMinutes" type="number" min="0" step="1" class="app-input w-24 px-2.5 py-1 text-[12px]" />
          </label>
          <label class="flex flex-col gap-1">
            <span class="text-[11px] app-muted">字数</span>
            <input v-model.number="editChars" type="number" min="0" step="100" class="app-input w-28 px-2.5 py-1 text-[12px]" />
          </label>
          <button type="button" class="app-button app-button-primary px-3 py-1.5 text-[12px]" :disabled="saving" @click="saveEdit(rec)">
            {{ saving ? '保存中...' : '保存' }}
          </button>
          <button type="button" class="app-button px-3 py-1.5 text-[12px]" :disabled="saving" @click="cancelEdit">
            取消
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
