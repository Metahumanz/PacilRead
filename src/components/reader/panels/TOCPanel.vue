<script setup lang="ts">
import { computed, ref, onMounted, nextTick, watch } from 'vue'
import type { ReaderChapter } from '../../../types/entities'

const props = defineProps<{
  chapters: Array<Pick<ReaderChapter, 'id' | 'title' | 'order_index'>>
  currentChapterIndex: number
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'jump', index: number): void
}>()

const tocListRef = ref<HTMLElement | null>(null)
const tocQuery = ref('')
const reverseOrder = ref(false)

const filteredChapters = computed(() => {
  const q = tocQuery.value.trim().toLowerCase()
  const indexed = props.chapters.map((chapter, index) => ({ chapter, index }))
  const matched = q
    ? indexed.filter(({ chapter, index }) => (
        chapter.title.toLowerCase().includes(q) || String(index + 1).includes(q)
      ))
    : indexed
  return reverseOrder.value ? matched.slice().reverse() : matched
})

const chapterCountLabel = computed(() => {
  const total = props.chapters.length
  if (!tocQuery.value.trim()) return `共 ${total} 章`
  return `匹配 ${filteredChapters.value.length} / ${total} 章`
})

const scrollToActive = () => {
  nextTick(() => {
    const el = tocListRef.value?.querySelector('.toc-active') as HTMLElement | null
    if (el) el.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior })
  })
}

const locateCurrent = () => {
  if (tocQuery.value.trim()) {
    tocQuery.value = ''
  }
  scrollToActive()
}

onMounted(scrollToActive)
watch(() => props.currentChapterIndex, scrollToActive)

const handleJump = (index: number) => {
  emit('jump', index)
}
</script>

