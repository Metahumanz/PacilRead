<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import type { UseBookshelfReturn } from '../../composables/useBookshelf'
import { useAppTheme } from '../../composables/useAppTheme'
import AppIcon from '../common/AppIcon.vue'

const props = defineProps<{
  bookshelf: UseBookshelfReturn
}>()

const { appUiMode } = useAppTheme()
const isModern = computed(() => appUiMode.value === 'modern')

const {
  showFolderImport,
  folderImportRoot,
  folderImportItems,
  folderImportScanning,
  folderImportRunning,
  folderImportFinished,
  folderImportFailedItems,
  folderImportProgress,
  closeFolderImport,
  runFolderImport,
  retryFailedFolderImports,
} = props.bookshelf

const attachFolderTags = ref(true)
const skipDuplicates = ref(true)
const selectedPaths = ref<Set<string>>(new Set())

watch(folderImportItems, (items) => {
  const next = new Set<string>()
  for (const item of items) {
    if (!skipDuplicates.value || !item.duplicateMatch) {
      next.add(item.filePath)
    }
  }
  selectedPaths.value = next
})

watch(skipDuplicates, (skip) => {
  if (!skip) return
  const next = new Set(selectedPaths.value)
  for (const item of folderImportItems.value) {
    if (item.duplicateMatch) next.delete(item.filePath)
  }
  selectedPaths.value = next
})

const selectedCount = computed(() => selectedPaths.value.size)

const toggleFile = (filePath: string) => {
  if (folderImportRunning.value) return
  const next = new Set(selectedPaths.value)
  if (next.has(filePath)) next.delete(filePath)
  else next.add(filePath)
  selectedPaths.value = next
}

const selectAll = () => {
  if (folderImportRunning.value) return
  selectedPaths.value = new Set(
    folderImportItems.value
      .filter(item => !skipDuplicates.value || !item.duplicateMatch)
      .map(item => item.filePath),
  )
}

const clearAll = () => {
  if (folderImportRunning.value) return
  selectedPaths.value = new Set()
}

