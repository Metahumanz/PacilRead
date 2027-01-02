<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import BookCover from '../common/BookCover.vue'
import AppIcon from '../common/AppIcon.vue'
import AnchoredMenu, { type AnchoredMenuItem } from '../common/AnchoredMenu.vue'
import BookshelfFilterBar from './BookshelfFilterBar.vue'
import AllTagsDialog from './AllTagsDialog.vue'
import BookMetadataDialog from './BookMetadataDialog.vue'
import FolderImportDialog from './FolderImportDialog.vue'
import ExistingTagSuggestionRow from './ExistingTagSuggestionRow.vue'
import {
  getBookFormatBadge,
  toggleTagInCommaString,
  type BookshelfSortOrder,
} from '../../utils/bookshelfManagement'
import type { BookDisplay, UseBookshelfReturn } from '../../composables/useBookshelf'

const props = defineProps<{
  bookshelf: UseBookshelfReturn
}>()

const searchInputRef = ref<HTMLInputElement | null>(null)
const addMenuButtonRef = ref<HTMLElement | null>(null)
const sortMenuButtonRef = ref<HTMLElement | null>(null)

const showAddMenu = ref(false)
const showSortMenu = ref(false)
const contextMenuState = ref<{
  open: boolean
  book: BookDisplay | null
  anchorEl: HTMLElement | null
  point: { x: number; y: number } | null
}>({
  open: false,
  book: null,
  anchorEl: null,
  point: null,
})

const {
  books,
  loading,
  importing,
  managementMode,
  selectedBookIds,
  selectedTags,
  showFilterPanel,
  batchWorking,
  showBatchClassification,
  classificationStep,
  classificationAction,
  classificationValue,
  classificationError,
  selectedClearSeries,
  selectedBooksSeriesList,
  searchQuery,
  viewMode,
  bookshelfSortOrder,
  bookshelfShowAddEntry,
  filteredBooks,
  tagCounts,
  hasActiveFilters,
  selectedCount,
  allFilteredSelected,
  bookshelfStatusText,
  addBook,
  openFolderImport,
  toggleSelectedTag,
  setViewMode,
  toggleFilterPanel,
  setSortOrder,
  setManagementMode,
  toggleSelectAllFiltered,
  handleBookClick,
  openBook,
  openBookMetadataEditor,
  clearFilters,
  openBatchClassification,
  closeBatchClassification,
  chooseClassificationAction,
  submitClassificationInput,
  submitClearSpecificSeries,
  submitClassificationStatus,
  batchDelete,
  batchExport,
  exportSingleBook,
  deleteBook,
  setCover,
  removeCover,
  togglePin,
  formatDate,
  formatChapter,
  formatProgressPercent,
} = props.bookshelf

watch(managementMode, () => {
  showAddMenu.value = false
  showSortMenu.value = false
  contextMenuState.value = { ...contextMenuState.value, open: false }
})

const activeFilterBadgeCount = computed(() => {
  let count = selectedTags.value.length
  if (props.bookshelf.selectedSeries.value) count++
  if (props.bookshelf.selectedStatus.value) count++
  return count
})

const addMenuItems = computed<AnchoredMenuItem[]>(() => [
  {
    key: 'import-file',
    label: '导入电子书文件',
    icon: 'file-plus',
    onSelect: () => { void addBook() },
  },
  {
    key: 'import-folder',
    label: '导入文件夹',
    icon: 'folder-plus',
    onSelect: () => { void openFolderImport() },
  },
])

const sortMenuItems = computed<AnchoredMenuItem[]>(() => {
  const options: Array<{ key: BookshelfSortOrder; label: string }> = [
    { key: 'recent', label: '最近阅读' },
    { key: 'title', label: '书名' },
    { key: 'progress', label: '阅读进度' },
  ]
  return options.map(opt => ({
    key: opt.key,
    label: opt.label,
    active: bookshelfSortOrder.value === opt.key,
    onSelect: () => { void setSortOrder(opt.key) },
  }))
})

