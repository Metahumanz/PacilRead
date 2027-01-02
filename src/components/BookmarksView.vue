<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  deleteBookmark,
  fetchBookmarks,
  type BookmarkRecord,
  type BookmarkTarget,
} from '../composables/useBookmarks'
import { useAppTheme } from '../composables/useAppTheme'
import { confirmDialog } from '../composables/useConfirmDialog'
import { notifySuccess } from '../composables/useNotifications'
import AppIcon from './common/AppIcon.vue'
import BookCover from './common/BookCover.vue'

const emit = defineEmits<{
  (e: 'open-book', bookId: number, target: BookmarkTarget): void
}>()

const { appUiMode } = useAppTheme()
const isModern = computed(() => appUiMode.value === 'modern')

const bookmarks = ref<BookmarkRecord[]>([])
const loading = ref(true)
const searchQuery = ref('')
const selectedBookFilter = ref('all')
const managementMode = ref(false)
const selectedUuids = ref<Set<string>>(new Set())

const bookKeyOf = (bookmark: BookmarkRecord) => (
  bookmark.bookIdentity || (bookmark.bookId ? `book:${bookmark.bookId}` : `title:${bookmark.bookTitle}`)
)

const bookFilterOptions = computed(() => {
  const counts = new Map<string, { key: string; label: string; count: number }>()
  for (const bookmark of bookmarks.value) {
    const key = bookKeyOf(bookmark)
    const existing = counts.get(key)
    if (existing) {
      existing.count += 1
    } else {
      counts.set(key, {
        key,
        label: bookmark.bookTitle || '未命名书籍',
        count: 1,
      })
    }
  }
  return Array.from(counts.values()).sort((a, b) => (
    b.count - a.count || a.label.localeCompare(b.label, 'zh-CN')
  ))
})

const filteredBookmarks = computed(() => {
  const query = searchQuery.value.trim().toLowerCase()
  return bookmarks.value.filter((bookmark) => {
    if (selectedBookFilter.value !== 'all' && bookKeyOf(bookmark) !== selectedBookFilter.value) {
      return false
    }
    if (!query) return true
    return (
      bookmark.bookTitle.toLowerCase().includes(query) ||
      bookmark.bookAuthor.toLowerCase().includes(query) ||
      bookmark.chapterTitle.toLowerCase().includes(query) ||
      bookmark.summary.toLowerCase().includes(query)
    )
  })
})

const selectedCount = computed(() => selectedUuids.value.size)

const allFilteredSelected = computed(() => (
  filteredBookmarks.value.length > 0 &&
  filteredBookmarks.value.every((bookmark) => selectedUuids.value.has(bookmark.uuid))
))

const toggleManagementMode = () => {
  managementMode.value = !managementMode.value
  selectedUuids.value = new Set()
}

const toggleSelect = (uuid: string) => {
  const next = new Set(selectedUuids.value)
  if (next.has(uuid)) next.delete(uuid)
  else next.add(uuid)
  selectedUuids.value = next
}

const toggleSelectAllFiltered = () => {
  if (allFilteredSelected.value) {
    const next = new Set(selectedUuids.value)
    for (const bookmark of filteredBookmarks.value) {
      next.delete(bookmark.uuid)
    }
    selectedUuids.value = next
    return
  }
  const next = new Set(selectedUuids.value)
  for (const bookmark of filteredBookmarks.value) {
    next.add(bookmark.uuid)
  }
  selectedUuids.value = next
}

const loadBookmarks = async () => {
  loading.value = true
  try {
    bookmarks.value = await fetchBookmarks()
    const valid = new Set(bookmarks.value.map((item) => item.uuid))
    selectedUuids.value = new Set(Array.from(selectedUuids.value).filter((uuid) => valid.has(uuid)))
    if (
      selectedBookFilter.value !== 'all' &&
      !bookmarks.value.some((item) => bookKeyOf(item) === selectedBookFilter.value)
    ) {
      selectedBookFilter.value = 'all'
    }
  } finally {
    loading.value = false
  }
}

const handleRowClick = (bookmark: BookmarkRecord) => {
  if (managementMode.value) {
    toggleSelect(bookmark.uuid)
    return
  }
  openBookmark(bookmark)
}

const openBookmark = (bookmark: BookmarkRecord) => {
  if (!bookmark.bookId) return
  emit('open-book', bookmark.bookId, {
    uuid: bookmark.uuid,
    chapterOrderIndex: bookmark.chapterOrderIndex,
    chapterOffset: bookmark.chapterOffset,
  })
}

