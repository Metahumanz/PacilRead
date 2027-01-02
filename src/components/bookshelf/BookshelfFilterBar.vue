<script setup lang="ts">
import { computed } from 'vue'
import type { UseBookshelfReturn } from '../../composables/useBookshelf'
import { useAppTheme } from '../../composables/useAppTheme'
import AppIcon from '../common/AppIcon.vue'

const props = withDefaults(defineProps<{
  bookshelf: UseBookshelfReturn
  expanded?: boolean
  forceShowAll?: boolean
}>(), {
  expanded: false,
  forceShowAll: false,
})

const { appUiMode } = useAppTheme()
const isModern = computed(() => appUiMode.value === 'modern')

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

const showStatusSection = computed(() => (
  props.expanded || props.forceShowAll || bookshelfPinStatusFilter.value || Boolean(selectedStatus.value)
))

const showSeriesSection = computed(() => (
  (props.expanded || props.forceShowAll || bookshelfPinSeriesFilter.value) && seriesCounts.value.length > 0
) || Boolean(selectedSeries.value))

const showTagSection = computed(() => (
  (props.expanded || props.forceShowAll || bookshelfPinTagFilter.value) && tagCounts.value.length > 0
) || selectedTags.value.length > 0)

const showBar = computed(() => (
  showStatusSection.value || showSeriesSection.value || showTagSection.value || hasActiveFilters.value
))
</script>

<template>
  <div
    class="bookshelf-filter-collapse"
    :class="{ 'is-open': showBar }"
    :aria-hidden="!showBar"
  >
    <div class="bookshelf-filter-inner">
      <div class="pb-5 pt-0.5 flex flex-wrap items-center gap-2">
        <!-- Status Capsules -->
        <div
          v-if="showStatusSection"
          class="inline-flex items-center p-0.5 rounded-full border border-[var(--app-border)] bg-[color-mix(in_srgb,var(--app-surface-secondary)_75%,transparent)]"
          :class="isModern ? 'h-[32px] box-border' : ''"
        >
          <button
            v-for="opt in statusOptions"
            :key="opt.value || 'all'"
            type="button"
            :data-filter-status="opt.value || 'all'"
            class="rounded-full text-[12px] font-medium transition-all duration-200 active:scale-[0.96] inline-flex items-center justify-center"
            :class="[
              isModern ? 'h-[26px] px-3' : 'px-3 py-1',
              selectedStatus === opt.value
                ? 'bg-[var(--app-accent)] text-[var(--app-text-on-primary)] shadow-sm'
                : 'app-muted hover:text-[var(--app-text)]'
            ]"
            @click="selectedStatus = opt.value"
          >
            {{ opt.label }}
          </button>
        </div>

        <!-- Series Select Capsule -->
        <select
          v-if="showSeriesSection"
          v-model="selectedSeries"
          aria-label="按系列筛选"
          class="app-select !rounded-full px-3 text-[12px] max-w-[160px]"
          :class="isModern ? 'h-[32px] py-0' : 'py-1'"
        >
          <option value="">全部系列</option>
          <option v-for="item in seriesCounts" :key="item.series" :value="item.series">
            {{ item.series }} ({{ item.count }})
          </option>
        </select>

        <!-- Quick Tag Strip -->
        <template v-if="showTagSection">
          <template v-if="bookshelfShowsQuickTagStrip">
            <button
              v-for="item in quickTags"
              :key="item.tag"
              type="button"
              :data-filter-tag="item.tag"
              class="app-chip px-2.5 text-[12px] inline-flex items-center gap-1 transition-all duration-150 active:scale-[0.96]"
              :class="[isModern ? 'h-[32px]' : 'py-1', { 'is-active': selectedTags.includes(item.tag) }]"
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
            class="app-chip px-3 text-[12px] inline-flex items-center gap-1.5 transition-all duration-150 active:scale-[0.96] hover:border-[var(--app-accent)]"
            :class="[isModern ? 'h-[32px]' : 'py-1', { 'is-active': !bookshelfShowsQuickTagStrip && selectedTags.length > 0 }]"
            @click="openAllTagsDialog"
          >
            <AppIcon name="tag" :size="12" />
            <span>
              {{ selectedTags.length > 0 ? `已选 ${selectedTags.length} 个标签` : `全部标签 (${tagCounts.length})` }}
            </span>
          </button>

          <!-- Multi-tag AND / OR Match Toggle -->
          <Transition name="filter-chip-pop">
            <button
              v-if="selectedTags.length >= 2"
              type="button"
              data-testid="toggle-tag-match-mode"
              class="app-chip px-2.5 text-[11.5px] font-semibold border-[var(--app-accent)] text-[var(--app-accent)] inline-flex items-center transition-all duration-150 active:scale-[0.96]"
              :class="isModern ? 'h-[32px]' : 'py-1'"
              title="点击切换多标签匹配逻辑"
              @click="toggleTagMatchMode"
            >
              {{ tagMatchMode === 'all' ? '匹配：且 (全部)' : '匹配：或 (任一)' }}
            </button>
          </Transition>
        </template>

        <!-- Clear Filters -->
        <Transition name="filter-chip-pop">
          <button
            v-if="hasActiveFilters"
            type="button"
            data-testid="clear-bookshelf-filters"
            class="app-button !rounded-full px-2.5 text-[11.5px] inline-flex items-center gap-1 ml-auto transition-all duration-150 active:scale-[0.96]"
            :class="isModern ? 'h-[32px]' : 'py-1'"
            @click="clearFilters"
          >
            <AppIcon name="x" :size="12" />
            <span>清除筛选</span>
          </button>
        </Transition>
      </div>
    </div>
  </div>
</template>

<style scoped>
.bookshelf-filter-collapse {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  transform: translateY(-4px);
  pointer-events: none;
  transition:
    grid-template-rows 240ms cubic-bezier(0.22, 1, 0.36, 1),
    opacity 180ms cubic-bezier(0.22, 1, 0.36, 1),
    transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

.bookshelf-filter-collapse.is-open {
  grid-template-rows: 1fr;
  opacity: 1;
  transform: translateY(0);
  pointer-events: auto;
}

.bookshelf-filter-inner {
  overflow: hidden;
  min-height: 0;
}

.filter-chip-pop-enter-active,
.filter-chip-pop-leave-active {
  transition: opacity 180ms ease, transform 200ms cubic-bezier(0.22, 1, 0.36, 1);
}

.filter-chip-pop-enter-from,
.filter-chip-pop-leave-to {
  opacity: 0;
  transform: scale(0.9);
}

@media (prefers-reduced-motion: reduce) {
  .bookshelf-filter-collapse,
  .filter-chip-pop-enter-active,
  .filter-chip-pop-leave-active {
    transition-duration: 60ms;
  }

  .bookshelf-filter-collapse,
  .filter-chip-pop-enter-from,
  .filter-chip-pop-leave-to {
    transform: none;
  }
}
</style>