const bookMenuItems = computed<AnchoredMenuItem[]>(() => {
  const book = contextMenuState.value.book
  if (!book) return []
  return [
    {
      key: 'open',
      label: '打开阅读',
      icon: 'book-open',
      onSelect: () => { openBook(book.id) },
    },
    {
      key: 'edit',
      label: '编辑信息与标签',
      icon: 'tag',
      onSelect: () => openBookMetadataEditor(book),
    },
    {
      key: 'pin',
      label: book.pinned ? '取消置顶' : '置顶',
      icon: 'pin',
      onSelect: () => { void togglePin(book) },
    },
    {
      key: 'set-cover',
      label: '设置封面',
      icon: 'image',
      onSelect: () => { void setCover(book.id) },
    },
    {
      key: 'remove-cover',
      label: '移除封面',
      icon: 'x',
      disabled: !book.coverFile,
      onSelect: () => { void removeCover(book.id) },
    },
    {
      key: 'export',
      label: '导出书籍',
      icon: 'download',
      onSelect: () => { void exportSingleBook(book.id) },
    },
    {
      key: 'delete',
      label: '删除书籍',
      icon: 'trash',
      danger: true,
      dividerBefore: true,
      onSelect: () => { void deleteBook(book.id) },
    },
  ]
})

const openBookCardMenu = (book: BookDisplay, event: MouseEvent) => {
  const target = event.currentTarget as HTMLElement | null
  contextMenuState.value = {
    open: true,
    book,
    anchorEl: target,
    point: null,
  }
}

const openBookContextMenu = (book: BookDisplay, event: MouseEvent) => {
  contextMenuState.value = {
    open: true,
    book,
    anchorEl: null,
    point: { x: event.clientX, y: event.clientY },
  }
}

const closeBookContextMenu = () => {
  contextMenuState.value = {
    open: false,
    book: null,
    anchorEl: null,
    point: null,
  }
}

const statusBadgeLabel = (status: string) => {
  if (status === 'finished') return '已读完'
  if (status === 'reading') return '阅读中'
  return '未读'
}

const toggleBatchClearSeries = (series: string) => {
  if (selectedClearSeries.value.includes(series)) {
    selectedClearSeries.value = selectedClearSeries.value.filter(item => item !== series)
  } else {
    selectedClearSeries.value = [...selectedClearSeries.value, series]
  }
}

const handleBatchSuggestionToggle = (tag: string) => {
  classificationValue.value = toggleTagInCommaString(classificationValue.value, tag)
}

defineExpose({
  focusSearch: () => {
    searchInputRef.value?.focus()
    searchInputRef.value?.select()
  },
})

const handleBatchDialogKeydown = (e: KeyboardEvent) => {
  if (!showBatchClassification.value || e.key !== 'Escape') return
  e.preventDefault()
  e.stopImmediatePropagation()
  e.stopPropagation()
  if (!batchWorking.value) closeBatchClassification()
}

onMounted(() => window.addEventListener('keydown', handleBatchDialogKeydown, true))
onUnmounted(() => window.removeEventListener('keydown', handleBatchDialogKeydown, true))
</script>