<template>
  <div class="toc-p" @click.stop @wheel.stop>
    <div class="ph">
      <div class="toc-title-wrap">
        <span class="pt">目录</span>
        <span class="toc-count">{{ chapterCountLabel }}</span>
      </div>
      <button type="button" @click="$emit('close')" class="px" aria-label="关闭">✕</button>
    </div>

    <div class="toc-tools">
      <div class="toc-search-wrap">
        <input
          v-model="tocQuery"
          type="text"
          class="toc-search-input"
          placeholder="筛选章节标题或序号..."
        />
        <button
          v-if="tocQuery"
          type="button"
          class="toc-clear-btn"
          aria-label="清空筛选"
          @click="tocQuery = ''"
        >
          ✕
        </button>
      </div>
      <button type="button" class="toc-tool-btn" @click="locateCurrent">定位当前</button>
      <button
        type="button"
        class="toc-tool-btn"
        :class="{ active: reverseOrder }"
        @click="reverseOrder = !reverseOrder"
      >
        {{ reverseOrder ? '正序' : '倒序' }}
      </button>
    </div>

    <div v-if="filteredChapters.length === 0" class="toc-empty">未找到匹配的章节</div>
    <div v-else ref="tocListRef" class="toc-l">
      <button
        v-for="item in filteredChapters"
        :key="item.chapter.id"
        type="button"
        @click="handleJump(item.index)"
        class="toc-i"
        :class="{ 'toc-active': item.index === currentChapterIndex }"
      >
        <span class="ti">{{ item.index + 1 }}</span>
        <span class="tn">{{ item.chapter.title }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.toc-p { position:absolute; left:20px; top:60px; max-height: calc(100% - 180px); width:300px; background:rgba(15,23,42,0.95); backdrop-filter:blur(24px); border:1px solid rgba(255,255,255,0.1); border-radius:16px; padding:16px; z-index:60; box-shadow:0 20px 60px rgba(0,0,0,0.5); display:flex; flex-direction:column; touch-action: pan-y; }
.toc-title-wrap { display:flex; align-items:baseline; gap:8px; min-width:0; }
.toc-count { font-size:11.5px; color:rgba(255,255,255,0.45); font-variant-numeric:tabular-nums; white-space:nowrap; }
.toc-tools { display:flex; align-items:center; gap:6px; margin-bottom:10px; flex-wrap:wrap; flex-shrink:0; }
.toc-search-wrap { position:relative; flex:1 1 140px; min-width:0; display:flex; align-items:center; }
.toc-search-input { width:100%; min-width:0; height:32px; box-sizing:border-box; padding:0 26px 0 10px; border-radius:9px; border:1px solid rgba(255,255,255,0.14); background:rgba(255,255,255,0.06); color:inherit; font-size:12.5px; outline:none; transition:border-color .15s; }
.toc-search-input:focus { border-color:var(--app-accent, #3b82f6); }
.toc-search-input::placeholder { color:rgba(255,255,255,0.35); }
.toc-clear-btn { position:absolute; right:6px; width:18px; height:18px; border:0; border-radius:999px; background:transparent; color:rgba(255,255,255,0.5); font-size:10px; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; }
.toc-clear-btn:hover { background:rgba(255,255,255,0.12); color:inherit; }
.toc-tool-btn { height:32px; padding:0 10px; border-radius:9px; border:1px solid rgba(255,255,255,0.14); background:rgba(255,255,255,0.06); color:inherit; font-size:12px; font-weight:600; cursor:pointer; white-space:nowrap; transition:background .15s, border-color .15s, color .15s; }
.toc-tool-btn:hover { background:rgba(255,255,255,0.12); }
.toc-tool-btn.active { background:var(--app-accent, #3b82f6); border-color:var(--app-accent, #3b82f6); color:var(--app-text-on-primary, #fff); }
.toc-empty { padding:28px 8px; text-align:center; font-size:12.5px; color:rgba(255,255,255,0.45); }
.toc-l { flex:1; min-height:0; overflow-y:auto; display:flex; flex-direction:column; gap:2px; -webkit-overflow-scrolling: touch; }
.toc-l::-webkit-scrollbar { width:4px; }
.toc-l::-webkit-scrollbar-thumb { background:rgba(255,255,255,0.14); border-radius:2px; }
.toc-i { display:flex; align-items:center; gap:10px; width:100%; min-width:0; padding:8px 12px; border-radius:8px; border:none; background:transparent; color:rgba(255,255,255,0.6); font-size:13px; cursor:pointer; text-align:left; transition:all .15s; }
.toc-i:hover { background:rgba(255,255,255,0.06); color:white; }
.toc-active { background:rgba(59,130,246,0.15)!important; color:#60a5fa!important; font-weight:700; }
.ti { font-size:10px; opacity:0.4; min-width:30px; font-family:monospace; font-variant-numeric:tabular-nums; }
.tn { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ph { display:flex; justify-content:space-between; align-items:center; margin-bottom:20px; }
.pt { font-size:13px; font-weight:800; text-transform:uppercase; letter-spacing:0.15em; opacity:0.5; }
.px { background:none; border:none; color:rgba(255,255,255,0.4); cursor:pointer; font-size:16px; }
.px:hover { color:white; }
:global(:root[data-ui-mode="modern"]) .toc-count,
:global(:root[data-ui-mode="modern"]) .toc-empty { color:var(--app-text-muted); }
:global(:root[data-ui-mode="modern"]) .toc-search-input,
:global(:root[data-ui-mode="modern"]) .toc-tool-btn { background:var(--app-surface-secondary); border-color:var(--app-border); color:var(--app-text); }
:global(:root[data-ui-mode="modern"]) .toc-search-input::placeholder { color:var(--app-text-muted); }
:global(:root[data-ui-mode="modern"]) .toc-clear-btn { color:var(--app-text-muted); }
:global(:root[data-ui-mode="modern"]) .toc-tool-btn:hover { background:color-mix(in srgb, var(--app-accent) 10%, var(--app-surface-secondary)); }
:global(:root[data-ui-mode="modern"]) .toc-tool-btn.active { background:var(--app-accent); border-color:var(--app-accent); color:var(--app-text-on-primary); }
</style>
