<script setup lang="ts">
import { computed } from 'vue'
import type { ReaderBook, ReaderChapter } from '../../types/entities'
import { useAppTheme } from '../../composables/useAppTheme'
import AppIcon from '../common/AppIcon.vue'

interface ReaderPanelLaunchOrigin {
  x: number
  y: number
}

const { appUiMode } = useAppTheme()
const isModern = computed(() => appUiMode.value === 'modern')

defineProps<{
  book: Pick<ReaderBook, 'id' | 'title' | 'author'> | null
  canOpenStats: boolean
  isAlwaysOnTop: boolean
  isImmersive: boolean
  showSearch: boolean
  showRules: boolean
  showStyling: boolean
  showAutoPage: boolean
  autoPageActive: boolean
  showTts: boolean
  ttsActive: boolean
  showToc: boolean
  showBookmarks: boolean
  showReaderOptions: boolean
  currentChapterIndex: number
  chapters: Array<Pick<ReaderChapter, 'id' | 'title'>>
  currentPage: number
  totalPages: number
  sliderMax: number
  sliderValue: number
  currentChapterTitle: string
}>()

const emit = defineEmits<{
  (e: 'back'): void
  (e: 'open-book-stats'): void
  (e: 'create-bookmark'): void
  (e: 'toggle-always-on-top'): void
  (e: 'toggle-immersive'): void
  (e: 'open-panel', panel: string, origin?: ReaderPanelLaunchOrigin): void
  (e: 'go-to-chapter', index: number): void
  (e: 'slider-input', val: number): void
}>()

const openPanel = (panel: string, event: MouseEvent) => {
  const rect = (event.currentTarget as HTMLElement | null)?.getBoundingClientRect()
  emit('open-panel', panel, rect
    ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
    : undefined)
}
</script>

<template>
  <div class="menu-ov" :class="{ 'is-modern': isModern, 'is-immersive': isImmersive }">
    <div class="m-top" @click.stop>
      <button @click="$emit('back')" class="m-back">
        <AppIcon v-if="isModern" name="arrow-left" :size="15" />
        <span>{{ isModern ? '书架' : '← 书架' }}</span>
      </button>
      <button
        v-if="canOpenStats"
        @click="$emit('open-book-stats')"
        class="m-title is-link"
        title="查看这本书的阅读统计"
      >
        {{ book?.title }}
      </button>
      <div v-else class="m-title">{{ book?.title }}</div>
      <div class="m-acts">
        <button @click="$emit('toggle-always-on-top')" class="m-capsule-btn" :class="{ 'is-active': isAlwaysOnTop }">
          <div class="mc-track"><div class="mc-thumb"></div></div>
          <span>置顶</span>
        </button>
        <button @click="$emit('toggle-immersive')" class="m-btn">
          <AppIcon v-if="isModern" :name="isImmersive ? 'minimize' : 'maximize'" :size="14" />
          <span>{{ isModern ? (isImmersive ? '退出全屏' : '全屏') : (isImmersive ? '⊡ 退出全屏' : '⛶ 全屏') }}</span>
        </button>
        <button @click="openPanel('search', $event)" class="m-btn" :class="{ active: showSearch }">
          <AppIcon v-if="isModern" name="search" :size="14" />
          <span>{{ isModern ? '搜索' : '🔍 搜索' }}</span>
        </button>
        <button @click="openPanel('rules', $event)" class="m-btn" :class="{ active: showRules }">
          <AppIcon v-if="isModern" name="replace" :size="14" />
          <span>{{ isModern ? '替换' : '📝 替换' }}</span>
        </button>
        <button @click="openPanel('styling', $event)" class="m-btn" :class="{ active: showStyling }">
          <AppIcon v-if="isModern" name="type" :size="14" />
          <span>{{ isModern ? '排版' : 'Aa 排版' }}</span>
        </button>
        <button @click="$emit('create-bookmark')" class="m-btn">
          <AppIcon v-if="isModern" name="bookmark-plus" :size="14" />
          <span>{{ isModern ? '标记' : '🔖 标记' }}</span>
        </button>
        <button @click="openPanel('bookmarks', $event)" class="m-btn" :class="{ active: showBookmarks }">
          <AppIcon v-if="isModern" name="bookmarks" :size="14" />
          <span>书签</span>
        </button>
        <button
          @click="openPanel('autopage', $event)"
          class="m-btn shadow-sm"
          :class="isModern
            ? { active: showAutoPage || autoPageActive }
            : (showAutoPage || autoPageActive ? 'bg-indigo-600/80 border-indigo-500 text-white' : '')"
        >
          <AppIcon v-if="isModern" name="clock" :size="14" />
          <span>{{ isModern ? '翻页' : '⏱ 翻页' }}</span>
        </button>
        <button
          @click="openPanel('tts', $event)"
          class="m-btn shadow-sm"
          :class="isModern
            ? { active: showTts || ttsActive }
            : (showTts || ttsActive ? 'bg-violet-600/80 border-violet-500 text-white' : '')"
        >
          <AppIcon v-if="isModern" name="headphones" :size="14" />
          <span>{{ isModern ? '听书' : '🎧 听书' }}</span>
        </button>
      </div>
    </div>

    <div class="m-bottom-stack" @click.stop>
      <div class="m-info">
        <div class="flex items-center justify-start">
          <button @click="openPanel('toc', $event)" class="m-btn" :class="{ active: showToc }">
            <AppIcon v-if="isModern" name="menu" :size="14" />
            <span>{{ isModern ? '目录' : '☰ 目录' }}</span>
          </button>
        </div>

        <div class="flex flex-1 items-center justify-around text-center">
          <span>第 {{ currentChapterIndex + 1 }}/{{ chapters.length }} 章</span>
          <span class="truncate max-w-[180px]">「{{ currentChapterTitle }}」</span>
          <span>第 {{ currentPage + 1 }}/{{ totalPages }} 页</span>
        </div>

        <div class="flex items-center justify-end">
          <button @click="openPanel('readerOptions', $event)" class="m-btn" :class="{ active: showReaderOptions }">
            <AppIcon v-if="isModern" name="settings" :size="14" />
            <span>{{ isModern ? '设置' : '⚙️ 设置' }}</span>
          </button>
        </div>
      </div>

      <div class="m-bot">
        <button @click="$emit('go-to-chapter', currentChapterIndex - 1)" :disabled="currentChapterIndex === 0" class="m-ch">
          <AppIcon v-if="isModern" name="skip-back" :size="14" />
          <span>{{ isModern ? '上一章' : '⏮ 上一章' }}</span>
        </button>
        <div class="m-prog">
          <input type="range" min="0" :max="sliderMax" :value="sliderValue" @input="(e: any) => $emit('slider-input', parseInt(e.target.value))" class="m-slider">
        </div>
        <button @click="$emit('go-to-chapter', currentChapterIndex + 1)" :disabled="currentChapterIndex >= chapters.length - 1" class="m-ch">
          <span>{{ isModern ? '下一章' : '下一章 ⏭' }}</span>
          <AppIcon v-if="isModern" name="skip-forward" :size="14" />
        </button>
      </div>
    </div>
    
    <!-- Panels are injected via slots in ReaderView for easier transition management -->
    <slot></slot>
  </div>