<template>
  <div class="pt-3 min-h-[calc(100vh-9rem)] md:min-h-[calc(100vh-5.5rem)] flex flex-col">
    <!-- Row 1: Title & Primary Actions -->
    <div class="flex flex-wrap items-center justify-between gap-4 mb-3.5">
      <div class="min-w-0">
        <h2 class="app-title text-[22px] font-semibold tracking-tight">我的书架</h2>
        <p class="app-muted text-[12.5px] mt-0.5">{{ bookshelfStatusText }}</p>
      </div>

      <div class="flex items-center gap-2 shrink-0">
        <button
          type="button"
          data-testid="toggle-management-mode"
          class="app-button modern-ctrl-md px-3.5 text-[13px] gap-1.5"
          :class="{ 'app-button-primary': managementMode }"
          @click="setManagementMode(!managementMode)"
        >
          <AppIcon :name="managementMode ? 'check' : 'sliders'" :size="14" />
          <span class="whitespace-nowrap">{{ managementMode ? '完成' : '管理' }}</span>
        </button>

        <button
          v-if="bookshelfShowAddEntry && !managementMode"
          ref="addMenuButtonRef"
          type="button"
          data-testid="bookshelf-add-menu-trigger"
          :disabled="importing"
          class="app-button app-button-primary modern-ctrl-md px-3.5 text-[13px] gap-1.5 disabled:opacity-45"
          @click="showAddMenu = !showAddMenu"
        >
          <AppIcon v-if="importing" name="loader" :size="14" class="animate-spin" />
          <AppIcon v-else name="plus" :size="14" />
          <span class="whitespace-nowrap">{{ importing ? '导入中...' : '添加' }}</span>
        </button>
      </div>
    </div>

    <!-- Row 2: Search & Icon-only Utility Group -->
    <div class="flex flex-wrap items-center gap-2.5 mb-4">
      <div class="relative flex-1 min-w-[160px]">
        <AppIcon
          name="search"
          :size="15"
          class="absolute left-3.5 top-1/2 -translate-y-1/2 opacity-55 pointer-events-none z-10"
        />
        <input
          ref="searchInputRef"
          v-model="searchQuery"
          type="text"
          placeholder="搜索书名、作者或标签..."
          class="app-input modern-ctrl-md w-full !rounded-full pl-9 pr-9 text-[13px]"
        />
        <button
          v-if="searchQuery"
          type="button"
          class="app-icon-button absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center rounded-full"
          title="清空搜索"
          aria-label="清空搜索"
          @click="searchQuery = ''"
        >
          <AppIcon name="x" :size="12" />
        </button>
      </div>

      <!-- Pure Icon Utility Group (All strictly 36px high) -->
      <div class="flex items-center gap-2 shrink-0 ml-auto">
        <button
          type="button"
          data-testid="bookshelf-filter-toggle"
          class="app-button modern-icon-btn-md relative"
          :class="{ 'app-button-primary': showFilterPanel || hasActiveFilters }"
          title="筛选书籍"
          aria-label="筛选书籍"
          @click="toggleFilterPanel"
        >
          <AppIcon name="filter" :size="15" />
          <span
            v-if="activeFilterBadgeCount > 0"
            class="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[var(--app-accent)] text-[var(--app-text-on-primary)] text-[10px] font-semibold leading-none flex items-center justify-center ring-2 ring-[var(--app-surface)]"
          >
            {{ activeFilterBadgeCount }}
          </span>
        </button>

        <button
          ref="sortMenuButtonRef"
          type="button"
          data-testid="bookshelf-sort-trigger"
          class="app-button modern-icon-btn-md"
          :class="{ 'app-button-primary': showSortMenu }"
          title="排序方式"
          aria-label="排序方式"
          @click="showSortMenu = !showSortMenu"
        >
          <AppIcon name="arrow-up-down" :size="15" />
        </button>

        <div class="app-card modern-segmented shrink-0" role="group" aria-label="视图模式">
          <button
            type="button"
            class="modern-segmented-btn"
            :class="viewMode === 'grid' ? 'bg-[var(--app-accent)] text-[var(--app-text-on-primary)]' : 'app-muted hover:text-[var(--app-text)]'"
            title="网格视图"
            aria-label="网格视图"
            @click="setViewMode('grid')"
          >
            <AppIcon name="grid" :size="15" />
          </button>
          <button
            type="button"
            class="modern-segmented-btn"
            :class="viewMode === 'list' ? 'bg-[var(--app-accent)] text-[var(--app-text-on-primary)]' : 'app-muted hover:text-[var(--app-text)]'"
            title="列表视图"
            aria-label="列表视图"
            @click="setViewMode('list')"
          >
            <AppIcon name="list" :size="15" />
          </button>
        </div>
      </div>
    </div>

    <!-- Row 3: Collapsible Capsule Filter Bar -->
    <BookshelfFilterBar :bookshelf="bookshelf" :expanded="showFilterPanel" />

    <!-- Anchored Menus -->
    <AnchoredMenu
      :open="showAddMenu"
      :anchor-el="addMenuButtonRef"
      :items="addMenuItems"
      align="end"
      :min-width="176"
      @close="showAddMenu = false"
    />

    <AnchoredMenu
      :open="showSortMenu"
      :anchor-el="sortMenuButtonRef"
      :items="sortMenuItems"
      align="end"
      :min-width="156"
      @close="showSortMenu = false"
    />

    <AnchoredMenu
      :open="contextMenuState.open"
      :anchor-el="contextMenuState.anchorEl"
      :point="contextMenuState.point"
      :items="bookMenuItems"
      align="end"
      :min-width="184"
      @close="closeBookContextMenu"
    />

    <!-- Batch Classification Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showBatchClassification" class="fixed inset-0 app-modal-backdrop z-[210] flex items-center justify-center p-3 sm:p-6" @click="closeBatchClassification" @wheel.stop>
          <div class="modern-dialog-card w-full max-w-[440px] p-5 text-[var(--app-text)]" role="dialog" aria-modal="true" aria-labelledby="modern-classification-title" @click.stop>
            <div class="flex items-start justify-between gap-4 mb-4">
              <div>
                <h3 id="modern-classification-title" class="text-[16px] font-semibold app-title">批量分类</h3>
                <p class="mt-0.5 text-[12px] app-muted">将应用到已选的 {{ selectedCount }} 本书</p>
              </div>
              <button type="button" class="modern-dialog-close" :disabled="batchWorking" aria-label="关闭弹窗" @click="closeBatchClassification">
                <AppIcon name="x" :size="15" />
              </button>
            </div>

            <div v-if="classificationStep === 'actions'" class="grid gap-2">
              <button type="button" class="app-button modern-ctrl-md px-3.5 text-left text-[13px] justify-between" @click="chooseClassificationAction('addTags')">
                <span>添加标签</span>
                <AppIcon name="chevron-right" :size="14" class="opacity-50" />
              </button>
              <button type="button" class="app-button modern-ctrl-md px-3.5 text-left text-[13px] justify-between" @click="chooseClassificationAction('removeTags')">
                <span>移除标签</span>
                <AppIcon name="chevron-right" :size="14" class="opacity-50" />
              </button>
              <button type="button" class="app-button modern-ctrl-md px-3.5 text-left text-[13px] justify-between" @click="chooseClassificationAction('setSeries')">
                <span>设置系列</span>
                <AppIcon name="chevron-right" :size="14" class="opacity-50" />
              </button>
              <button
                v-if="selectedBooksSeriesList.length > 0"
                type="button"
                class="app-button modern-ctrl-md px-3.5 text-left text-[13px] justify-between"
                @click="chooseClassificationAction('clearSpecificSeries')"
              >
                <span>清除指定系列</span>
                <AppIcon name="chevron-right" :size="14" class="opacity-50" />
              </button>
              <button type="button" class="app-button modern-ctrl-md px-3.5 text-left text-[13px] justify-between" @click="chooseClassificationAction('clearSeries')">
                <span>清除全部所选书籍系列</span>
                <AppIcon name="chevron-right" :size="14" class="opacity-50" />
              </button>
              <button type="button" class="app-button modern-ctrl-md px-3.5 text-left text-[13px] justify-between" @click="chooseClassificationAction('setStatus')">
                <span>设置阅读状态</span>
                <AppIcon name="chevron-right" :size="14" class="opacity-50" />
              </button>
            </div>

            <div v-else-if="classificationStep === 'input'" class="grid gap-3">
              <label class="text-[12px] font-medium app-subtitle">{{ classificationAction === 'setSeries' ? '系列名称' : '标签，用逗号分隔' }}</label>
              <input
                v-model="classificationValue"
                class="app-input modern-ctrl-md w-full px-3 text-[13px]"
                autofocus
                :placeholder="classificationAction === 'setSeries' ? '输入系列名称' : '例如：科幻, 长篇'"
                @keydown.enter="submitClassificationInput"
              />
              <ExistingTagSuggestionRow
                v-if="classificationAction === 'addTags' || classificationAction === 'removeTags'"
                :tag-counts="tagCounts"
                :raw-tags-text="classificationValue"
                @toggle="handleBatchSuggestionToggle"
              />
              <p v-if="classificationError" class="text-[12px] app-danger-text">{{ classificationError }}</p>
              <div class="flex justify-end gap-2 mt-1">
                <button type="button" class="app-button modern-ctrl-md px-3.5 text-[12.5px] justify-center" :disabled="batchWorking" @click="classificationStep = 'actions'">返回</button>
                <button type="button" class="app-button app-button-primary modern-ctrl-md px-3.5 text-[12.5px] justify-center" :disabled="batchWorking" @click="submitClassificationInput">{{ batchWorking ? '处理中…' : '确定' }}</button>
              </div>
            </div>

            <div v-else-if="classificationStep === 'clearSeries'" class="grid gap-3">
              <label class="text-[12px] font-medium app-subtitle">选择要从已选书籍中清除的系列</label>
              <div class="flex flex-wrap gap-2">
                <button
                  v-for="series in selectedBooksSeriesList"
                  :key="series"
                  type="button"
                  class="app-chip px-3 py-1.5 text-[12px]"
                  :class="{ 'is-active': selectedClearSeries.includes(series) }"
                  @click="toggleBatchClearSeries(series)"
                >
                  {{ series }}
                </button>
              </div>
              <p v-if="classificationError" class="text-[12px] app-danger-text">{{ classificationError }}</p>
              <div class="flex justify-end gap-2 mt-1">
                <button type="button" class="app-button modern-ctrl-md px-3.5 text-[12.5px] justify-center" :disabled="batchWorking" @click="classificationStep = 'actions'">返回</button>
                <button type="button" class="app-button app-button-primary modern-ctrl-md px-3.5 text-[12.5px] justify-center" :disabled="batchWorking" @click="submitClearSpecificSeries">{{ batchWorking ? '处理中…' : '清除所选系列' }}</button>
              </div>
            </div>

            <div v-else class="grid gap-3">
              <label class="text-[12px] font-medium app-subtitle">阅读状态</label>
              <div class="grid grid-cols-3 gap-2">
                <button type="button" class="app-button modern-ctrl-md justify-center text-[12.5px]" :disabled="batchWorking" @click="submitClassificationStatus('unread')">未读</button>
                <button type="button" class="app-button modern-ctrl-md justify-center text-[12.5px]" :disabled="batchWorking" @click="submitClassificationStatus('reading')">阅读中</button>
                <button type="button" class="app-button modern-ctrl-md justify-center text-[12.5px]" :disabled="batchWorking" @click="submitClassificationStatus('finished')">已读完</button>
              </div>
              <p v-if="classificationError" class="text-[12px] app-danger-text">{{ classificationError }}</p>
              <div class="flex justify-end gap-2 mt-1">
                <button type="button" class="app-button modern-ctrl-md px-3.5 text-[12.5px] justify-center" :disabled="batchWorking" @click="classificationStep = 'actions'">返回</button>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- Loading / Empty States -->
    <div v-if="loading" class="flex flex-col items-center justify-center py-32 gap-4">
      <div class="app-progress-ring w-9 h-9 border-[3px] rounded-full animate-spin"></div>
      <p class="app-muted text-[13px]">正在加载书架...</p>
    </div>

    <div v-else-if="books.length === 0" class="app-card text-center py-24 px-6 mx-auto max-w-lg">
      <div class="w-14 h-14 mx-auto mb-5 rounded-2xl bg-[var(--app-accent-soft)] text-[var(--app-accent)] flex items-center justify-center">
        <AppIcon name="bookshelf" :size="26" />
      </div>
      <p class="text-[17px] app-title font-semibold mb-2">书架还是空的</p>
      <p class="text-[13px] app-muted mb-7">支持本地 TXT、EPUB 与 PDF 解析，支持整文件夹导入与跨端续读</p>
      <div v-if="bookshelfShowAddEntry" class="flex flex-wrap items-center justify-center gap-3">
        <button type="button" class="app-button app-button-primary modern-ctrl-md px-6 text-[13px] gap-2" @click="addBook">
          <AppIcon name="plus" :size="15" />
          <span>导入第一本书</span>
        </button>
        <button type="button" class="app-button modern-ctrl-md px-5 text-[13px] gap-2" @click="openFolderImport">
          <AppIcon name="folder-plus" :size="15" />
          <span>导入文件夹</span>
        </button>
      </div>
    </div>

    <div v-else-if="filteredBooks.length === 0" class="app-card text-center py-20 px-6 mx-auto max-w-lg">
      <AppIcon name="search" :size="28" class="mx-auto mb-3 opacity-40" />
      <p class="text-[15px] app-title font-medium mb-1">没有找到匹配的书籍</p>
      <p class="text-[12.5px] app-muted mb-4">尝试更换搜索关键词或清除当前筛选条件</p>
      <button v-if="hasActiveFilters" type="button" class="app-button modern-ctrl-sm px-4 text-[12.5px]" @click="clearFilters">
        清除筛选条件
      </button>
    </div>

    <!-- MODERN UNIFIED GRID VIEW -->
    <div
      v-if="!loading && filteredBooks.length > 0 && viewMode === 'grid'"
      class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-5"
      :class="managementMode ? 'pb-12 md:pb-6' : 'pb-28 md:pb-10'"
    >
      <div
        v-for="book in filteredBooks"
        :key="book.id"
        :data-book-id="book.id"
        class="app-card app-card-hover group cursor-pointer overflow-hidden flex flex-col"
        :class="{
          'ring-2 ring-[var(--app-accent)]': book.pinned || selectedBookIds.has(book.id),
          'bookshelf-selected': selectedBookIds.has(book.id)
        }"
        @click="handleBookClick(book.id)"
        @contextmenu.prevent="openBookContextMenu(book, $event)"
      >
        <!-- Cover Stage -->
        <div class="aspect-[3/4.2] overflow-hidden relative shrink-0 bg-[var(--app-surface-secondary)]">
          <BookCover class="w-full h-full" :cover-path="book.coverFile" :title="book.title" />

          <!-- Top-left Pin Badge -->
          <div
            v-if="book.pinned"
            class="absolute top-2 left-2 z-20 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--app-accent)] text-[var(--app-text-on-primary)] shadow-sm flex items-center gap-1"
          >
            <AppIcon name="pin" :size="10" />
            <span>置顶</span>
          </div>

          <!-- Top-right Format Badge (hidden when management checkmark shown) -->
          <div
            v-if="!managementMode && getBookFormatBadge(book.sourceFile)"
            class="absolute top-2 right-2 z-20 px-1.5 py-0.5 rounded-md text-[10px] font-semibold tracking-wide bg-black/55 text-white/95 backdrop-blur-sm border border-white/15"
          >
            {{ getBookFormatBadge(book.sourceFile) }}
          </div>

          <!-- Management Mode Selection Checkmark -->
          <div
            v-if="managementMode"
            class="absolute top-2 right-2 z-20 w-6 h-6 rounded-full flex items-center justify-center border transition-colors"
            :class="selectedBookIds.has(book.id)
              ? 'bg-[var(--app-accent)] border-[var(--app-accent)] text-[var(--app-text-on-primary)]'
              : 'bg-black/45 border-white/45 text-transparent'"
          >
            <AppIcon name="check" :size="13" :stroke-width="2.4" />
          </div>

          <!-- Bottom Reading Progress Bar -->
          <div
            v-if="book.chapterCount > 0 && (book.progressIndex > 0 || book.readingStatus === 'finished')"
            class="absolute inset-x-0 bottom-0 h-[3px] bg-black/25 z-20"
          >
            <div
              class="h-full bg-[var(--app-accent)] transition-all"
              :style="{ width: `${formatProgressPercent(book)}%` }"
            ></div>
          </div>
        </div>

        <!-- Unified Card Metadata Footer -->
        <div class="p-2.5 pt-2.5 flex-1 flex flex-col min-w-0">
          <div class="flex items-start gap-1.5 min-w-0">
            <h3 class="flex-1 min-w-0 font-semibold text-[13px] leading-snug app-title truncate group-hover:text-[var(--app-accent)] transition-colors">
              {{ book.title }}
            </h3>
            <button
              v-if="!managementMode"
              type="button"
              :data-book-menu-id="book.id"
              class="app-icon-button w-6 h-6 -mt-0.5 -mr-1 rounded-md flex items-center justify-center shrink-0 opacity-65 group-hover:opacity-100 hover:bg-[color-mix(in_srgb,var(--app-text)_8%,transparent)] transition-opacity"
              title="更多操作"
              aria-label="更多操作"
              @click.stop="openBookCardMenu(book, $event)"
            >
              <AppIcon name="more-horizontal" :size="14" />
            </button>
          </div>

          <div class="flex items-center justify-between gap-2 mt-0.5">
            <p class="text-[11.5px] app-muted truncate">{{ book.author || '未知作者' }}</p>
            <span v-if="book.lastReadAt" class="text-[10px] app-muted font-mono shrink-0">
              {{ formatDate(book.lastReadAt) }}
            </span>
          </div>
          <p class="text-[11px] app-muted truncate mt-0.5">{{ formatChapter(book) }}</p>

          <!-- Series / Status / Quick Tag Capsules -->
          <div
            v-if="book.series || book.readingStatus === 'finished' || (book.tags && book.tags.length > 0)"
            class="flex flex-wrap items-center gap-1 mt-auto pt-2"
          >
            <span
              v-if="book.series"
              class="app-badge px-1.5 py-0.5 text-[10px] leading-tight max-w-full truncate"
            >
              {{ book.series }}
            </span>
            <span
              v-else-if="book.readingStatus === 'finished'"
              class="app-badge is-active px-1.5 py-0.5 text-[10px] leading-tight"
            >
              已读完
            </span>
            <button
              v-for="tag in (book.tags || []).slice(0, 2)"
              :key="tag"
              type="button"
              class="app-chip px-1.5 py-0.5 text-[10px] leading-tight"
              :class="{ 'is-active': selectedTags.includes(tag) }"
              @click.stop="toggleSelectedTag(tag)"
            >
              {{ tag }}
            </button>
            <span
              v-if="book.tags && book.tags.length > 2"
              class="text-[10px] app-muted px-0.5"
            >
              +{{ book.tags.length - 2 }}
            </span>
          </div>
        </div>
      </div>

      <!-- Grid Add Entry (Aligned Unified Card Silhouette) -->
      <button
        v-if="bookshelfShowAddEntry && !managementMode"
        type="button"
        :disabled="importing"
        class="app-card app-card-hover overflow-hidden flex flex-col border-dashed disabled:opacity-50 text-center"
        @click="addBook"
      >
        <div class="aspect-[3/4.2] w-full flex flex-col items-center justify-center gap-2.5 bg-[color-mix(in_srgb,var(--app-surface-secondary)_55%,transparent)] border-b border-[color-mix(in_srgb,var(--app-border)_75%,transparent)]">
          <div class="w-11 h-11 rounded-full bg-[var(--app-accent-soft)] text-[var(--app-accent)] flex items-center justify-center">
            <AppIcon v-if="importing" name="loader" :size="19" class="animate-spin" />
            <AppIcon v-else name="plus" :size="20" />
          </div>
        </div>
        <div class="p-2.5 flex-1 flex flex-col items-center justify-center w-full">
          <span class="text-[13px] app-title font-medium">{{ importing ? '导入中...' : '添加书籍' }}</span>
          <span class="text-[11px] app-muted mt-0.5">支持 TXT / EPUB / PDF</span>
        </div>
      </button>
    </div>

    <!-- MODERN LIST VIEW -->
    <div
      v-if="!loading && filteredBooks.length > 0 && viewMode === 'list'"
      class="flex flex-col gap-2"
      :class="managementMode ? 'pb-12 md:pb-6' : 'pb-28 md:pb-10'"
    >
      <div
        v-for="book in filteredBooks"
        :key="'modern-list-' + book.id"
        class="modern-list-row app-card app-card-hover group px-3 py-2.5 cursor-pointer flex items-center gap-3.5"
        :class="{ 'bookshelf-selected': selectedBookIds.has(book.id) }"
        @click="handleBookClick(book.id)"
        @contextmenu.prevent="openBookContextMenu(book, $event)"
      >
        <div
          v-if="managementMode"
          class="w-5 h-5 rounded-full flex items-center justify-center border shrink-0 transition-colors"
          :class="selectedBookIds.has(book.id)
            ? 'bg-[var(--app-accent)] border-[var(--app-accent)] text-[var(--app-text-on-primary)]'
            : 'border-[var(--app-border-strong)] text-transparent'"
        >
          <AppIcon name="check" :size="12" :stroke-width="2.4" />
        </div>

        <div
          class="w-11 h-[60px] rounded-[8px] overflow-hidden shrink-0 relative"
          :class="{ 'ring-1 ring-[var(--app-accent)]': book.pinned }"
        >
          <BookCover class="w-full h-full" :cover-path="book.coverFile" :title="book.title" />
        </div>

        <div class="flex-1 min-w-0 grid grid-cols-1 md:grid-cols-[minmax(0,1.4fr)_minmax(0,0.8fr)_minmax(0,1.3fr)_auto] items-center gap-x-4 gap-y-0.5">
          <div class="min-w-0">
            <div class="flex items-center gap-2 min-w-0">
              <h3 class="text-[14px] font-semibold app-title truncate group-hover:text-[var(--app-accent)] transition-colors">
                {{ book.title }}
              </h3>
              <span v-if="getBookFormatBadge(book.sourceFile)" class="app-badge px-1.5 py-0.5 text-[10px] shrink-0">
                {{ getBookFormatBadge(book.sourceFile) }}
              </span>
              <span v-if="book.pinned" class="app-badge is-active px-1.5 py-0.5 text-[10px] shrink-0">置顶</span>
            </div>
            <div v-if="book.tags && book.tags.length > 0" class="flex flex-wrap gap-1 mt-1">
              <span
                v-for="tag in book.tags.slice(0, 3)"
                :key="tag"
                class="app-chip px-1.5 py-0.5 text-[10px]"
              >
                {{ tag }}
              </span>
            </div>
          </div>
          <p class="text-[12.5px] app-muted truncate">{{ book.author || '未知作者' }}</p>
          <p class="text-[12.5px] app-muted truncate">{{ formatChapter(book) }}</p>
          <div class="flex items-center gap-2 justify-end">
            <span class="app-badge px-2 py-0.5 text-[11px]">{{ statusBadgeLabel(book.readingStatus) }}</span>
            <span class="text-[11.5px] font-mono app-muted hidden sm:inline">{{ formatDate(book.lastReadAt) || '未读' }}</span>
          </div>
        </div>

        <button
          v-if="!managementMode"
          type="button"
          class="app-icon-button modern-icon-btn-sm rounded-lg shrink-0 opacity-65 group-hover:opacity-100"
          title="更多操作"
          aria-label="更多操作"
          @click.stop="openBookCardMenu(book, $event)"
        >
          <AppIcon name="more-horizontal" :size="15" />
        </button>
      </div>

      <button
        v-if="bookshelfShowAddEntry && !managementMode"
        type="button"
        :disabled="importing"
        class="app-card app-card-hover flex items-center justify-center gap-2 p-3.5 text-[13px] app-title font-medium border-dashed disabled:opacity-50"
        @click="addBook"
      >
        <AppIcon v-if="importing" name="loader" :size="15" class="animate-spin" />
        <AppIcon v-else name="plus" :size="15" />
        <span>{{ importing ? '导入中...' : '添加书籍' }}</span>
      </button>
    </div>

    <!-- Bottom Centered Floating Batch Management Bar -->
    <Transition name="fade">
      <div
        v-if="managementMode"
        data-testid="bookshelf-floating-batch-bar"
        class="modern-floating-bar glass-floating-surface sticky bottom-20 md:bottom-5 mx-auto mt-auto w-fit z-40 max-w-full"
      >
        <span class="app-badge modern-ctrl-sm px-3 text-[12px] font-medium whitespace-nowrap">
          已选 {{ selectedCount }} 本
        </span>
        <button
          type="button"
          class="app-button modern-ctrl-sm px-3 text-[12px] whitespace-nowrap"
          @click="toggleSelectAllFiltered"
        >
          {{ allFilteredSelected ? '取消全选' : '全选' }}
        </button>
        <button
          v-if="hasActiveFilters"
          type="button"
          class="app-button modern-ctrl-sm px-3 text-[12px] whitespace-nowrap"
          @click="clearFilters"
        >
          清除筛选
        </button>
        <button
          type="button"
          :disabled="!selectedCount || batchWorking"
          class="app-button modern-ctrl-sm px-3 text-[12px] gap-1.5 whitespace-nowrap disabled:opacity-40"
          @click="openBatchClassification"
        >
          <AppIcon name="tag" :size="13" />
          <span>分类</span>
        </button>
        <button
          type="button"
          :disabled="!selectedCount || batchWorking"
          class="app-button modern-ctrl-sm px-3 text-[12px] gap-1.5 whitespace-nowrap disabled:opacity-40"
          @click="batchExport"
        >
          <AppIcon name="download" :size="13" />
          <span>导出</span>
        </button>
        <button
          type="button"
          :disabled="!selectedCount || batchWorking"
          class="app-button app-button-danger modern-ctrl-sm px-3 text-[12px] gap-1.5 whitespace-nowrap disabled:opacity-40"
          @click="batchDelete"
        >
          <AppIcon name="trash" :size="13" />
          <span>删除</span>
        </button>
        <button
          type="button"
          class="app-button app-button-primary modern-ctrl-sm px-3.5 text-[12px] gap-1.5 whitespace-nowrap"
          @click="setManagementMode(false)"
        >
          <AppIcon name="check" :size="13" />
          <span>完成</span>
        </button>
      </div>
    </Transition>

    <!-- Reusable Dialogs -->
    <AllTagsDialog :bookshelf="bookshelf" />
    <BookMetadataDialog :bookshelf="bookshelf" />
    <FolderImportDialog :bookshelf="bookshelf" />
  </div>
</template>

<style scoped>
.bookshelf-selected {
  border-color: var(--app-accent) !important;
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--app-accent) 45%, transparent);
}
</style>
