<script setup lang="ts">
import { computed } from 'vue'
import { normalizeTags } from '../../utils/bookMetadata'
import type { BookshelfTagCount } from '../../utils/bookshelfManagement'
import AppIcon from '../common/AppIcon.vue'

const props = defineProps<{
  tagCounts: BookshelfTagCount[]
  rawTagsText: string
  label?: string
}>()

const emit = defineEmits<{
  (e: 'toggle', tag: string): void
}>()

const activeTagSet = computed(() => new Set(normalizeTags(props.rawTagsText)))
</script>

<template>
  <div v-if="tagCounts.length > 0" class="space-y-1.5">
    <div class="text-[11.5px] app-muted">{{ label || '已有标签建议（点击快捷点选）' }}</div>
    <div class="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pr-1 custom-scrollbar">
      <button
        v-for="item in tagCounts"
        :key="item.tag"
        type="button"
        class="app-chip px-2.5 py-1 text-[11.5px] inline-flex items-center gap-1 transition-colors"
        :class="{ 'is-active': activeTagSet.has(item.tag) }"
        @click="emit('toggle', item.tag)"
      >
        <AppIcon v-if="activeTagSet.has(item.tag)" name="check" :size="11" :stroke-width="2.5" />
        <span>{{ item.tag }}</span>
        <span class="opacity-65 text-[10.5px]">({{ item.count }})</span>
      </button>
    </div>
  </div>
</template>
