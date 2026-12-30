<script setup lang="ts">
import { ref } from 'vue'
import BookCover from '../common/BookCover.vue'
import AppIcon from '../common/AppIcon.vue'
import BookshelfFilterBar from './BookshelfFilterBar.vue'
import AllTagsDialog from './AllTagsDialog.vue'
import BookMetadataDialog from './BookMetadataDialog.vue'
import FolderImportDialog from './FolderImportDialog.vue'
import ExistingTagSuggestionRow from './ExistingTagSuggestionRow.vue'
import { toggleTagInCommaString } from '../../utils/bookshelfManagement'
import type { UseBookshelfReturn } from '../../composables/useBookshelf'

const props = defineProps<{
  bookshelf: UseBookshelfReturn
}>()

const searchInputRef = ref<HTMLInputElement | null>(null)

const {
  books,
  loading,
  importing,
  managementMode,
  selectedBookIds,
  selectedTags,
  selectedSeries,
  selectedStatus,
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
  bookshelfShowAddEntry,
  filteredBooks,
  tagCounts,
  availableSeries,
  hasActiveFilters,
  selectedCount,
  bookshelfStatusText,
  addBook,
  openFolderImport,
  toggleSelectedTag,
  setViewMode,
  setManagementMode,
  handleBookClick,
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
  deleteBook,
  setCover,
  removeCover,
  togglePin,
  formatDate,
  formatChapter,
  formatProgressPercent,
} = props.bookshelf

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
</script>

