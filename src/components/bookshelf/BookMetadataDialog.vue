<script setup lang="ts">
import { ref, watch } from 'vue'
import type { UseBookshelfReturn } from '../../composables/useBookshelf'
import { normalizeSeriesIndex, normalizeTags, type ReadingStatus } from '../../utils/bookMetadata'
import { toggleTagInCommaString } from '../../utils/bookshelfManagement'
import AppIcon from '../common/AppIcon.vue'
import ExistingTagSuggestionRow from './ExistingTagSuggestionRow.vue'

const props = defineProps<{
  bookshelf: UseBookshelfReturn
}>()

const {
  editingBook,
  savingMetadata,
  tagCounts,
  seriesCounts,
  closeBookMetadataEditor,
  saveBookMetadata,
} = props.bookshelf

const titleInput = ref('')
const authorInput = ref('')
const seriesInput = ref('')
const seriesIndexInput = ref('')
const tagsInput = ref('')
const statusInput = ref<ReadingStatus>('unread')

watch(editingBook, (book) => {
  if (!book) return
  titleInput.value = book.title || ''
  authorInput.value = book.author || ''
  seriesInput.value = book.series || ''
  seriesIndexInput.value = book.seriesIndex !== undefined ? String(book.seriesIndex) : ''
  tagsInput.value = (book.tags || []).join(', ')
  statusInput.value = book.readingStatus || 'unread'
}, { immediate: true })

const handleToggleSuggestedTag = (tag: string) => {
  tagsInput.value = toggleTagInCommaString(tagsInput.value, tag)
}

const handleSubmit = async () => {
  if (!editingBook.value) return
  await saveBookMetadata(editingBook.value.id, {
    title: titleInput.value,
    author: authorInput.value.trim() || null,
    tags: normalizeTags(tagsInput.value),
    series: seriesInput.value.trim(),
    seriesIndex: normalizeSeriesIndex(seriesIndexInput.value),
    readingStatus: statusInput.value,
  })
}
</script>

<template>
  <Transition name="fade">
    <div
      v-if="editingBook"
      class="fixed inset-0 app-modal-backdrop z-[150] flex items-center justify-center p-6"
      @click.self="closeBookMetadataEditor"
      @wheel.stop
    >
      <div
        class="app-card app-card-strong w-full max-w-lg p-5 shadow-2xl max-h-[90vh] overflow-y-auto custom-scrollbar"
        role="dialog"
        aria-modal="true"
        aria-labelledby="book-metadata-title"
      >
        <div class="flex items-start justify-between gap-4 mb-4">
          <div>
            <h3 id="book-metadata-title" class="text-[16px] font-semibold app-title">编辑书籍信息</h3>
            <p class="text-[12px] app-muted mt-0.5">标签、系列与阅读状态会同步至 WebDAV v8 书库</p>
          </div>
          <button
            type="button"
            class="app-icon-button w-7 h-7 flex items-center justify-center"
            :disabled="savingMetadata"
            @click="closeBookMetadataEditor"
          >
            <AppIcon name="x" :size="15" />
          </button>
        </div>

        <div class="space-y-4">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-[12px] font-medium app-subtitle mb-1">书名</label>
              <input v-model="titleInput" type="text" class="app-input w-full px-3 py-1.5 text-[13px]" />
            </div>
            <div>
              <label class="block text-[12px] font-medium app-subtitle mb-1">作者</label>
              <input v-model="authorInput" type="text" placeholder="未知作者" class="app-input w-full px-3 py-1.5 text-[13px]" />
            </div>
          </div>

          <div>
            <label class="block text-[12px] font-medium app-subtitle mb-1.5">阅读状态</label>
            <div class="grid grid-cols-3 gap-2">
              <button
                v-for="item in [
                  { value: 'unread', label: '未读' },
                  { value: 'reading', label: '阅读中' },
                  { value: 'finished', label: '已读完' },
                ]"
                :key="item.value"
                type="button"
                :data-editor-status="item.value"
                class="app-button py-1.5 text-[12.5px]"
                :class="{ 'app-button-primary': statusInput === item.value }"
                @click="statusInput = item.value as ReadingStatus"
              >
                {{ item.label }}
              </button>
            </div>
          </div>

          <div class="space-y-2">
            <div class="grid grid-cols-[1fr_92px] gap-2.5">
              <div>
                <label class="block text-[12px] font-medium app-subtitle mb-1">所属系列</label>
                <div class="flex gap-1.5">
                  <input
                    v-model="seriesInput"
                    type="text"
                    placeholder="可选，如：地球往事"
                    class="app-input flex-1 px-3 py-1.5 text-[13px]"
                  />
                  <button
                    v-if="seriesInput.trim()"
                    type="button"
                    class="app-button px-2.5 py-1.5 text-[12px]"
                    @click="seriesInput = ''; seriesIndexInput = ''"
                  >
                    清除
                  </button>
                </div>
              </div>
              <div>
                <label class="block text-[12px] font-medium app-subtitle mb-1">序号</label>
                <input
                  v-model="seriesIndexInput"
                  type="number"
                  step="any"
                  placeholder="可选"
                  class="app-input w-full px-2.5 py-1.5 text-[13px]"
                />
              </div>
            </div>

            <div v-if="seriesCounts.length > 0" class="flex flex-wrap gap-1.5">
              <button
                v-for="item in seriesCounts.slice(0, 8)"
                :key="item.series"
                type="button"
                class="app-chip px-2 py-0.5 text-[11px]"
                :class="{ 'is-active': seriesInput.trim() === item.series }"
                @click="seriesInput = item.series"
              >
                {{ item.series }}
              </button>
            </div>
          </div>

          <div class="space-y-2.5">
            <div>
              <label class="block text-[12px] font-medium app-subtitle mb-1">标签（逗号分隔）</label>
              <input
                v-model="tagsInput"
                type="text"
                placeholder="例如：科幻, 长篇"
                class="app-input w-full px-3 py-1.5 text-[13px]"
              />
            </div>

            <ExistingTagSuggestionRow
              :tag-counts="tagCounts"
              :raw-tags-text="tagsInput"
              @toggle="handleToggleSuggestedTag"
            />
          </div>
        </div>

        <div class="mt-6 flex justify-end gap-2 pt-3 border-t border-[var(--app-border)]">
          <button
            type="button"
            class="app-button px-4 py-1.5 text-[13px]"
            :disabled="savingMetadata"
            @click="closeBookMetadataEditor"
          >
            取消
          </button>
          <button
            type="button"
            data-testid="save-book-metadata"
            class="app-button app-button-primary px-4 py-1.5 text-[13px]"
            :disabled="savingMetadata"
            @click="handleSubmit"
          >
            {{ savingMetadata ? '保存中…' : '保存更改' }}
          </button>
        </div>
      </div>
    </div>
  </Transition>
</template>
