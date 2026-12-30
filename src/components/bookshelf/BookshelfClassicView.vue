<script setup lang="ts">
import BookCover from '../common/BookCover.vue'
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
} = props.bookshelf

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
</script>

<template>
  <div class="pt-6">
    <div class="flex items-center justify-between mb-6 gap-4">
      <div>
        <h2 class="app-title text-[22px] font-semibold">我的书架</h2>
        <p class="app-muted text-[13px] mt-1">{{ bookshelfStatusText }}</p>
      </div>

      <!-- Action Area -->
      <div class="flex flex-1 max-w-[34rem] items-center gap-2.5">
        <!-- Search -->
        <div class="relative flex-1">
          <span class="absolute left-3 top-1/2 -translate-y-1/2 opacity-50">🔍</span>
          <input type="text" v-model="searchQuery" placeholder="搜索书名、作者或标签..."
                 class="app-input w-full pl-10 pr-4 py-2 text-sm shadow-inner" />
        </div>

        <!-- View Toggles -->
        <div class="app-card flex items-center p-1 overflow-hidden shrink-0">
          <button @click="setViewMode('grid')" :class="viewMode === 'grid' ? 'app-button-primary' : ''" class="app-button p-1.5 leading-none" title="网格平铺">🔳</button>
          <button @click="setViewMode('list')" :class="viewMode === 'list' ? 'app-button-primary' : ''" class="app-button p-1.5 leading-none" title="列表视图">☰</button>
        </div>

        <button @click="setManagementMode(!managementMode)" class="app-button px-4 py-2 shrink-0 text-[13px] font-semibold">
          {{ managementMode ? '完成' : '管理' }}
        </button>

        <button v-if="bookshelfShowAddEntry && !managementMode" @click="openFolderImport" class="app-button px-3 py-2 shrink-0 text-[13px]" title="从文件夹批量导入">
          📁 文件夹
        </button>

        <button v-if="bookshelfShowAddEntry && !managementMode" @click="addBook" :disabled="importing" class="app-button app-button-primary group px-4 py-2 shrink-0 disabled:opacity-45 disabled:hover:translate-y-0 flex justify-center items-center gap-1.5">
          <span class="text-lg leading-none">{{ importing ? '⏳' : '+' }}</span>
          <span class="text-[13px] whitespace-nowrap">{{ importing ? '导入...' : '添加' }}</span>
        </button>
      </div>
    </div>

    <BookshelfFilterBar
      v-if="managementMode || hasActiveFilters"
      :bookshelf="bookshelf"
      :force-show-all="managementMode"
    />

    <div v-if="managementMode" class="app-card mb-6 p-3 flex flex-wrap items-center gap-2">
      <select v-model="selectedSeries" class="app-input px-3 py-2 text-[12px] min-w-[8rem]">
        <option value="">全部系列</option>
        <option v-for="series in availableSeries" :key="series" :value="series">{{ series }}</option>
      </select>
      <select v-model="selectedStatus" class="app-input px-3 py-2 text-[12px] min-w-[8rem]">
        <option value="">全部状态</option>
        <option value="unread">未读</option>
        <option value="reading">阅读中</option>
        <option value="finished">已读完</option>
      </select>
      <span v-if="selectedTags.length > 0" class="app-badge px-2.5 py-1 text-[11.5px]">标签：{{ selectedTags.join(' / ') }}</span>
      <button @click="clearFilters" :disabled="!hasActiveFilters" class="app-button px-3 py-2 text-[12px] disabled:opacity-40">清除筛选</button>
      <span class="app-muted text-[12px] ml-auto">已选 {{ selectedCount }} 本</span>
      <button @click="openBatchClassification" :disabled="!selectedCount || batchWorking" class="app-button px-3 py-2 text-[12px] disabled:opacity-40">分类</button>
      <button @click="batchExport" :disabled="!selectedCount || batchWorking" class="app-button px-3 py-2 text-[12px] disabled:opacity-40">导出</button>
      <button @click="batchDelete" :disabled="!selectedCount || batchWorking" class="app-button px-3 py-2 text-[12px] text-red-500 disabled:opacity-40">删除</button>
    </div>

    <Transition name="fade">
      <div v-if="showBatchClassification" class="classification-backdrop" @click="closeBatchClassification" @wheel.stop>
        <div class="classification-panel" role="dialog" aria-modal="true" aria-labelledby="classification-title" @click.stop>
          <div class="classification-header">
            <div>
              <h3 id="classification-title">批量分类</h3>
              <p>将应用到已选的 {{ selectedCount }} 本书</p>
            </div>
            <button class="classification-close" :disabled="batchWorking" @click="closeBatchClassification">✕</button>
          </div>

          <div v-if="classificationStep === 'actions'" class="classification-actions">
            <button @click="chooseClassificationAction('addTags')">添加标签</button>
            <button @click="chooseClassificationAction('removeTags')">移除标签</button>
            <button @click="chooseClassificationAction('setSeries')">设置系列</button>
            <button v-if="selectedBooksSeriesList.length > 0" @click="chooseClassificationAction('clearSpecificSeries')">清除指定系列</button>
            <button @click="chooseClassificationAction('clearSeries')">清除全部所选书籍系列</button>
            <button @click="chooseClassificationAction('setStatus')">设置阅读状态</button>
          </div>

          <div v-else-if="classificationStep === 'input'" class="classification-form">
            <label>{{ classificationAction === 'setSeries' ? '系列名称' : '标签，用逗号分隔' }}</label>
            <input
              v-model="classificationValue"
              class="app-input"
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
            <p v-if="classificationError" class="classification-error">{{ classificationError }}</p>
            <div class="classification-footer">
              <button class="app-button" :disabled="batchWorking" @click="classificationStep = 'actions'">返回</button>
              <button class="app-button app-button-primary" :disabled="batchWorking" @click="submitClassificationInput">{{ batchWorking ? '处理中…' : '确定' }}</button>
            </div>
          </div>

          <div v-else-if="classificationStep === 'clearSeries'" class="classification-form">
            <label>选择要清除的系列</label>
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
            <p v-if="classificationError" class="classification-error">{{ classificationError }}</p>
            <div class="classification-footer">
              <button class="app-button" :disabled="batchWorking" @click="classificationStep = 'actions'">返回</button>
              <button class="app-button app-button-primary" :disabled="batchWorking" @click="submitClearSpecificSeries">{{ batchWorking ? '处理中…' : '确定' }}</button>
            </div>
          </div>

          <div v-else class="classification-form">
            <label>阅读状态</label>
            <div class="classification-statuses">
              <button :disabled="batchWorking" @click="submitClassificationStatus('unread')">未读</button>
              <button :disabled="batchWorking" @click="submitClassificationStatus('reading')">阅读中</button>
              <button :disabled="batchWorking" @click="submitClassificationStatus('finished')">已读完</button>
            </div>
            <p v-if="classificationError" class="classification-error">{{ classificationError }}</p>
            <div class="classification-footer">
              <button class="app-button" :disabled="batchWorking" @click="classificationStep = 'actions'">返回</button>
            </div>
          </div>
        </div>
      </div>
    </Transition>

    <!-- Empty/Loading State -->
    <div v-if="loading" class="flex flex-col items-center justify-center py-32 gap-4">
      <div class="app-progress-ring w-10 h-10 border-4 rounded-full animate-spin"></div>
      <p class="app-muted text-sm animate-pulse">正在获取书籍...</p>
    </div>
    <div v-else-if="books.length === 0" class="app-card text-center py-28 mx-auto max-w-lg">
      <div class="text-5xl mb-6 opacity-60">📚</div>
      <p class="text-lg app-title font-medium mb-3">书架空空如也</p>
      <p class="text-[13px] app-muted mb-8">支持 TXT 和 EPUB 格式的本地解析与无缝阅读</p>
      <div v-if="bookshelfShowAddEntry" class="flex items-center justify-center gap-3">
        <button @click="addBook" class="app-button app-button-primary px-8 py-2.5 text-[14px]">开启阅读之旅</button>
        <button @click="openFolderImport" class="app-button px-5 py-2.5 text-[14px]">导入文件夹</button>
      </div>
    </div>
    <div v-else-if="filteredBooks.length === 0" class="text-center py-28 mx-auto max-w-lg">
      <p class="text-lg app-muted mb-3">没有找到匹配的书籍</p>
      <button v-if="hasActiveFilters" @click="clearFilters" class="app-button px-4 py-1.5 text-[13px]">清除筛选</button>
    </div>

    <!-- GRID VIEW -->
    <div v-if="!loading && filteredBooks.length > 0 && viewMode === 'grid'" class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-8 pb-10">
      <div v-for="(book, index) in filteredBooks" :key="book.id" class="relative group cursor-pointer bookshelf-card flex flex-col"
           :style="{ animationDelay: `${index * 30}ms` }" @click="handleBookClick(book.id)" @contextmenu.prevent="openBookMetadataEditor(book)">
        <div class="app-card app-card-hover aspect-[3/4.2] overflow-hidden relative"
             :class="{'ring-2 ring-[var(--app-accent)]': book.pinned || selectedBookIds.has(book.id), 'bookshelf-selected': selectedBookIds.has(book.id)}">
          <div class="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[#111111]/90 opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10 pointer-events-none"></div>

          <div v-if="book.pinned" class="app-badge is-active absolute top-2 left-2 z-20 text-[10px] font-bold px-1.5 py-0.5">置顶</div>

          <BookCover class="w-full h-full rounded-xl bookshelf-grid-cover" :cover-path="book.coverFile" :title="book.title" />

          <div v-if="!managementMode" class="absolute top-2 right-2 flex flex-col gap-1.5 opacity-0 group-hover:opacity-100 transition-all duration-300 translate-y-2 group-hover:translate-y-0 z-20">
            <button @click.stop="openBookMetadataEditor(book)" class="p-1.5 bg-black/60 hover:bg-black/90 shadow-sm text-white/70 hover:text-white rounded-md backdrop-blur-md transition-colors border border-black/10 dark:border-white/10" title="编辑信息与标签">
              <span class="text-sm leading-none block">🏷️</span>
            </button>
            <button @click.stop="togglePin(book)" class="p-1.5 rounded-md backdrop-blur-md transition-colors border shadow-sm"
                    :class="book.pinned ? 'app-button-primary border-transparent' : 'bg-black/60 text-white/70 hover:bg-black/90 hover:text-white border-black/10 dark:border-white/10'" :title="book.pinned ? '取消置顶' : '置顶'">
              <span class="text-sm leading-none block">📌</span>
            </button>
            <button @click.stop="setCover(book.id)" class="p-1.5 bg-black/60 hover:bg-black/90 shadow-sm text-white/70 hover:text-white rounded-md backdrop-blur-md transition-colors border border-black/10 dark:border-white/10" title="设置封面">
              <span class="text-sm leading-none block">🖼️</span>
            </button>
            <button v-if="book.coverFile" @click.stop="removeCover(book.id)" class="p-1.5 bg-black/60 hover:bg-black/90 shadow-sm text-white/70 hover:text-white rounded-md backdrop-blur-md transition-colors border border-black/10 dark:border-white/10" title="取消封面">
              <span class="text-sm leading-none block">✕</span>
            </button>
            <button @click.stop="deleteBook(book.id)" class="p-1.5 bg-red-600/80 hover:bg-red-500 shadow-sm text-white rounded-md backdrop-blur-md transition-colors border border-transparent" title="删除">
              <span class="text-sm leading-none block">🗑️</span>
            </button>
          </div>
        </div>

        <div class="mt-3 px-1">
          <h3 class="font-semibold text-[14px] app-title truncate group-hover:text-[var(--app-accent)] transition-colors duration-200">{{ book.title }}</h3>
          <div class="flex items-center justify-between mt-0.5">
            <p v-if="book.author" class="text-[12px] app-muted truncate max-w-[65%]">{{ book.author }}</p>
            <p class="text-[10px] app-muted font-mono">{{ formatDate(book.lastReadAt) }}</p>
          </div>
          <p class="text-[11px] app-muted truncate mt-1">{{ formatChapter(book) }}</p>
          <div v-if="book.tags && book.tags.length > 0" class="flex flex-wrap items-center gap-1 mt-1.5">
            <button
              v-for="tag in book.tags.slice(0, 2)"
              :key="tag"
              type="button"
              class="app-chip px-1.5 py-0.5 text-[10px]"
              :class="{ 'is-active': selectedTags.includes(tag) }"
              @click.stop="toggleSelectedTag(tag)"
            >
              {{ tag }}
            </button>
            <span v-if="book.tags.length > 2" class="text-[10px] app-muted">+{{ book.tags.length - 2 }}</span>
          </div>
        </div>
      </div>

      <button
        v-if="bookshelfShowAddEntry && !managementMode"
        @click="addBook"
        :disabled="importing"
        class="app-card app-card-hover aspect-[3/4.2] flex flex-col items-center justify-center gap-3 text-center disabled:opacity-50"
      >
        <span class="text-4xl opacity-70">{{ importing ? '⏳' : '+' }}</span>
        <span class="text-[13px] app-title font-semibold">{{ importing ? '导入中...' : '添加书籍' }}</span>
      </button>
    </div>

    <!-- LIST VIEW -->
    <div v-if="!loading && filteredBooks.length > 0 && viewMode === 'list'" class="flex flex-col gap-2 pb-10">
      <div v-for="(book, index) in filteredBooks" :key="'list-'+book.id"
           class="bookshelf-list-row app-card app-card-hover group p-2 cursor-pointer bookshelf-card"
           :class="{ 'bookshelf-selected': selectedBookIds.has(book.id) }"
           :style="{ animationDelay: `${index * 20}ms` }" @click="handleBookClick(book.id)" @contextmenu.prevent="openBookMetadataEditor(book)">
        <div class="bookshelf-list-cover w-12 h-16 rounded-[var(--app-radius-button)] overflow-hidden shadow relative" :class="{'ring-1 ring-[var(--app-accent)]': book.pinned}">
          <BookCover class="w-full h-full" :cover-path="book.coverFile" :title="book.title" />
          <div v-if="book.pinned" class="absolute -top-1 -right-1 z-10 text-[8px] bg-[var(--app-accent)] text-[var(--app-text-on-primary)] px-1 rounded-sm">★</div>
        </div>
        <div class="bookshelf-list-info min-w-0">
          <div class="bookshelf-list-cell bookshelf-list-title min-w-0">
            <h3 class="bookshelf-list-value bookshelf-list-name font-semibold app-title truncate group-hover:text-[var(--app-accent)] transition-colors">{{ book.title }}</h3>
          </div>
          <div class="bookshelf-list-cell bookshelf-list-author min-w-0">
            <p class="bookshelf-list-value app-muted truncate">{{ book.author || '未知作者' }}</p>
          </div>
          <div class="bookshelf-list-cell bookshelf-list-chapter min-w-0">
            <p class="bookshelf-list-value app-muted truncate">{{ formatChapter(book) }}</p>
          </div>
          <div class="bookshelf-list-cell bookshelf-list-date min-w-0">
            <p class="bookshelf-list-value font-mono app-muted truncate">{{ formatDate(book.lastReadAt) || '未读' }}</p>
          </div>
        </div>
        <div v-if="!managementMode" class="bookshelf-list-actions">
          <button @click.stop="openBookMetadataEditor(book)" class="bookshelf-list-action app-icon-button" title="编辑信息与标签"><span class="block leading-none">🏷️</span></button>
          <button @click.stop="togglePin(book)" class="bookshelf-list-action app-icon-button" :class="book.pinned ? 'app-accent-text' : ''" title="置顶"><span class="block leading-none">📌</span></button>
          <button @click.stop="setCover(book.id)" class="bookshelf-list-action app-icon-button" title="设置封面"><span class="block leading-none">🖼️</span></button>
          <button
            v-if="book.coverFile"
            @click.stop="removeCover(book.id)"
            class="bookshelf-list-action app-icon-button"
            title="取消封面"
          ><span class="block leading-none">✕</span></button>
          <button @click.stop="deleteBook(book.id)" class="bookshelf-list-action rounded-full text-slate-600 dark:text-white/60 hover:bg-red-500/20 hover:text-red-400 transition-colors" title="删除"><span class="block leading-none">🗑️</span></button>
        </div>
      </div>
      <button
        v-if="bookshelfShowAddEntry && !managementMode"
        @click="addBook"
        :disabled="importing"
        class="app-card app-card-hover flex items-center justify-center gap-2 p-4 text-[13px] app-title font-semibold disabled:opacity-50"
      >
        <span>{{ importing ? '⏳' : '+' }}</span>
        <span>{{ importing ? '导入中...' : '添加书籍' }}</span>
      </button>
    </div>

    <AllTagsDialog :bookshelf="bookshelf" />
    <BookMetadataDialog :bookshelf="bookshelf" />
    <FolderImportDialog :bookshelf="bookshelf" />
  </div>