<template>
  <div class="pt-3">
    <!-- Modern Header Bar -->
    <div class="flex flex-wrap items-center justify-between gap-4 mb-5">
      <div class="min-w-0">
        <h2 class="app-title text-[22px] font-semibold tracking-tight">我的书架</h2>
        <p class="app-muted text-[12.5px] mt-0.5">{{ bookshelfStatusText }}</p>
      </div>

      <div class="flex flex-1 max-w-[38rem] items-center gap-2 min-w-[260px] justify-end">
        <!-- Search Input -->
        <div class="relative flex-1 max-w-[240px] sm:max-w-[270px]">
          <AppIcon
            name="search"
            :size="15"
            class="absolute left-3 top-1/2 -translate-y-1/2 opacity-55 pointer-events-none"
          />
          <input
            ref="searchInputRef"
            v-model="searchQuery"
            type="text"
            placeholder="搜索书名、作者或标签..."
            class="app-input w-full pl-9 pr-8 py-1.5 text-[13px]"
          />
          <button
            v-if="searchQuery"
            type="button"
            class="app-icon-button absolute right-2 top-1/2 -translate-y-1/2 w-5 h-5 flex items-center justify-center"
            title="清空搜索"
            @click="searchQuery = ''"
          >
            <AppIcon name="x" :size="12" />
          </button>
        </div>

        <!-- View Mode Segmented Switch -->
        <div class="app-card flex items-center p-0.5 gap-0.5 shrink-0 !rounded-[10px]">
          <button
            type="button"
            class="p-1.5 rounded-[8px] transition-colors flex items-center justify-center"
            :class="viewMode === 'grid' ? 'bg-[var(--app-accent)] text-[var(--app-text-on-primary)]' : 'app-muted hover:text-[var(--app-text)]'"
            title="网格视图"
            @click="setViewMode('grid')"
          >
            <AppIcon name="grid" :size="15" />
          </button>
          <button
            type="button"
            class="p-1.5 rounded-[8px] transition-colors flex items-center justify-center"
            :class="viewMode === 'list' ? 'bg-[var(--app-accent)] text-[var(--app-text-on-primary)]' : 'app-muted hover:text-[var(--app-text)]'"
            title="列表视图"
            @click="setViewMode('list')"
          >
            <AppIcon name="list" :size="15" />
          </button>
        </div>

        <button
          type="button"
          class="app-button px-3 py-1.5 shrink-0 text-[13px] flex items-center gap-1.5"
          :class="{ 'app-button-primary': managementMode }"
          @click="setManagementMode(!managementMode)"
        >
          <AppIcon :name="managementMode ? 'check' : 'sliders'" :size="14" />
          <span>{{ managementMode ? '完成' : '管理' }}</span>
        </button>

        <button
          v-if="bookshelfShowAddEntry && !managementMode"
          type="button"
          data-testid="open-folder-import"
          class="app-button px-3 py-1.5 shrink-0 text-[13px] flex items-center gap-1.5"
          title="从文件夹批量导入书籍并提取目录标签"
          @click="openFolderImport"
        >
          <AppIcon name="folder" :size="14" />
          <span class="whitespace-nowrap hidden xl:inline">导入文件夹</span>
        </button>

        <button
          v-if="bookshelfShowAddEntry && !managementMode"
          type="button"
          :disabled="importing"
          class="app-button app-button-primary px-3.5 py-1.5 shrink-0 text-[13px] disabled:opacity-45 flex items-center gap-1.5"
          @click="addBook"
        >
          <AppIcon v-if="importing" name="loader" :size="14" class="animate-spin" />
          <AppIcon v-else name="plus" :size="15" />
          <span class="whitespace-nowrap">{{ importing ? '导入中...' : '添加书籍' }}</span>
        </button>
      </div>
    </div>

    <!-- Pinned Multi-dimensional Capsule Filter Bar -->
    <BookshelfFilterBar :bookshelf="bookshelf" />

    <!-- Management Toolbar -->
    <Transition name="fade">
      <div v-if="managementMode" class="app-card mb-6 p-3 flex flex-wrap items-center gap-2">
        <select v-model="selectedSeries" class="app-select px-3 py-1.5 text-[12.5px] min-w-[7.5rem]">
          <option value="">全部系列</option>
          <option v-for="series in availableSeries" :key="series" :value="series">{{ series }}</option>
        </select>
        <select v-model="selectedStatus" class="app-select px-3 py-1.5 text-[12.5px] min-w-[7.5rem]">
          <option value="">全部状态</option>
          <option value="unread">未读</option>
          <option value="reading">阅读中</option>
          <option value="finished">已读完</option>
        </select>
        <span v-if="selectedTags.length > 0" class="app-badge px-2.5 py-1 text-[11.5px]">
          标签：{{ selectedTags.join(' / ') }}
        </span>
        <button
          type="button"
          :disabled="!hasActiveFilters"
          class="app-button px-3 py-1.5 text-[12px] disabled:opacity-40"
          @click="clearFilters"
        >
          清除筛选
        </button>

        <div class="ml-auto flex flex-wrap items-center gap-2">
          <span class="app-badge px-2.5 py-1 text-[12px]">已选 {{ selectedCount }} 本</span>
          <button
            type="button"
            :disabled="!selectedCount || batchWorking"
            class="app-button px-3 py-1.5 text-[12px] flex items-center gap-1.5 disabled:opacity-40"
            @click="openBatchClassification"
          >
            <AppIcon name="tag" :size="13" />
            <span>分类</span>
          </button>
          <button
            type="button"
            :disabled="!selectedCount || batchWorking"
            class="app-button px-3 py-1.5 text-[12px] flex items-center gap-1.5 disabled:opacity-40"
            @click="batchExport"
          >
            <AppIcon name="download" :size="13" />
            <span>导出</span>
          </button>
          <button
            type="button"
            :disabled="!selectedCount || batchWorking"
            class="app-button app-button-danger px-3 py-1.5 text-[12px] flex items-center gap-1.5 disabled:opacity-40"
            @click="batchDelete"
          >
            <AppIcon name="trash" :size="13" />
            <span>删除</span>
          </button>
        </div>
      </div>
    </Transition>

    <!-- Batch Classification Modal -->
    <Transition name="fade">
      <div v-if="showBatchClassification" class="fixed inset-0 app-modal-backdrop z-[120] flex items-center justify-center p-6" @click="closeBatchClassification" @wheel.stop>
        <div class="app-card app-card-strong w-full max-w-[440px] p-5 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="modern-classification-title" @click.stop>
          <div class="flex items-start justify-between gap-4 mb-4">
            <div>
              <h3 id="modern-classification-title" class="text-[16px] font-semibold app-title">批量分类</h3>
              <p class="mt-0.5 text-[12px] app-muted">将应用到已选的 {{ selectedCount }} 本书</p>
            </div>
            <button type="button" class="app-icon-button w-7 h-7 flex items-center justify-center" :disabled="batchWorking" @click="closeBatchClassification">
              <AppIcon name="x" :size="15" />
            </button>
          </div>

          <div v-if="classificationStep === 'actions'" class="grid gap-2">
            <button type="button" class="app-button px-3.5 py-2.5 text-left text-[13px] flex items-center justify-between" @click="chooseClassificationAction('addTags')">
              <span>添加标签</span>
              <AppIcon name="chevron-right" :size="14" class="opacity-50" />
            </button>
            <button type="button" class="app-button px-3.5 py-2.5 text-left text-[13px] flex items-center justify-between" @click="chooseClassificationAction('removeTags')">
              <span>移除标签</span>
              <AppIcon name="chevron-right" :size="14" class="opacity-50" />
            </button>
            <button type="button" class="app-button px-3.5 py-2.5 text-left text-[13px] flex items-center justify-between" @click="chooseClassificationAction('setSeries')">
              <span>设置系列</span>
              <AppIcon name="chevron-right" :size="14" class="opacity-50" />
            </button>
            <button
              v-if="selectedBooksSeriesList.length > 0"
              type="button"
              class="app-button px-3.5 py-2.5 text-left text-[13px] flex items-center justify-between"
              @click="chooseClassificationAction('clearSpecificSeries')"
            >
              <span>清除指定系列</span>
              <AppIcon name="chevron-right" :size="14" class="opacity-50" />
            </button>
            <button type="button" class="app-button px-3.5 py-2.5 text-left text-[13px] flex items-center justify-between" @click="chooseClassificationAction('clearSeries')">
              <span>清除全部所选书籍系列</span>
              <AppIcon name="chevron-right" :size="14" class="opacity-50" />
            </button>
            <button type="button" class="app-button px-3.5 py-2.5 text-left text-[13px] flex items-center justify-between" @click="chooseClassificationAction('setStatus')">
              <span>设置阅读状态</span>
              <AppIcon name="chevron-right" :size="14" class="opacity-50" />
            </button>
          </div>

          <div v-else-if="classificationStep === 'input'" class="grid gap-3">
            <label class="text-[12px] font-medium app-subtitle">{{ classificationAction === 'setSeries' ? '系列名称' : '标签，用逗号分隔' }}</label>
            <input
              v-model="classificationValue"
              class="app-input w-full px-3 py-2 text-[13px]"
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
              <button type="button" class="app-button px-3.5 py-1.5 text-[12.5px]" :disabled="batchWorking" @click="classificationStep = 'actions'">返回</button>
              <button type="button" class="app-button app-button-primary px-3.5 py-1.5 text-[12.5px]" :disabled="batchWorking" @click="submitClassificationInput">{{ batchWorking ? '处理中…' : '确定' }}</button>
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
              <button type="button" class="app-button px-3.5 py-1.5 text-[12.5px]" :disabled="batchWorking" @click="classificationStep = 'actions'">返回</button>
              <button type="button" class="app-button app-button-primary px-3.5 py-1.5 text-[12.5px]" :disabled="batchWorking" @click="submitClearSpecificSeries">{{ batchWorking ? '处理中…' : '清除所选系列' }}</button>
            </div>
          </div>

          <div v-else class="grid gap-3">
            <label class="text-[12px] font-medium app-subtitle">阅读状态</label>
            <div class="grid grid-cols-3 gap-2">
              <button type="button" class="app-button py-2.5 text-[12.5px]" :disabled="batchWorking" @click="submitClassificationStatus('unread')">未读</button>
              <button type="button" class="app-button py-2.5 text-[12.5px]" :disabled="batchWorking" @click="submitClassificationStatus('reading')">阅读中</button>
              <button type="button" class="app-button py-2.5 text-[12.5px]" :disabled="batchWorking" @click="submitClassificationStatus('finished')">已读完</button>
            </div>
            <p v-if="classificationError" class="text-[12px] app-danger-text">{{ classificationError }}</p>
            <div class="flex justify-end gap-2 mt-1">
              <button type="button" class="app-button px-3.5 py-1.5 text-[12.5px]" :disabled="batchWorking" @click="classificationStep = 'actions'">返回</button>
            </div>
          </div>
        </div>
      </div>
    </Transition>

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
        <button type="button" class="app-button app-button-primary px-6 py-2 text-[13px] inline-flex items-center gap-2" @click="addBook">
          <AppIcon name="plus" :size="15" />
          <span>导入第一本书</span>
        </button>
        <button type="button" class="app-button px-5 py-2 text-[13px] inline-flex items-center gap-2" @click="openFolderImport">
          <AppIcon name="folder" :size="15" />
          <span>导入文件夹</span>
        </button>
      </div>
    </div>

    <div v-else-if="filteredBooks.length === 0" class="app-card text-center py-20 px-6 mx-auto max-w-lg">
      <AppIcon name="search" :size="28" class="mx-auto mb-3 opacity-40" />
      <p class="text-[15px] app-title font-medium mb-1">没有找到匹配的书籍</p>
      <p class="text-[12.5px] app-muted mb-4">尝试更换搜索关键词或清除当前筛选条件</p>
      <button v-if="hasActiveFilters" type="button" class="app-button px-4 py-1.5 text-[12.5px]" @click="clearFilters">
        清除筛选条件
      </button>
    </div>

    <!-- MODERN GRID VIEW -->
    <div
      v-if="!loading && filteredBooks.length > 0 && viewMode === 'grid'"
      class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-6 gap-y-7 pb-10"
    >
      <div
        v-for="book in filteredBooks"
        :key="book.id"
        :data-book-id="book.id"
        class="group cursor-pointer flex flex-col"
        @click="handleBookClick(book.id)"
        @contextmenu.prevent="openBookMetadataEditor(book)"
      >
        <div
          class="app-card app-card-hover aspect-[3/4.2] overflow-hidden relative"
          :class="{
            'ring-2 ring-[var(--app-accent)]': book.pinned || selectedBookIds.has(book.id),
            'bookshelf-selected': selectedBookIds.has(book.id)
          }"
        >
          <BookCover class="w-full h-full" :cover-path="book.coverFile" :title="book.title" />

          <!-- Subtle bottom reading progress bar -->
          <div
            v-if="book.chapterCount > 0 && (book.progressIndex > 0 || book.readingStatus === 'finished')"
            class="absolute inset-x-0 bottom-0 h-1 bg-black/25 z-20"
          >
            <div
              class="h-full bg-[var(--app-accent)] transition-all"
              :style="{ width: `${formatProgressPercent(book)}%` }"
            ></div>
          </div>

          <!-- Pin / Selection badge -->
          <div
            v-if="book.pinned"
            class="absolute top-2 left-2 z-20 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--app-accent)] text-[var(--app-text-on-primary)] shadow-sm flex items-center gap-1"
          >
            <AppIcon name="pin" :size="10" />
            <span>置顶</span>
          </div>

          <div
            v-if="managementMode"
            class="absolute top-2 right-2 z-20 w-6 h-6 rounded-full flex items-center justify-center border transition-colors"
            :class="selectedBookIds.has(book.id)
              ? 'bg-[var(--app-accent)] border-[var(--app-accent)] text-[var(--app-text-on-primary)]'
              : 'bg-black/45 border-white/40 text-transparent'"
          >
            <AppIcon name="check" :size="13" :stroke-width="2.4" />
          </div>

          <!-- Hover Action Pill -->
          <div
            v-if="!managementMode"
            class="absolute top-2 right-2 z-20 flex flex-col gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-150"
          >
            <button
              type="button"
              :data-edit-book-id="book.id"
              class="w-7 h-7 rounded-lg bg-black/55 hover:bg-black/80 text-white/85 hover:text-white backdrop-blur-md flex items-center justify-center border border-white/15 transition-colors"
              title="编辑信息与标签"
              @click.stop="openBookMetadataEditor(book)"
            >
              <AppIcon name="tag" :size="13" />
            </button>
            <button
              type="button"
              class="w-7 h-7 rounded-lg backdrop-blur-md flex items-center justify-center border transition-colors"
              :class="book.pinned
                ? 'bg-[var(--app-accent)] border-transparent text-[var(--app-text-on-primary)]'
                : 'bg-black/55 border-white/15 text-white/85 hover:bg-black/80 hover:text-white'"
              :title="book.pinned ? '取消置顶' : '置顶'"
              @click.stop="togglePin(book)"
            >
              <AppIcon name="pin" :size="13" />
            </button>
            <button
              type="button"
              class="w-7 h-7 rounded-lg bg-black/55 hover:bg-black/80 text-white/85 hover:text-white backdrop-blur-md flex items-center justify-center border border-white/15 transition-colors"
              title="设置封面"
              @click.stop="setCover(book.id)"
            >
              <AppIcon name="image" :size="13" />
            </button>
            <button
              v-if="book.coverFile"
              type="button"
              class="w-7 h-7 rounded-lg bg-black/55 hover:bg-black/80 text-white/85 hover:text-white backdrop-blur-md flex items-center justify-center border border-white/15 transition-colors"
              title="移除封面"
              @click.stop="removeCover(book.id)"
            >
              <AppIcon name="x" :size="13" />
            </button>
            <button
              type="button"
              class="w-7 h-7 rounded-lg bg-red-600/85 hover:bg-red-500 text-white backdrop-blur-md flex items-center justify-center border border-transparent transition-colors"
              title="删除书籍"
              @click.stop="deleteBook(book.id)"
            >
              <AppIcon name="trash" :size="13" />
            </button>
          </div>
        </div>

        <div class="mt-2.5 px-0.5 min-w-0">
          <h3 class="font-semibold text-[13.5px] app-title truncate group-hover:text-[var(--app-accent)] transition-colors">
            {{ book.title }}
          </h3>
          <div class="flex items-center justify-between gap-2 mt-0.5">
            <p class="text-[11.5px] app-muted truncate">{{ book.author || '未知作者' }}</p>
            <span v-if="book.lastReadAt" class="text-[10.5px] app-muted font-mono shrink-0">
              {{ formatDate(book.lastReadAt) }}
            </span>
          </div>
          <p class="text-[11px] app-muted truncate mt-0.5">{{ formatChapter(book) }}</p>

          <!-- Tag Capsules -->
          <div v-if="(book.tags && book.tags.length > 0) || book.series" class="flex flex-wrap items-center gap-1 mt-1.5">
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

      <!-- Grid Add Entry -->
      <button
        v-if="bookshelfShowAddEntry && !managementMode"
        type="button"
        :disabled="importing"
        class="app-card app-card-hover aspect-[3/4.2] flex flex-col items-center justify-center gap-2.5 text-center border-dashed disabled:opacity-50"
        @click="addBook"
      >
        <div class="w-10 h-10 rounded-full bg-[var(--app-accent-soft)] text-[var(--app-accent)] flex items-center justify-center">
          <AppIcon v-if="importing" name="loader" :size="18" class="animate-spin" />
          <AppIcon v-else name="plus" :size="20" />
        </div>
        <span class="text-[12.5px] app-title font-medium">{{ importing ? '导入中...' : '添加书籍' }}</span>
      </button>
    </div>

    <!-- MODERN LIST VIEW -->
    <div v-if="!loading && filteredBooks.length > 0 && viewMode === 'list'" class="flex flex-col gap-2 pb-10">
      <div
        v-for="book in filteredBooks"
        :key="'modern-list-' + book.id"
        class="modern-list-row app-card app-card-hover group px-3 py-2.5 cursor-pointer flex items-center gap-3.5"
        :class="{ 'bookshelf-selected': selectedBookIds.has(book.id) }"
        @click="handleBookClick(book.id)"
        @contextmenu.prevent="openBookMetadataEditor(book)"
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

        <div v-if="!managementMode" class="flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
          <button
            type="button"
            class="app-icon-button w-8 h-8 flex items-center justify-center rounded-lg"
            title="编辑信息与标签"
            @click.stop="openBookMetadataEditor(book)"
          >
            <AppIcon name="tag" :size="14" />
          </button>
          <button
            type="button"
            class="app-icon-button w-8 h-8 flex items-center justify-center rounded-lg"
            :class="book.pinned ? 'app-accent-text' : ''"
            :title="book.pinned ? '取消置顶' : '置顶'"
            @click.stop="togglePin(book)"
          >
            <AppIcon name="pin" :size="14" />
          </button>
          <button
            type="button"
            class="app-icon-button w-8 h-8 flex items-center justify-center rounded-lg"
            title="设置封面"
            @click.stop="setCover(book.id)"
          >
            <AppIcon name="image" :size="14" />
          </button>
          <button
            v-if="book.coverFile"
            type="button"
            class="app-icon-button w-8 h-8 flex items-center justify-center rounded-lg"
            title="取消封面"
            @click.stop="removeCover(book.id)"
          >
            <AppIcon name="x" :size="14" />
          </button>
          <button
            type="button"
            class="app-icon-button w-8 h-8 flex items-center justify-center rounded-lg hover:!text-[var(--app-danger)]"
            title="删除"
            @click.stop="deleteBook(book.id)"
          >
            <AppIcon name="trash" :size="14" />
          </button>
        </div>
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