const removeBookmark = async (bookmark: BookmarkRecord) => {
  await deleteBookmark(bookmark.uuid)
  await loadBookmarks()
  notifySuccess('已删除书签')
}

const batchDeleteSelected = async () => {
  const targets = Array.from(selectedUuids.value)
  if (targets.length === 0) return
  const confirmed = await confirmDialog({
    title: '删除选中的书签',
    message: `确定删除已选中的 ${targets.length} 条书签吗？删除后无法恢复。`,
    confirmText: '删除',
    tone: 'danger',
  })
  if (!confirmed) return
  for (const uuid of targets) {
    await deleteBookmark(uuid)
  }
  selectedUuids.value = new Set()
  managementMode.value = false
  await loadBookmarks()
  notifySuccess(`已删除 ${targets.length} 条书签`)
}

const formatTime = (time: number) => new Date(time).toLocaleString()

onMounted(() => {
  loadBookmarks().catch((error) => console.error('Load bookmarks failed:', error))
})
</script>

<template>
  <div
    class="pt-6"
    :class="isModern
      ? (managementMode ? 'min-h-[calc(100vh-9rem)] md:min-h-[calc(100vh-5.5rem)] flex flex-col pb-4' : 'pb-4')
      : 'pb-20'"
  >
    <!-- Modern 2-Row Header -->
    <template v-if="isModern">
      <div class="flex flex-wrap items-center justify-between gap-4 mb-3.5">
        <div>
          <h2 class="app-title text-[22px] font-semibold tracking-tight">书签</h2>
          <p class="app-muted text-[12.5px] mt-0.5">
            共 {{ filteredBookmarks.length }} 条阅读位置
            <template v-if="selectedBookFilter !== 'all'">（已筛选）</template>
          </p>
        </div>

        <button
          v-if="bookmarks.length > 0"
          type="button"
          data-testid="bookmarks-toggle-management"
          class="app-button modern-ctrl-md px-3.5 text-[13px] gap-1.5 shrink-0"
          :class="{ 'app-button-primary': managementMode }"
          @click="toggleManagementMode"
        >
          <AppIcon :name="managementMode ? 'check' : 'sliders'" :size="14" />
          <span>{{ managementMode ? '完成' : '批量管理' }}</span>
        </button>
      </div>

      <div class="flex flex-wrap items-center gap-2.5 mb-5">
        <div class="relative flex-1 min-w-[min(180px,100%)] max-w-[380px] group">
          <AppIcon
            name="search"
            :size="15"
            class="absolute left-3.5 top-1/2 -translate-y-1/2 opacity-55 pointer-events-none z-10 transition-colors group-focus-within:opacity-95 group-focus-within:text-[var(--app-accent)]"
          />
          <input
            v-model="searchQuery"
            type="text"
            placeholder="搜索书名、章节或摘要..."
            class="app-input modern-ctrl-md w-full !rounded-full pl-9 pr-9 text-[13px]"
          />
          <Transition name="bookmark-fade">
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
          </Transition>
        </div>

        <select
          v-if="bookFilterOptions.length > 0"
          v-model="selectedBookFilter"
          class="app-select modern-ctrl-md pl-3 pr-7 text-[13px] w-full sm:w-auto max-w-full sm:max-w-[14rem] shrink-0"
          aria-label="按书籍筛选书签"
        >
          <option value="all">全部书籍 ({{ bookmarks.length }})</option>
          <option v-for="option in bookFilterOptions" :key="option.key" :value="option.key">
            {{ option.label }} ({{ option.count }})
          </option>
        </select>
      </div>
    </template>

    <!-- Classic Header & Management Bar -->
    <template v-else>
      <div class="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h2 class="app-title text-[22px] font-semibold">书签</h2>
          <p class="app-muted text-[13px] mt-1">
            共 {{ filteredBookmarks.length }} 条阅读位置
            <template v-if="selectedBookFilter !== 'all'">（已筛选）</template>
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2.5 flex-1 justify-end min-w-0">
          <div v-if="bookFilterOptions.length > 0" class="relative w-full sm:w-auto max-w-full sm:max-w-[14rem] shrink-0">
            <select
              v-model="selectedBookFilter"
              class="app-select pl-3 pr-7 py-2 text-[13px] w-full sm:w-auto max-w-full sm:max-w-[14rem]"
              aria-label="按书籍筛选书签"
            >
              <option value="all">全部书籍 ({{ bookmarks.length }})</option>
              <option v-for="option in bookFilterOptions" :key="option.key" :value="option.key">
                {{ option.label }} ({{ option.count }})
              </option>
            </select>
          </div>

          <div class="relative w-full max-w-[18rem] min-w-[11rem]">
            <span class="absolute left-3 top-1/2 -translate-y-1/2 opacity-60 pointer-events-none flex items-center">
              🔍
            </span>
            <input
              v-model="searchQuery"
              type="text"
              placeholder="搜索书名、章节或摘要..."
              class="app-input w-full pl-9 pr-4 py-2 text-[13px]"
            />
          </div>

          <button
            v-if="bookmarks.length > 0"
            type="button"
            class="app-button px-3.5 py-2 text-[13px] inline-flex items-center gap-1.5"
            :class="{ 'app-button-primary': managementMode }"
            @click="toggleManagementMode"
          >
            <span>{{ managementMode ? '退出管理' : '批量管理' }}</span>
          </button>
        </div>
      </div>

      <div
        v-if="managementMode && filteredBookmarks.length > 0"
        class="app-card px-4 py-3 mb-4 flex flex-wrap items-center justify-between gap-3"
      >
        <div class="flex items-center gap-3 text-[13px]">
          <button
            type="button"
            class="app-button px-3 py-1.5 text-[12px]"
            @click="toggleSelectAllFiltered"
          >
            {{ allFilteredSelected ? '取消全选' : '全选当前列表' }}
          </button>
          <span class="app-muted">已选 {{ selectedCount }} 项</span>
        </div>
        <div class="flex items-center gap-2">
          <button
            type="button"
            class="app-button px-3.5 py-1.5 text-[12px] text-[var(--app-danger)] disabled:opacity-40 inline-flex items-center gap-1.5"
            :disabled="selectedCount === 0"
            @click="batchDeleteSelected"
          >
            <span>删除选中</span>
          </button>
        </div>
      </div>
    </template>

    <div v-if="loading" class="flex flex-col items-center justify-center py-28 gap-4">
      <div class="app-progress-ring w-10 h-10 border-4 rounded-full animate-spin"></div>
      <p class="app-muted text-sm">正在整理书签...</p>
    </div>

    <div v-else-if="filteredBookmarks.length === 0" class="app-card text-center py-24">
      <div class="mb-5 opacity-60 flex justify-center">
        <AppIcon v-if="isModern" name="bookmarks" :size="44" :stroke-width="1.5" />
        <span v-else class="text-5xl">🔖</span>
      </div>
      <div class="app-title text-[18px] font-semibold">
        {{ bookmarks.length === 0 ? '还没有书签' : '没有匹配的书签' }}
      </div>
      <p class="app-muted text-[13px] mt-2">
        {{ bookmarks.length === 0 ? '在阅读器顶部菜单中可以保存当前位置。' : '试试调整筛选书籍或清空搜索关键词。' }}
      </p>
    </div>

    <TransitionGroup
      v-else
      tag="div"
      name="bookmark-item"
      class="app-card app-divide-y overflow-hidden relative"
      :class="isModern && managementMode ? 'mb-6' : ''"
    >
      <div
        v-for="bookmark in filteredBookmarks"
        :key="bookmark.uuid"
        role="button"
        tabindex="0"
        class="app-row w-full px-5 py-4 text-left flex items-center gap-4 cursor-pointer"
        :class="{
          'opacity-60 cursor-not-allowed': !managementMode && !bookmark.bookId,
          'bg-[var(--app-accent-soft)]': managementMode && selectedUuids.has(bookmark.uuid)
        }"
        @click="handleRowClick(bookmark)"
        @keydown.enter.prevent="handleRowClick(bookmark)"
      >
        <Transition name="bookmark-check">
          <div
            v-if="managementMode"
            class="w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors overflow-hidden"
            :class="selectedUuids.has(bookmark.uuid)
              ? 'bg-[var(--app-accent)] border-[var(--app-accent)] text-[var(--app-text-on-primary)]'
              : 'border-[var(--app-border-strong)] bg-transparent'"
          >
            <AppIcon v-if="selectedUuids.has(bookmark.uuid)" name="check" :size="13" :stroke-width="2.5" />
          </div>
        </Transition>

        <BookCover
          class="w-12 h-16 rounded-[var(--app-radius-input)] shrink-0 border border-[var(--app-border)]"
          :cover-path="bookmark.coverPath"
          :title="bookmark.bookTitle"
        />
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2 min-w-0">
            <div class="app-title text-[14px] font-semibold truncate">{{ bookmark.bookTitle || '未命名书籍' }}</div>
            <span class="app-badge px-2 py-0.5 text-[10px] shrink-0">{{ bookmark.progressPercent }}%</span>
          </div>
          <div class="app-muted text-[12px] truncate mt-1">
            {{ bookmark.bookAuthor || '未知作者' }} · {{ bookmark.chapterTitle || `第 ${bookmark.chapterOrderIndex + 1} 章` }}
          </div>
          <div class="text-[12px] app-muted mt-2 line-clamp-2">
            {{ bookmark.summary || '无摘要' }}
          </div>
        </div>
        <div class="shrink-0 text-right hidden md:block">
          <div class="app-muted text-[11px]">{{ formatTime(bookmark.updatedAt) }}</div>
          <div v-if="!bookmark.bookId" class="text-[11px] text-[var(--app-warning)] mt-2">未绑定本地书籍</div>
        </div>
        <Transition name="bookmark-fade">
          <button
            v-if="!managementMode"
            type="button"
            class="app-icon-button p-2 shrink-0 text-[var(--app-text-muted)] hover:text-[var(--app-danger)]"
            title="删除书签"
            @click.stop="removeBookmark(bookmark)"
          >
            <AppIcon v-if="isModern" name="trash" :size="16" />
            <template v-else>🗑️</template>
          </button>
        </Transition>
      </div>
    </TransitionGroup>

    <!-- Bottom Floating Batch Management Bar (Modern) -->
    <Transition name="floating-bar-rise">
      <div
        v-if="isModern && managementMode && filteredBookmarks.length > 0"
        data-testid="bookmarks-floating-batch-bar"
        class="modern-floating-bar glass-floating-surface sticky bottom-[88px] md:bottom-5 mx-auto mt-auto w-fit z-40 max-w-full"
      >
        <button
          type="button"
          class="app-button modern-ctrl-sm px-3 text-[12px] whitespace-nowrap"
          @click="toggleSelectAllFiltered"
        >
          {{ allFilteredSelected ? '取消全选' : '全选当前列表' }}
        </button>
        <span class="app-badge modern-ctrl-sm px-3 text-[12px] font-medium whitespace-nowrap">
          已选 {{ selectedCount }} 项
        </span>
        <button
          type="button"
          class="app-button app-button-danger modern-ctrl-sm px-3 text-[12px] gap-1.5 whitespace-nowrap disabled:opacity-40"
          :disabled="selectedCount === 0"
          @click="batchDeleteSelected"
        >
          <AppIcon name="trash" :size="13" />
          <span>删除选中</span>
        </button>
        <button
          type="button"
          class="app-button app-button-primary modern-ctrl-sm px-3.5 text-[12px] gap-1.5 whitespace-nowrap"
          @click="toggleManagementMode"
        >
          <AppIcon name="check" :size="13" />
          <span>完成</span>
        </button>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.bookmark-item-move {
  transition: transform 280ms cubic-bezier(0.22, 1, 0.36, 1);
}