const formatSize = (bytes: number) => {
  if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(1)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

const progressPercent = computed(() => {
  if (folderImportProgress.value.total <= 0) return 0
  return Math.round((folderImportProgress.value.current / folderImportProgress.value.total) * 100)
})

const startImport = () => {
  void runFolderImport(Array.from(selectedPaths.value), {
    attachFolderTags: attachFolderTags.value,
    skipDuplicates: skipDuplicates.value,
  })
}

const handleKeydown = (e: KeyboardEvent) => {
  if (!showFolderImport.value || e.key !== 'Escape') return
  e.preventDefault()
  e.stopImmediatePropagation()
  e.stopPropagation()
  if (!folderImportRunning.value) closeFolderImport()
}

onMounted(() => window.addEventListener('keydown', handleKeydown, true))
onUnmounted(() => window.removeEventListener('keydown', handleKeydown, true))
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div
        v-if="showFolderImport"
        class="fixed inset-0 app-modal-backdrop z-[210] flex items-center justify-center p-3 sm:p-6"
        @click.self="closeFolderImport"
        @wheel.stop
      >
        <div
          class="w-full max-w-2xl p-5 max-h-[88vh] flex flex-col text-[var(--app-text)]"
          :class="isModern ? 'modern-dialog-card' : 'app-card app-card-strong shadow-2xl'"
          role="dialog"
          aria-modal="true"
          aria-labelledby="folder-import-title"
        >
          <div class="flex items-start justify-between gap-4 mb-3">
            <div class="min-w-0">
              <h3 id="folder-import-title" class="text-[16px] font-semibold app-title">文件夹批量导入</h3>
              <p class="text-[12px] app-muted mt-0.5 truncate" :title="folderImportRoot">
                {{ folderImportRoot }}
              </p>
            </div>
            <button
              type="button"
              :class="isModern ? 'modern-dialog-close' : 'app-icon-button w-7 h-7 flex items-center justify-center shrink-0'"
              :disabled="folderImportRunning"
              aria-label="关闭弹窗"
              @click="closeFolderImport"
            >
              <AppIcon name="x" :size="15" />
            </button>
          </div>

        <!-- Options -->
        <div class="flex flex-wrap items-center justify-between gap-3 py-2.5 px-3 rounded-xl bg-[var(--app-surface-secondary)] mb-3">
          <div class="flex flex-wrap items-center gap-4 text-[12.5px]">
            <label class="inline-flex items-center gap-2 cursor-pointer">
              <input v-model="attachFolderTags" type="checkbox" :disabled="folderImportRunning" class="accent-[var(--app-accent)]" />
              <span class="app-title">按目录层级自动添加标签</span>
            </label>
            <label class="inline-flex items-center gap-2 cursor-pointer">
              <input v-model="skipDuplicates" type="checkbox" :disabled="folderImportRunning" class="accent-[var(--app-accent)]" />
              <span class="app-title">跳过重复书籍</span>
            </label>
          </div>

          <div class="flex items-center gap-2 text-[12px]">
            <button type="button" class="app-button px-2.5 py-1" :disabled="folderImportRunning" @click="selectAll">全选</button>
            <button type="button" class="app-button px-2.5 py-1" :disabled="folderImportRunning" @click="clearAll">全不选</button>
          </div>
        </div>

        <!-- Scanning / Empty / File List -->
        <div class="flex-1 min-h-[200px] overflow-y-auto space-y-1.5 pr-1 custom-scrollbar">
          <div v-if="folderImportScanning" class="py-16 flex flex-col items-center gap-3">
            <AppIcon name="loader" :size="24" class="animate-spin text-[var(--app-accent)]" />
            <span class="text-[13px] app-muted">正在扫描文件夹内的 TXT / EPUB / PDF…</span>
          </div>

          <div v-else-if="folderImportItems.length === 0" class="py-16 text-center text-[13px] app-muted">
            该文件夹中没有找到可导入的书籍文件。
          </div>

          <div
            v-for="item in folderImportItems"
            v-else
            :key="item.filePath"
            class="p-2.5 rounded-xl border transition-colors cursor-pointer flex items-start gap-3"
            :class="selectedPaths.has(item.filePath)
              ? 'border-[var(--app-accent)] bg-[var(--app-accent-soft)]'
              : 'border-[var(--app-border)] bg-[var(--app-surface)]'"
            @click="toggleFile(item.filePath)"
          >
            <input
              type="checkbox"
              :checked="selectedPaths.has(item.filePath)"
              :disabled="folderImportRunning"
              class="mt-1 accent-[var(--app-accent)] pointer-events-none"
            />
            <div class="flex-1 min-w-0">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="text-[13px] font-medium app-title truncate">{{ item.fileName }}</span>
                <span class="app-badge px-1.5 py-0.5 text-[10px] uppercase">{{ item.format }}</span>
                <span class="text-[11px] app-muted font-mono">{{ formatSize(item.fileSize) }}</span>
                <span
                  v-if="item.duplicateMatch"
                  class="px-1.5 py-0.5 rounded-full text-[10.5px] bg-amber-500/15 text-amber-600 dark:text-amber-400"
                >
                  {{ item.duplicateMatch === 'exact_content' ? '内容已存在' : '同名同作者' }}
                </span>
              </div>

              <div class="flex flex-wrap items-center gap-1.5 mt-1">
                <span v-if="item.relativeDirectory" class="text-[11px] app-muted">{{ item.relativeDirectory }}/</span>
                <template v-if="attachFolderTags && item.folderTags.length > 0">
                  <span
                    v-for="tag in item.folderTags"
                    :key="tag"
                    class="app-chip px-2 py-0.5 text-[10.5px]"
                  >
                    # {{ tag }}
                  </span>
                </template>
              </div>
            </div>
          </div>
        </div>

        <!-- Progress Bar -->
        <div v-if="folderImportRunning" class="mt-3 pt-3 border-t border-[var(--app-border)] space-y-1.5">
          <div class="flex items-center justify-between text-[12px]">
            <span class="app-title truncate">正在导入：{{ folderImportProgress.currentTitle }}</span>
            <span class="app-muted font-mono shrink-0">{{ folderImportProgress.current }} / {{ folderImportProgress.total }}</span>
          </div>
          <div class="h-1.5 rounded-full bg-[var(--app-surface-secondary)] overflow-hidden">
            <div
              class="h-full bg-[var(--app-accent)] transition-all duration-150"
              :style="{ width: `${progressPercent}%` }"
            ></div>
          </div>
        </div>

        <!-- Failed Items List & Retry Notice -->
        <div
          v-if="folderImportFinished && !folderImportRunning && folderImportFailedItems.length > 0"
          class="mt-3 p-3 rounded-xl border border-[color-mix(in_srgb,var(--app-danger)_45%,transparent)] bg-[color-mix(in_srgb,var(--app-danger)_8%,transparent)] space-y-2"
        >
          <div class="flex items-center justify-between gap-2 text-[12.5px] font-medium text-[var(--app-danger)]">
            <span>导入完成：成功 {{ folderImportProgress.imported }} 本，跳过 {{ folderImportProgress.skipped }} 本，失败 {{ folderImportFailedItems.length }} 本</span>
          </div>
          <div class="max-h-28 overflow-y-auto space-y-1 pr-1 custom-scrollbar">
            <div
              v-for="failedItem in folderImportFailedItems"
              :key="failedItem.filePath"
              class="text-[11.5px] flex items-start justify-between gap-2"
            >
              <span class="app-title font-medium truncate">{{ failedItem.fileName }}</span>
              <span class="text-[var(--app-danger)] shrink-0 max-w-[60%] truncate" :title="failedItem.reason">{{ failedItem.reason }}</span>
            </div>
          </div>
        </div>

        <!-- Footer -->
        <div class="mt-4 pt-3 border-t border-[var(--app-border)] flex flex-wrap items-center justify-between gap-3">
          <span class="text-[12px] app-muted">
            已发现 {{ folderImportItems.length }} 个文件，已选 {{ selectedCount }} 个
          </span>
          <div class="flex items-center gap-2">
            <button
              type="button"
              class="app-button px-4 text-[13px]"
              :class="isModern ? 'modern-ctrl-md justify-center' : 'py-1.5'"
              :disabled="folderImportRunning"
              @click="closeFolderImport"
            >
              {{ folderImportFinished && folderImportFailedItems.length > 0 ? '关闭' : '取消' }}
            </button>
            <button
              v-if="folderImportFinished && !folderImportRunning && folderImportFailedItems.length > 0"
              type="button"
              data-testid="retry-failed-folder-import"
              class="app-button app-button-primary px-4 text-[13px]"
              :class="isModern ? 'modern-ctrl-md justify-center' : 'py-1.5'"
              @click="retryFailedFolderImports"
            >
              仅重试失败项 ({{ folderImportFailedItems.length }})
            </button>
            <button
              v-else
              type="button"
              data-testid="confirm-folder-import"
              class="app-button app-button-primary px-4 text-[13px]"
              :class="isModern ? 'modern-ctrl-md justify-center' : 'py-1.5'"
              :disabled="folderImportScanning || folderImportRunning || selectedCount === 0"
              @click="startImport"
            >
              {{ folderImportRunning ? '导入中…' : `开始导入 (${selectedCount})` }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </Transition>
  </Teleport>
</template>