</template>

<style scoped>
.bookshelf-card {
  opacity: 0;
  transform: translateY(15px);
  animation: cardFadeIn 0.4s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
}

.bookshelf-selected {
  border-color: var(--app-accent) !important;
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--app-accent) 58%, transparent),
    0 14px 34px color-mix(in srgb, var(--app-accent) 16%, transparent) !important;
}

.classification-backdrop {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: var(--app-scrim);
}

.classification-panel {
  width: min(420px, 100%);
  padding: 20px;
  color: var(--app-text);
  background: var(--app-surface);
  border: 1px solid var(--app-border);
  border-radius: var(--app-radius-dialog);
  box-shadow: var(--app-shadow-hover);
}

.classification-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
}

.classification-header h3 { font-size: 17px; font-weight: 750; }
.classification-header p { margin-top: 3px; color: var(--app-text-muted); font-size: 12px; }
.classification-close { border: 0; background: transparent; color: var(--app-text-muted); cursor: pointer; }
.classification-actions { display: grid; gap: 7px; }
.classification-actions button,.classification-statuses button {
  min-height: 42px;
  padding: 9px 12px;
  color: var(--app-text);
  background: var(--app-surface-secondary);
  border: 1px solid var(--app-border);
  border-radius: var(--app-radius-button);
  cursor: pointer;
  text-align: left;
}
.classification-actions button:hover,.classification-statuses button:hover { border-color: var(--app-accent); background: var(--app-accent-soft); }
.classification-form { display: grid; gap: 12px; }
.classification-form>label { color: var(--app-text-secondary); font-size: 12px; font-weight: 700; }
.classification-form .app-input { width: 100%; padding: 10px 12px; }
.classification-statuses { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; }
.classification-statuses button { text-align: center; }
.classification-error { color: var(--app-danger); font-size: 12px; }
.classification-footer { display: flex; justify-content: flex-end; gap: 8px; margin-top: 4px; }