.bookmark-item-enter-active {
  transition: opacity 220ms cubic-bezier(0.22, 1, 0.36, 1), transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
}

.bookmark-item-leave-active {
  transition: opacity 150ms cubic-bezier(0.4, 0, 1, 1), transform 150ms cubic-bezier(0.4, 0, 1, 1);
}

.bookmark-item-enter-from,
.bookmark-item-leave-to {
  opacity: 0;
  transform: translateY(6px);
}

.bookmark-check-enter-active,
.bookmark-check-leave-active {
  transition: opacity 180ms cubic-bezier(0.22, 1, 0.36, 1), transform 200ms cubic-bezier(0.22, 1, 0.36, 1), width 200ms cubic-bezier(0.22, 1, 0.36, 1), margin 200ms cubic-bezier(0.22, 1, 0.36, 1);
}

.bookmark-check-enter-from,
.bookmark-check-leave-to {
  opacity: 0;
  width: 0;
  margin-right: -1rem;
  transform: scale(0.6);
}

.bookmark-fade-enter-active,
.bookmark-fade-leave-active {
  transition: opacity 160ms ease;
}

.bookmark-fade-enter-from,
.bookmark-fade-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .bookmark-item-move,
  .bookmark-item-enter-active,
  .bookmark-item-leave-active,
  .bookmark-check-enter-active,
  .bookmark-check-leave-active,
  .bookmark-fade-enter-active,
  .bookmark-fade-leave-active {
    transition-duration: 60ms;
  }

  .bookmark-item-enter-from,
  .bookmark-item-leave-to,
  .bookmark-check-enter-from,
  .bookmark-check-leave-to {
    transform: none;
  }
}
</style>
