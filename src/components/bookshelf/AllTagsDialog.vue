<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import type { UseBookshelfReturn } from '../../composables/useBookshelf'
import { useAppTheme } from '../../composables/useAppTheme'
import AppIcon from '../common/AppIcon.vue'

const props = defineProps<{
  bookshelf: UseBookshelfReturn
}>()

const { appUiMode } = useAppTheme()
const isModern = computed(() => appUiMode.value === 'modern')

const {
  showAllTagsDialog,
  selectedTags,
  tagMatchMode,
  tagCounts,
  toggleSelectedTag,
  setTagMatchMode,
  clearSelectedTags,
  closeAllTagsDialog,
} = props.bookshelf

const tagQuery = ref('')

const filteredTagCounts = computed(() => {
  const q = tagQuery.value.trim().toLocaleLowerCase()
  if (!q) return tagCounts.value
  return tagCounts.value.filter(item => item.tag.toLocaleLowerCase().includes(q))
})

const handleKeydown = (e: KeyboardEvent) => {
  if (!showAllTagsDialog.value || e.key !== 'Escape') return
  e.preventDefault()
  e.stopImmediatePropagation()
  e.stopPropagation()
  closeAllTagsDialog()
}

onMounted(() => window.addEventListener('keydown', handleKeydown, true))
onUnmounted(() => window.removeEventListener('keydown', handleKeydown, true))
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div
        v-if="showAllTagsDialog"
        class="fixed inset-0 app-modal-backdrop z-[210] flex items-center justify-center p-3 sm:p-6"
        @click.self="closeAllTagsDialog"
        @wheel.stop
      >
        <div
          class="w-full max-w-lg p-5 text-[var(--app-text)]"
          :class="isModern ? 'modern-dialog-card' : 'app-card app-card-strong shadow-2xl'"
          role="dialog"
          aria-modal="true"
          aria-labelledby="all-tags-dialog-title"
        >
          <div class="flex items-start justify-between gap-4 mb-4">
            <div>
              <h3 id="all-tags-dialog-title" class="text-[16px] font-semibold app-title">全部标签筛选</h3>
              <p class="text-[12px] app-muted mt-0.5">
                共 {{ tagCounts.length }} 个标签，已选 {{ selectedTags.length }} 个
              </p>
            </div>
            <button
              type="button"
              :class="isModern ? 'modern-dialog-close' : 'app-icon-button w-7 h-7 flex items-center justify-center'"
              aria-label="关闭弹窗"
              @click="closeAllTagsDialog"
            >
              <AppIcon name="x" :size="15" />
            </button>
          </div>

          <div class="flex flex-wrap items-center gap-2 mb-4">
            <div class="relative flex-1 min-w-[min(180px,100%)]">
              <AppIcon name="search" :size="14" class="absolute left-3 top-1/2 -translate-y-1/2 opacity-55 pointer-events-none" />
              <input
                v-model="tagQuery"
                type="text"
                placeholder="搜索标签..."
                class="app-input w-full pl-8 pr-3 text-[12.5px]"
                :class="isModern ? 'modern-ctrl-md' : 'py-1.5'"
              />
            </div>

            <div
              class="inline-flex items-center p-0.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-secondary)]"
              :class="isModern ? 'h-[36px] box-border' : ''"
            >
              <button
                type="button"
                data-all-tags-mode="all"
                class="px-2.5 rounded-md text-[12px] font-medium transition-colors"
                :class="[isModern ? 'h-[30px]' : 'py-1', tagMatchMode === 'all' ? 'bg-[var(--app-accent)] text-[var(--app-text-on-primary)]' : 'app-muted']"
                @click="setTagMatchMode('all')"
              >
                且（全部）
              </button>
              <button
                type="button"
                data-all-tags-mode="any"
                class="px-2.5 rounded-md text-[12px] font-medium transition-colors"
                :class="[isModern ? 'h-[30px]' : 'py-1', tagMatchMode === 'any' ? 'bg-[var(--app-accent)] text-[var(--app-text-on-primary)]' : 'app-muted']"
                @click="setTagMatchMode('any')"
              >
                或（任一）
              </button>
            </div>
          </div>

          <div v-if="filteredTagCounts.length === 0" class="py-10 text-center text-[13px] app-muted">
            没有匹配的标签
          </div>

          <div v-else class="flex flex-wrap gap-2 max-h-64 overflow-y-auto pr-1 custom-scrollbar">
            <button
              v-for="item in filteredTagCounts"
              :key="item.tag"
              type="button"
              :data-dialog-tag="item.tag"
              class="app-chip px-3 py-1.5 text-[12.5px] inline-flex items-center gap-1.5 transition-colors"
              :class="{ 'is-active': selectedTags.includes(item.tag) }"
              @click="toggleSelectedTag(item.tag)"
            >
              <AppIcon v-if="selectedTags.includes(item.tag)" name="check" :size="12" :stroke-width="2.5" />
              <span>{{ item.tag }}</span>
              <span class="opacity-70 text-[11px]">({{ item.count }})</span>
            </button>
          </div>

          <div class="mt-5 flex items-center justify-between gap-2 pt-3 border-t border-[var(--app-border)]">
            <button
              type="button"
              :disabled="selectedTags.length === 0"
              class="app-button px-3 text-[12.5px] disabled:opacity-40"
              :class="isModern ? 'modern-ctrl-md justify-center' : 'py-1.5'"
              @click="clearSelectedTags"
            >
              清空已选
            </button>
            <button
              type="button"
              class="app-button app-button-primary px-4 text-[12.5px]"
              :class="isModern ? 'modern-ctrl-md justify-center' : 'py-1.5'"
              @click="closeAllTagsDialog"
            >
              完成
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