</template>

<style scoped>
.menu-ov { position:absolute; inset:0; z-index:50; display:flex; flex-direction:column; }
.m-top { display:flex; align-items:center; gap:10px; padding:16px 24px; height:auto; min-height:64px; background:rgba(15,23,42,0.92); backdrop-filter:blur(20px); border-bottom:1px solid rgba(255,255,255,0.06); flex-wrap:wrap; }
.m-back { background:none; border:1px solid rgba(255,255,255,0.15); color:white; font-size:14px; font-weight:600; cursor:pointer; padding:8px 16px; border-radius:10px; transition:all .2s; white-space:nowrap; }
.m-back:hover { background:rgba(255,255,255,0.1); }
.m-title { font-weight:700; font-size:15px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:25%; opacity:0.8; min-width:0; }
.m-title.is-link { background:none; border:none; color:inherit; cursor:pointer; text-align:left; padding:0; }
.m-title.is-link:hover { color:#60a5fa; opacity:1; }
.m-acts { flex:1; display:flex; justify-content:flex-end; align-items:center; gap:8px; flex-wrap:wrap; min-width:0; }
.m-capsule-btn { display:flex; align-items:center; gap:5px; padding:5px 10px; border-radius:30px; background:rgba(255,255,255,0.08); border:1px solid rgba(255,255,255,0.1); color:rgba(255,255,255,0.7); cursor:pointer; font-size:12px; font-weight:700; transition:all .2s; }
.m-capsule-btn:hover { background:rgba(255,255,255,0.15); color:white; }
.m-capsule-btn.is-active { background:rgba(59,130,246,0.15); border-color:#3b82f6; color:#60a5fa; }
.m-capsule-btn .mc-track { position:relative; width:28px; height:16px; border-radius:10px; background:rgba(0,0,0,0.4); border:1px solid rgba(255,255,255,0.2); transition:all .2s; }
.m-capsule-btn.is-active .mc-track { background:#3b82f6; border-color:#3b82f6; }
.m-capsule-btn .mc-thumb { position:absolute; left:2px; top:2px; width:10px; height:10px; border-radius:50%; background:white; transition:all .2s; }
.m-capsule-btn.is-active .mc-thumb { transform:translateX(12px); }
.m-btn { padding:8px 14px; border-radius:10px; font-size:13px; font-weight:700; background:rgba(255,255,255,0.08); border:1px solid rgba(255,255,255,0.1); color:white; cursor:pointer; transition:all .2s; white-space:nowrap; }
.m-btn:hover { background:rgba(59,130,246,0.2); }
.m-btn.active { background:#3b82f6; border-color:#3b82f6; box-shadow:0 4px 12px rgba(59,130,246,0.3); }
.m-bottom-stack { margin-top:auto; display:flex; flex-direction:column; gap:10px; padding:0 20px calc(16px + env(safe-area-inset-bottom)); }
.m-bot { display:flex; align-items:center; gap:16px; padding:14px 18px; background:rgba(15,23,42,0.92); backdrop-filter:blur(20px); border:1px solid rgba(255,255,255,0.08); border-radius:16px; flex-wrap:wrap; box-shadow:0 18px 45px rgba(0,0,0,0.28); }
.m-ch { padding:10px 18px; border-radius:10px; font-size:13px; font-weight:700; background:rgba(255,255,255,0.08); border:1px solid rgba(255,255,255,0.1); color:white; cursor:pointer; white-space:nowrap; transition:all .2s; }
.m-ch:hover:not(:disabled) { background:rgba(59,130,246,0.2); }
.m-ch:disabled { opacity:0.25; cursor:default; }
.m-prog { flex:1; display:flex; flex-direction:column; align-items:center; gap:8px; min-width:100px; }
.m-slider { width:100%; height:8px; -webkit-appearance:none; appearance:none; background:rgba(255,255,255,0.1); border-radius:4px; outline:none; cursor:pointer; }
.m-slider::-webkit-slider-thumb { -webkit-appearance:none; width:20px; height:20px; background:white; border:3px solid #3b82f6; border-radius:50%; cursor:pointer; box-shadow:0 2px 8px rgba(0,0,0,0.3); }
.m-info { display:flex; align-items:center; padding:10px 18px; font-size:12px; color:rgba(255,255,255,0.55); font-weight:600; background:rgba(15,23,42,0.92); backdrop-filter:blur(20px); gap:12px; flex-wrap:wrap; border:1px solid rgba(255,255,255,0.08); border-radius:16px; box-shadow:0 18px 45px rgba(0,0,0,0.24); }

/* Modern adaptive floating bars */
.menu-ov.is-modern .m-top {
  margin: 12px 16px 0;
  padding: 10px 16px;
  min-height: 54px;
  border-radius: 16px;
  background: color-mix(in srgb, var(--app-surface-raised) 92%, transparent);
  border: 1px solid color-mix(in srgb, var(--app-border) 88%, transparent);
  color: var(--app-text);
  box-shadow: var(--app-shadow-hover);
}
.menu-ov.is-modern .m-back,
.menu-ov.is-modern .m-btn,
.menu-ov.is-modern .m-ch,
.menu-ov.is-modern .m-capsule-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  background: color-mix(in srgb, var(--app-surface-secondary) 85%, transparent);
  border: 1px solid var(--app-border);
  color: var(--app-text);
  border-radius: 10px;
}
.menu-ov.is-modern .m-capsule-btn {
  border-radius: 999px;
}
.menu-ov.is-modern .m-back:hover,
.menu-ov.is-modern .m-btn:hover,
.menu-ov.is-modern .m-ch:hover:not(:disabled),
.menu-ov.is-modern .m-capsule-btn:hover {
  background: color-mix(in srgb, var(--app-accent) 12%, var(--app-surface-secondary));
  border-color: color-mix(in srgb, var(--app-accent) 36%, var(--app-border));
}
.menu-ov.is-modern .m-btn.active {
  background: var(--app-accent);
  border-color: var(--app-accent);
  color: var(--app-text-on-primary);
  box-shadow: 0 4px 14px color-mix(in srgb, var(--app-accent) 28%, transparent);
}
.menu-ov.is-modern .m-capsule-btn.is-active {
  background: color-mix(in srgb, var(--app-accent) 14%, var(--app-surface-secondary));
  border-color: var(--app-accent);
  color: var(--app-accent);
}
.menu-ov.is-modern .m-capsule-btn .mc-track {
  background: color-mix(in srgb, var(--app-text) 16%, transparent);
  border-color: var(--app-border);
}
.menu-ov.is-modern .m-capsule-btn.is-active .mc-track {
  background: var(--app-accent);
  border-color: var(--app-accent);
}
.menu-ov.is-modern .m-title {
  color: var(--app-text);
  opacity: 0.9;
}
.menu-ov.is-modern .m-title.is-link:hover {
  color: var(--app-accent);
  opacity: 1;
}
.menu-ov.is-modern .m-info,
.menu-ov.is-modern .m-bot {
  background: color-mix(in srgb, var(--app-surface-raised) 92%, transparent);
  border: 1px solid color-mix(in srgb, var(--app-border) 88%, transparent);
  color: var(--app-text-secondary);
  box-shadow: var(--app-shadow-hover);
}
.menu-ov.is-modern .m-slider {
  background: color-mix(in srgb, var(--app-text) 14%, transparent);
}
.menu-ov.is-modern .m-slider::-webkit-slider-thumb {
  background: var(--app-surface-raised);
  border: 3px solid var(--app-accent);
}
</style>