.bookshelf-list-row {
  position: relative;
  display: grid;
  grid-template-columns: 3rem minmax(0, 1fr);
  align-items: center;
  column-gap: 1rem;
  min-height: 5rem;
}

.bookshelf-list-cover {
  align-self: center;
}

.bookshelf-list-info {
  display: grid;
  grid-template-columns:
    minmax(10rem, 1.3fr)
    minmax(7rem, 0.78fr)
    minmax(13rem, 1.45fr)
    minmax(7.5rem, 0.72fr);
  align-items: center;
  column-gap: 1rem;
}

.bookshelf-list-cell {
  min-width: 0;
}

.bookshelf-list-value {
  font-size: 14px;
  line-height: 1.42;
}

.bookshelf-list-name {
  font-size: 15px;
}

.bookshelf-list-date {
  text-align: right;
  transition: opacity var(--app-motion);
}

.bookshelf-list-actions {
  position: absolute;
  top: 50%;
  right: 0.75rem;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.375rem;
  padding: 0.25rem 0.375rem;
  border: 1px solid var(--app-border);
  border-radius: var(--app-radius-pill);
  background: color-mix(in srgb, rgb(var(--app-glass-strong-rgb)) 82%, transparent);
  box-shadow: 0 12px 28px rgba(15, 23, 42, 0.14);
  opacity: 0;
  pointer-events: none;
  transform: translateY(-50%) translateX(0.35rem);
  transition: opacity var(--app-motion), transform var(--app-motion);
  backdrop-filter: blur(14px);
}

