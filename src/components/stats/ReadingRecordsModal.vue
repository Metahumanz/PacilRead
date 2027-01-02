<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import {
  deleteReadingStatRecord,
  fetchAllReadingStatRecords,
  formatDuration,
  getReadingStatsSyncSummary,
  updateReadingStatRecord,
  uploadReadingStatsSnapshot,
  type ReadingStatRecordView,
  type ReadingStatsSyncSummary,
} from '../../composables/useReadingStats'
import { confirmDialog } from '../../composables/useConfirmDialog'
import { notifyError, notifySuccess } from '../../composables/useNotifications'
import AppIcon from '../common/AppIcon.vue'

const props = defineProps<{
  open: boolean
  isModern: boolean
  syncing: boolean
  bookId: number | null
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'sync-pull'): void
  (e: 'changed'): void
}>()

const loading = ref(false)
const uploading = ref(false)
const filterMode = ref<'all' | 'anomalous' | 'local'>('all')
const query = ref('')
const records = ref<ReadingStatRecordView[]>([])
const summary = ref<ReadingStatsSyncSummary | null>(null)
const editingKey = ref<string | null>(null)
const editMinutes = ref(0)
const editChars = ref(0)
const saving = ref(false)

const recordKey = (r: ReadingStatRecordView) => `${r.date}|${r.sourceDeviceId}|${r.bookIdentity}`

const load = async () => {
  loading.value = true
  try {
    const [sum, list] = await Promise.all([
      getReadingStatsSyncSummary(),
      fetchAllReadingStatRecords(props.bookId),
    ])
    summary.value = sum
    records.value = list
  } finally {
    loading.value = false
  }
}

watch(() => [props.open, props.bookId], ([isOpen]) => {
  if (isOpen) {
    editingKey.value = null
    void load()
  }
})

const filteredRecords = computed(() => {
  const q = query.value.trim().toLowerCase()
  return records.value.filter(r => {
    if (filterMode.value === 'anomalous' && !r.isAnomalous) return false
    if (filterMode.value === 'local' && !r.isLocalDevice) return false
    if (q) {
      return r.bookTitle.toLowerCase().includes(q)
        || r.bookAuthor.toLowerCase().includes(q)
        || r.date.includes(q)
    }
    return true
  })
})

const handleUploadSnapshot = async () => {
  if (uploading.value || !summary.value?.webdavStatsEnabled) return
  uploading.value = true
  try {
    await uploadReadingStatsSnapshot()
    notifySuccess('已上传本机阅读统计快照')
    await load()
  } catch (err) {
    notifyError(err instanceof Error ? err.message : '上传快照失败')
  } finally {
    uploading.value = false
  }
}

const startEdit = (r: ReadingStatRecordView) => {
  editingKey.value = recordKey(r)
  editMinutes.value = Math.max(0, Math.round(r.durationSeconds / 60))
  editChars.value = Math.max(0, Math.round(r.charCount))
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
      editingKey.value = null
      notifySuccess('已修正该条记录')
      await load()
      emit('changed')
    }
  } catch (err) {
    notifyError(err instanceof Error ? err.message : '修正失败')
  } finally {
    saving.value = false
  }
}

const removeRecord = async (r: ReadingStatRecordView) => {
  const confirmed = await confirmDialog({
    title: '删除阅读记录',
    message: `确定删除 ${r.date}《${r.bookTitle}》的 ${formatDuration(r.durationSeconds)} 记录吗？${r.isLocalDevice ? '' : '（注意：远端设备记录在下一次云端拉取时可能被恢复）'}`,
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
      notifySuccess('已删除记录')
      await load()
      emit('changed')
    }
  } catch (err) {
    notifyError(err instanceof Error ? err.message : '删除失败')
  }
}

const handleKeydown = (e: KeyboardEvent) => {
  if (props.open && e.key === 'Escape') emit('close')
}

