<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue'
import { perfLog, perfNow } from '../../../utils/perf'
import type { BookSearchResult, ReaderChapter } from '../../../types/entities'
import { notifyError } from '../../../composables/useNotifications'

interface SearchResult extends BookSearchResult { matchIndex: number }

const props = defineProps<{
  bookId: number
  chapters: ReaderChapter[]
  initialQuery?: string
  autoRunKey?: number
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'jump', result: BookSearchResult): void
}>()

const searchQuery = ref('')
const activeQuery = ref('')
const searchInputRef = ref<HTMLInputElement | null>(null)
const searchResults = ref<SearchResult[]>([])
const searching = ref(false)
const searchError = ref('')
let searchRunId = 0

interface SnippetPart {
  text: string
  hit: boolean
}

const splitSnippetParts = (snippet: string): SnippetPart[] => {
  const q = activeQuery.value.trim()
  if (!q || !snippet) return [{ text: snippet, hit: false }]
  const lowerSnippet = snippet.toLowerCase()
  const lowerQuery = q.toLowerCase()
  const parts: SnippetPart[] = []
  let cursor = 0
  while (cursor < snippet.length) {
    const matchIndex = lowerSnippet.indexOf(lowerQuery, cursor)
    if (matchIndex === -1) {
      parts.push({ text: snippet.slice(cursor), hit: false })
      break
    }
    if (matchIndex > cursor) {
      parts.push({ text: snippet.slice(cursor, matchIndex), hit: false })
    }
    parts.push({ text: snippet.slice(matchIndex, matchIndex + q.length), hit: true })
    cursor = matchIndex + q.length
  }
  return parts
}

const clearSearch = () => {
  searchRunId += 1
  searchQuery.value = ''
  activeQuery.value = ''
  searchResults.value = []
  searchError.value = ''
  searching.value = false
  void nextTick(() => searchInputRef.value?.focus())
}

const doSearch = async () => {
  const runId = ++searchRunId
  const q = searchQuery.value.trim()
  if (!q) {
    activeQuery.value = ''
    searchResults.value = []
    searchError.value = ''
    searching.value = false
    return
  }
  activeQuery.value = q
  const startedAt = perfNow()
  searching.value = true
  searchError.value = ''
  try {
    const results = await window.electronAPI.library.searchBook(props.bookId, q)
    if (runId !== searchRunId) return
    const counts = new Map<number, number>()
    searchResults.value = results.map(result => {
      const matchIndex = counts.get(result.chapterIndex) || 0
      counts.set(result.chapterIndex, matchIndex + 1)
      return { ...result, matchIndex }
    })
  } catch (e) {
    console.error(e)
    if (runId !== searchRunId) return
    searchResults.value = []
    searchError.value = '搜索失败，请检查后重试。'
    notifyError(searchError.value)
  } finally {
    if (runId === searchRunId) {
      searching.value = false
      perfLog('reader:search', startedAt, `chapters=${props.chapters.length} results=${searchResults.value.length}`)
    }
  }
}

const handleJump = (result: SearchResult) => {
  emit('jump', result)
}

const applyInitialQuery = async (autoRun: boolean) => {
  const query = props.initialQuery?.trim() || ''
  if (!query) return
  searchQuery.value = query
  await nextTick()
  if (autoRun) await doSearch()
}

onMounted(() => {
  if ((props.autoRunKey || 0) > 0) void applyInitialQuery(true)
  void nextTick(() => searchInputRef.value?.focus())
})

watch(() => props.autoRunKey, (value, oldValue) => {
  if (!value || value === oldValue) return
  void applyInitialQuery(true)
})
</script>