.bookshelf-list-action {
  width: 2rem;
  height: 2rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  line-height: 1;
}

.bookshelf-list-row:hover .bookshelf-list-actions,
.bookshelf-list-row:focus-within .bookshelf-list-actions {
  opacity: 1;
  pointer-events: auto;
  transform: translateY(-50%) translateX(0);
}

.bookshelf-list-row:hover .bookshelf-list-date,
.bookshelf-list-row:focus-within .bookshelf-list-date {
  opacity: 0.2;
}

@media (max-width: 980px) {
  .bookshelf-list-row {
    align-items: start;
  }

  .bookshelf-list-info {
    grid-template-columns: minmax(0, 1fr) minmax(7rem, 0.65fr);
    row-gap: 0.45rem;
  }

  .bookshelf-list-date {
    text-align: left;
  }
}

@media (max-width: 700px) {
  .bookshelf-list-row {
    grid-template-columns: 3rem minmax(0, 1fr);
  }

  .bookshelf-list-info {
    grid-template-columns: minmax(0, 1fr);
    padding-right: 0;
  }

  .bookshelf-list-actions {
    position: static;
    grid-column: 2;
    justify-content: flex-start;
    margin-top: 0.4rem;
    opacity: 1;
    pointer-events: auto;
    transform: none;
  }

  .bookshelf-list-row:hover .bookshelf-list-actions,
  .bookshelf-list-row:focus-within .bookshelf-list-actions {
    transform: none;
  }

  .bookshelf-list-row:hover .bookshelf-list-date,
  .bookshelf-list-row:focus-within .bookshelf-list-date {
    opacity: 1;
  }
}

@keyframes cardFadeIn {
  to { opacity: 1; transform: translateY(0); }
}
</style>
