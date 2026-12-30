<script setup lang="ts">
import { computed } from 'vue'
import type { UseBookshelfReturn } from '../../composables/useBookshelf'
import AppIcon from '../common/AppIcon.vue'

const props = defineProps<{
  bookshelf: UseBookshelfReturn
}>()

const {
  selectedTags,
  tagMatchMode,
  selectedSeries,
  selectedStatus,
  tagCounts,
  seriesCounts,
  hasActiveFilters,
  bookshelfPinTagFilter,
  bookshelfPinSeriesFilter,
  bookshelfPinStatusFilter,
  bookshelfShowsQuickTagStrip,
  toggleSelectedTag,
  toggleTagMatchMode,
  openAllTagsDialog,
  clearFilters,
} = props.bookshelf

const quickTags = computed(() => tagCounts.value.slice(0, 8))

const statusOptions = [
  { value: '', label: '全部' },
  { value: 'unread', label: '未读' },
  { value: 'reading', label: '阅读中' },
  { value: 'finished', label: '已读完' },
]

const showBar = computed(() => (
  bookshelfPinStatusFilter.value
  || (bookshelfPinSeriesFilter.value && seriesCounts.value.length > 0)
  || Boolean(selectedSeries.value)
  || (bookshelfPinTagFilter.value && tagCounts.value.length > 0)
  || hasActiveFilters.value
))
</script>

<template>
  <div v-if="showBar" class="mb-5 flex flex-wrap items-center gap-2">
    <!-- Status Capsules -->
    <div
      v-if="bookshelfPinStatusFilter"
      class="inline-flex items-center p-0.5 rounded-full border border-[var(--app-border)] bg-[color-mix(in_srgb,var(--app-surface-secondary)_75%,transparent)]"
    >
      <button
        v-for="opt in statusOptions"
        :key="opt.value || 'all'"
        type="button"
        :data-filter-status="opt.value || 'all'"
        class="px-3 py-1 rounded-full text-[12px] font-medium transition-colors"
        :class="selectedStatus === opt.value
          ? 'bg-[var(--app-accent)] text-[var(--app-text-on-primary)] shadow-sm'
          : 'app-muted hover:text-[var(--app-text)]'"
        @click="selectedStatus = opt.value"
      >
        {{ opt.label }}
      </button>
    </div>

    <!-- Series Select Capsule -->
    <select
      v-if="(bookshelfPinSeriesFilter && seriesCounts.length > 0) || selectedSeries"
      v-model="selectedSeries"
      aria-label="按系列筛选"
      class="app-select !rounded-full px-3 py-1 text-[12px] max-w-[160px]"
    >
      <option value="">全部系列</option>
      <option v-for="item in seriesCounts" :key="item.series" :value="item.series">
        {{ item.series }} ({{ item.count }})
      </option>
    </select>

    <!-- Quick Tag Strip -->
    <template v-if="bookshelfPinTagFilter && tagCounts.length > 0">
      <template v-if="bookshelfShowsQuickTagStrip">
        <button
          v-for="item in quickTags"
          :key="item.tag"
          type="button"
          :data-filter-tag="item.tag"
          class="app-chip px-2.5 py-1 text-[12px] inline-flex items-center gap-1 transition-colors"
          :class="{ 'is-active': selectedTags.includes(item.tag) }"
          @click="toggleSelectedTag(item.tag)"
        >
          <span># {{ item.tag }}</span>
          <span class="opacity-70 text-[11px]">{{ item.count }}</span>
        </button>
      </template>

      <!-- All Tags Dialog Trigger -->
      <button
        type="button"
        data-testid="open-all-tags"
        class="app-chip px-3 py-1 text-[12px] inline-flex items-center gap-1.5 transition-colors hover:border-[var(--app-accent)]"
        :class="{ 'is-active': !bookshelfShowsQuickTagStrip && selectedTags.length > 0 }"
        @click="openAllTagsDialog"
      >
        <AppIcon name="tag" :size="12" />
        <span>
          {{ selectedTags.length > 0 ? `已选 ${selectedTags.length} 个标签` : `全部标签 (${tagCounts.length})` }}
        </span>
      </button>

      <!-- Multi-tag AND / OR Match Toggle -->
      <button
        v-if="selectedTags.length >= 2"
        type="button"
        data-testid="toggle-tag-match-mode"
        class="app-chip px-2.5 py-1 text-[11.5px] font-semibold border-[var(--app-accent)] text-[var(--app-accent)]"
        title="点击切换多标签匹配逻辑"
        @click="toggleTagMatchMode"
      >
        {{ tagMatchMode === 'all' ? '匹配：且 (全部)' : '匹配：或 (任一)' }}
      </button>
    </template>

    <!-- Clear Filters -->
    <button
      v-if="hasActiveFilters"
      type="button"
      data-testid="clear-bookshelf-filters"
      class="app-button !rounded-full px-2.5 py-1 text-[11.5px] inline-flex items-center gap-1 ml-auto"
      @click="clearFilters"
    >
      <AppIcon name="x" :size="12" />
      <span>清除筛选</span>
    </button>
  </div>
</template>