<template>
  <div class="search-p" @click.stop @wheel.stop>
    <div class="ph"><span class="pt">全文搜索</span><button @click="$emit('close')" class="px">✕</button></div>
    <div class="search-input-row">
      <div class="search-input-wrap">
        <input
          ref="searchInputRef"
          type="text"
          v-model="searchQuery"
          @keydown.enter="doSearch"
          placeholder="输入关键词..."
          class="search-input"
        />
        <button
          v-if="searchQuery"
          type="button"
          class="search-clear-btn"
          aria-label="清空搜索"
          @click="clearSearch"
        >
          ✕
        </button>
      </div>
      <button type="button" @click="doSearch" class="search-go" :disabled="searching">{{ searching ? '...' : '搜索' }}</button>
    </div>
    <div v-if="searchError && !searching" class="search-error" role="alert">
      <span>{{ searchError }}</span>
      <button type="button" @click="doSearch">重试</button>
    </div>
    <div v-else-if="searchResults.length > 0" class="search-count">找到 {{ searchResults.length }} 个结果</div>
    <div v-else-if="activeQuery && !searching" class="search-count empty">未找到匹配内容</div>
    <div class="search-list">
      <button v-for="sr in searchResults" :key="`${sr.chapterIndex}-${sr.matchIndex}`" type="button" @click="handleJump(sr)" class="search-item">
        <span class="sr-ch">{{ sr.chapterTitle }}</span>
        <span class="sr-snip">
          <template v-for="(part, partIndex) in splitSnippetParts(sr.snippet)" :key="partIndex">
            <mark v-if="part.hit" class="sr-hit">{{ part.text }}</mark>
            <template v-else>{{ part.text }}</template>
          </template>
        </span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.search-p { position:absolute; left:20px; top:60px; max-height: calc(100% - 180px); width:360px; background:rgba(15,23,42,0.95); backdrop-filter:blur(24px); border:1px solid rgba(255,255,255,0.1); border-radius:16px; padding:16px; z-index:60; box-shadow:0 20px 60px rgba(0,0,0,0.5); display:flex; flex-direction:column; touch-action: pan-y; }
.ph { display:flex; justify-content:space-between; align-items:center; margin-bottom:20px; }
.pt { font-size:13px; font-weight:800; text-transform:uppercase; letter-spacing:0.15em; opacity:0.5; }
.px { background:none; border:none; color:rgba(255,255,255,0.4); cursor:pointer; font-size:16px; }
.px:hover { color:white; }
.search-input-row { display:flex; gap:8px; margin-bottom:12px; flex-shrink:0; }
.search-input-wrap { position:relative; flex:1; min-width:0; display:flex; align-items:center; }
.search-input { width:100%; min-width:0; box-sizing:border-box; background:rgba(255,255,255,0.06); border:1px solid rgba(255,255,255,0.15); border-radius:10px; padding:8px 30px 8px 14px; font-size:13px; color:white; outline:none; transition:border-color .2s; }
.search-clear-btn { position:absolute; right:8px; width:18px; height:18px; border:0; border-radius:999px; background:transparent; color:rgba(255,255,255,0.5); font-size:10px; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; }
.search-clear-btn:hover { background:rgba(255,255,255,0.14); color:white; }
.search-input:focus { border-color:#3b82f6; }
.search-input::placeholder { color:rgba(255,255,255,0.3); }
.search-go { padding:8px 16px; border-radius:10px; font-size:12px; font-weight:700; background:#3b82f6; border:none; color:white; cursor:pointer; transition:all .2s; white-space:nowrap; }
.search-go:hover { background:#2563eb; }
.search-go:disabled { opacity:0.5; }
.search-count { font-size:11px; color:rgba(255,255,255,0.4); margin-bottom:8px; font-weight:600; flex-shrink:0; }
.search-count.empty { color:rgba(255,255,255,0.25); }
.search-error { display:flex; align-items:center; justify-content:space-between; gap:10px; margin-bottom:10px; color:#fca5a5; font-size:11px; flex-shrink:0; }
.search-error button { flex-shrink:0; border:1px solid rgba(248,113,113,.35); border-radius:7px; padding:3px 9px; color:#fecaca; background:rgba(239,68,68,.12); cursor:pointer; }
.search-list { flex:1; min-height:0; overflow-y:auto; display:flex; flex-direction:column; gap:4px; }
.search-list::-webkit-scrollbar { width:4px; }
.search-list::-webkit-scrollbar-thumb { background:rgba(255,255,255,0.1); border-radius:2px; }
.search-item { display:flex; flex-direction:column; gap:4px; min-width:0; padding:10px 12px; border-radius:10px; border:none; background:transparent; color:rgba(255,255,255,0.7); font-size:12px; cursor:pointer; text-align:left; transition:all .15s; }
.search-item:hover { background:rgba(59,130,246,0.12); color:white; }
.sr-ch { font-weight:700; font-size:12px; color:#60a5fa; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.sr-snip { font-size:11.5px; opacity:0.78; line-height:1.5; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
.sr-hit { background:color-mix(in srgb, var(--app-accent, #3b82f6) 28%, transparent); color:inherit; border-radius:3px; padding:0 2px; font-weight:700; }
</style>