onMounted(() => window.addEventListener('keydown', handleKeydown))
onUnmounted(() => window.removeEventListener('keydown', handleKeydown))
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div
        v-if="open"
        class="fixed inset-0 app-modal-backdrop z-[1000] flex items-center justify-center p-3 sm:p-6"
        @click.self="emit('close')"
      >
        <div
          class="w-full max-w-[780px] max-h-[calc(100dvh-28px)] flex flex-col overflow-hidden text-[var(--app-text)]"
          :class="isModern ? 'modern-dialog-card' : 'app-card app-card-strong'"
          role="dialog"
          aria-modal="true"
          aria-labelledby="records-modal-title"
        >
          <!-- Header -->
          <div class="flex items-center justify-between gap-4 px-5 py-4 border-b border-[var(--app-border)] shrink-0">
            <div>
              <h3 id="records-modal-title" class="app-title text-[17px] font-semibold">同步与记录管理</h3>
              <p class="app-muted text-[12px] mt-0.5">查看多设备同步状态，排查并修正异常阅读时长记录</p>
            </div>
            <button
              type="button"
              :class="isModern ? 'modern-dialog-close' : 'app-icon-button w-9 h-9 flex items-center justify-center'"
              aria-label="关闭窗口"
              @click="emit('close')"
            >
              <AppIcon name="x" :size="15" />
            </button>
          </div>

          <div class="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-4 sm:p-5 space-y-5">
            <!-- Sync Status Summary Card -->
            <div v-if="summary" class="app-card p-4 space-y-3.5">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <AppIcon name="cloud" :size="16" class="text-[var(--app-accent)]" />
                  <span class="text-[13.5px] font-semibold app-title">WebDAV 双向同步状态</span>
                  <span
                    class="app-badge px-2 py-0.5 text-[10.5px]"
                    :class="summary.webdavStatsEnabled ? 'is-active' : ''"
                  >
                    {{ summary.webdavStatsEnabled ? '已启用' : '未启用' }}
                  </span>
                </div>
                <span class="text-[11px] app-muted font-mono">本机 ID: {{ summary.shortDeviceId }}</span>
              </div>

              <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div class="rounded-[10px] border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-2.5">
                  <span class="block text-[10.5px] app-muted">本地记录</span>
                  <strong class="block text-[16px] font-bold app-title mt-0.5">{{ summary.localRecordCount }}</strong>
                </div>
                <div class="rounded-[10px] border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-2.5">
                  <span class="block text-[10.5px] app-muted">汇总记录</span>
                  <strong class="block text-[16px] font-bold app-title mt-0.5">{{ summary.totalRecordCount }}</strong>
                </div>
                <div class="rounded-[10px] border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-2.5">
                  <span class="block text-[10.5px] app-muted">来源设备</span>
                  <strong class="block text-[16px] font-bold app-title mt-0.5">{{ summary.deviceCount }} 台</strong>
                </div>
                <div class="rounded-[10px] border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-2.5">
                  <span class="block text-[10.5px] app-muted">疑似异常 (≥8h)</span>
                  <strong class="block text-[16px] font-bold mt-0.5" :class="summary.anomalousCount > 0 ? 'text-amber-500' : 'app-title'">
                    {{ summary.anomalousCount }}
                  </strong>
                </div>
              </div>

              <div class="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  class="app-button app-button-primary modern-ctrl-sm px-3.5 text-[12px] gap-1.5 disabled:opacity-45"
                  :disabled="syncing || !summary.webdavStatsEnabled"
                  @click="emit('sync-pull'); load()"
                >
                  <AppIcon :name="syncing ? 'loader' : 'download'" :size="13" :class="{ 'animate-spin': syncing }" />
                  <span>{{ syncing ? '同步中...' : '从云端拉取合并' }}</span>
                </button>
                <button
                  type="button"
                  class="app-button modern-ctrl-sm px-3.5 text-[12px] gap-1.5 disabled:opacity-45"
                  :disabled="uploading || !summary.webdavStatsEnabled"
                  @click="handleUploadSnapshot"
                >
                  <AppIcon :name="uploading ? 'loader' : 'upload'" :size="13" :class="{ 'animate-spin': uploading }" />
                  <span>{{ uploading ? '上传中...' : '上传本机快照' }}</span>
                </button>
                <span v-if="summary.latestUpdatedAt" class="text-[11px] app-muted ml-auto">
                  最近更新：{{ new Date(summary.latestUpdatedAt).toLocaleString() }}
                </span>
              </div>
            </div>

            <!-- Filter Bar -->
            <div class="flex flex-wrap items-center gap-2">
              <div class="inline-flex items-center p-0.5 rounded-full border border-[var(--app-border)] bg-[var(--app-surface-secondary)]">
                <button
                  v-for="opt in [
                    { key: 'all', label: '全部' },
                    { key: 'anomalous', label: '疑似异常' },
                    { key: 'local', label: '仅本机' },
                  ]"
                  :key="opt.key"
                  type="button"
                  class="rounded-full px-3 py-1 text-[11.5px] font-medium transition-colors"
                  :class="filterMode === opt.key ? 'bg-[var(--app-accent)] text-[var(--app-text-on-primary)]' : 'app-muted hover:text-[var(--app-text)]'"
                  @click="filterMode = opt.key as 'all' | 'anomalous' | 'local'"
                >
                  {{ opt.label }}
                </button>
              </div>

              <div class="relative flex-1 min-w-[160px] max-w-[260px] ml-auto">
                <AppIcon name="search" :size="13" class="absolute left-3 top-1/2 -translate-y-1/2 opacity-55 pointer-events-none" />
                <input
                  v-model="query"
                  type="text"
                  placeholder="搜索书名或日期..."
                  class="app-input w-full !rounded-full pl-8 pr-3 py-1.5 text-[12px]"
                />
              </div>
            </div>

            <!-- Records List -->
            <div v-if="loading" class="py-10 text-center text-[13px] app-muted">正在加载记录...</div>
            <div v-else-if="filteredRecords.length === 0" class="app-card py-10 text-center text-[12.5px] app-muted">
              当前筛选条件下没有记录
            </div>
            <div v-else class="app-card app-divide-y overflow-hidden">
              <div v-for="rec in filteredRecords" :key="recordKey(rec)" class="p-3.5 flex flex-col gap-2">
                <div class="flex flex-wrap items-center gap-3">
                  <div class="min-w-0 flex-1">
                    <div class="flex flex-wrap items-center gap-1.5">
                      <span class="font-mono text-[11.5px] app-accent-text font-semibold">{{ rec.date }}</span>
                      <span class="text-[13px] font-semibold app-title truncate">{{ rec.bookTitle }}</span>
                      <span class="app-badge px-1.5 py-0.5 text-[10px]">{{ rec.isLocalDevice ? '本机' : `设备 ${rec.shortDeviceId}` }}</span>
                      <span v-if="rec.isAnomalous" class="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-500">
                        ≥8h 异常
                      </span>
                    </div>
                    <div class="text-[11.5px] app-muted mt-0.5">
                      {{ rec.bookAuthor }} · {{ formatDuration(rec.durationSeconds) }} · {{ rec.charCount.toLocaleString('zh-CN') }} 字
                    </div>
                  </div>
                  <div v-if="editingKey !== recordKey(rec)" class="flex items-center gap-1.5 shrink-0">
                    <button type="button" class="app-button px-2.5 py-1 text-[11.5px]" @click="startEdit(rec)">修正</button>
                    <button type="button" class="app-button app-button-danger px-2.5 py-1 text-[11.5px]" @click="removeRecord(rec)">删除</button>
                  </div>
                </div>

                <div v-if="editingKey === recordKey(rec)" class="flex flex-wrap items-end gap-2 pt-1">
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
                  <button type="button" class="app-button px-3 py-1.5 text-[12px]" @click="editingKey = null">取消</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
