<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import type { ReaderBook, ReaderChapter } from '../../types/entities'
import { useAppTheme } from '../../composables/useAppTheme'
import { useSettings } from '../../composables/useSettings'
import AppIcon from '../common/AppIcon.vue'
import AnchoredMenu, { type AnchoredMenuItem } from '../common/AnchoredMenu.vue'

interface ReaderPanelLaunchOrigin {
  x: number
  y: number
}

const { appUiMode } = useAppTheme()
const { readerModernMenuLayout } = useSettings()
const isModern = computed(() => appUiMode.value === 'modern')

const props = defineProps<{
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

const menuOvRef = ref<HTMLElement | null>(null)
const overflowButtonRef = ref<HTMLElement | null>(null)
const toolbarWidth = ref(1024)
const showOverflowMenu = ref(false)
let toolbarObserver: ResizeObserver | null = null

const isWideToolbar = computed(() => toolbarWidth.value >= 780)
const isSingleRowBottom = computed(() => (
  (readerModernMenuLayout.value === 'capsule' && toolbarWidth.value >= 720)
  || (readerModernMenuLayout.value === 'edge' && toolbarWidth.value >= 820)
))
const isCompactToolbar = computed(() => toolbarWidth.value < 560)
const isUltraCompactToolbar = computed(() => toolbarWidth.value < 420)

const sliderProgressPercent = computed(() => (
  props.sliderMax > 0
    ? Math.min(100, Math.max(0, (props.sliderValue / props.sliderMax) * 100))
    : 100
))

const bookProgressPercent = computed(() => (
  props.chapters.length > 0
    ? (((props.currentChapterIndex + 1) / props.chapters.length) * 100).toFixed(1)
    : '0.0'
))

const updateToolbarWidth = (width: number) => {
  if (width > 0) {
    toolbarWidth.value = width
    if (isWideToolbar.value && showOverflowMenu.value) {
      showOverflowMenu.value = false
    }
  }
}

onMounted(() => {
  const el = menuOvRef.value
  if (!el) return
  updateToolbarWidth(el.clientWidth || window.innerWidth)
  if (typeof ResizeObserver !== 'undefined') {
    toolbarObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        updateToolbarWidth(entry.contentRect.width)
      }
    })
    toolbarObserver.observe(el)
  }
})

onUnmounted(() => {
  toolbarObserver?.disconnect()
  toolbarObserver = null
})

const openPanel = (panel: string, event?: MouseEvent) => {
  const rect = (event?.currentTarget as HTMLElement | null)?.getBoundingClientRect()
  emit('open-panel', panel, rect
    ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
    : undefined)
}

const openPanelFromAnchor = (panel: string, anchorEl: HTMLElement | null) => {
  const rect = anchorEl?.getBoundingClientRect()
  emit('open-panel', panel, rect
    ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
    : undefined)
}

const hasOverflowActiveChild = computed(() => (
  isCompactToolbar.value
    ? (
        props.showBookmarks
        || props.showTts
        || props.ttsActive
        || props.showAutoPage
        || props.autoPageActive
        || props.showRules
        || props.isAlwaysOnTop
        || props.isImmersive
      )
    : (props.showRules || props.isAlwaysOnTop || props.isImmersive)
))

const narrowOverflowItems = computed<AnchoredMenuItem[]>(() => {
  const secondaryReadingItems: AnchoredMenuItem[] = isCompactToolbar.value
    ? [
        {
          key: 'bookmarks',
          label: '书签列表',
          icon: 'bookmarks',
          active: props.showBookmarks,
          onSelect: () => openPanelFromAnchor('bookmarks', overflowButtonRef.value),
        },
        {
          key: 'tts',
          label: '语音听书',
          icon: 'headphones',
          active: props.showTts || props.ttsActive,
          onSelect: () => openPanelFromAnchor('tts', overflowButtonRef.value),
        },
        {
          key: 'autopage',
          label: '自动翻页',
          icon: 'clock',
          active: props.showAutoPage || props.autoPageActive,
          onSelect: () => openPanelFromAnchor('autopage', overflowButtonRef.value),
        },
      ]
    : []

  return [
    ...secondaryReadingItems,
    {
      key: 'rules',
      label: '内容替换',
      icon: 'replace',
      active: props.showRules,
      dividerBefore: secondaryReadingItems.length > 0,
      onSelect: () => openPanelFromAnchor('rules', overflowButtonRef.value),
    },
    {
      key: 'always-on-top',
      label: '窗口置顶',
      icon: 'pin',
      active: props.isAlwaysOnTop,
      onSelect: () => emit('toggle-always-on-top'),
    },
    {
      key: 'fullscreen',
      label: props.isImmersive ? '退出全屏' : '进入全屏',
      icon: props.isImmersive ? 'minimize' : 'maximize',
      active: props.isImmersive,
      onSelect: () => emit('toggle-immersive'),
    },
  ]
})
</script>

<template>
  <div
    ref="menuOvRef"
    class="menu-ov"
    :class="[
      { 'is-modern': isModern, 'is-immersive': isImmersive },
      isModern ? `layout-${readerModernMenuLayout}` : '',
    ]"
  >
    <!-- MODERN TOP BAR (3 user-selectable layouts: capsule / dock / edge) -->
    <template v-if="isModern">
      <div class="m-top r-modern-top r-modern-surface" :class="{ 'is-compact': isCompactToolbar }" @click.stop>
        <div class="r-top-inner">
          <button
            type="button"
            class="r-ctrl-btn r-back-btn shrink-0"
            :class="{ 'is-icon-only': isUltraCompactToolbar }"
            title="返回书架"
            aria-label="返回书架"
            @click="$emit('back')"
          >
            <AppIcon name="arrow-left" :size="15" />
            <span v-if="!isUltraCompactToolbar">书架</span>
          </button>

          <button
            v-if="canOpenStats"
            type="button"
            class="m-title is-link flex-1 min-w-0"
            title="查看这本书的阅读统计"
            @click="$emit('open-book-stats')"
          >
            {{ book?.title }}
          </button>
          <div v-else class="m-title flex-1 min-w-0">{{ book?.title }}</div>

          <div class="r-tool-strip shrink-0" :class="{ 'is-compact': isCompactToolbar }">
            <!-- Compact primary group (< 560px) -->
            <template v-if="isCompactToolbar">
              <div class="r-icon-group" role="group" aria-label="常用工具">
                <button
                  type="button"
                  class="r-icon-btn"
                  :class="{ active: showSearch }"
                  title="搜索正文"
                  aria-label="搜索正文"
                  @click="openPanel('search', $event)"
                >
                  <AppIcon name="search" :size="16" />
                </button>
                <button
                  type="button"
                  class="r-icon-btn"
                  title="添加书签"
                  aria-label="添加书签"
                  @click="$emit('create-bookmark')"
                >
                  <AppIcon name="bookmark-plus" :size="16" />
                </button>
                <button
                  type="button"
                  class="r-icon-btn"
                  :class="{ active: showStyling }"
                  title="排版样式"
                  aria-label="排版样式"
                  @click="openPanel('styling', $event)"
                >
                  <AppIcon name="type" :size="16" />
                </button>
              </div>
            </template>

            <template v-else>
              <!-- Group 1: Search, Bookmark Add, Bookmark List -->
              <div class="r-icon-group" role="group" aria-label="检索与书签">
                <button
                  type="button"
                  class="r-icon-btn"
                  :class="{ active: showSearch }"
                  title="搜索正文"
                  aria-label="搜索正文"
                  @click="openPanel('search', $event)"
                >
                  <AppIcon name="search" :size="16" />
                </button>
                <button
                  type="button"
                  class="r-icon-btn"
                  title="添加书签"
                  aria-label="添加书签"
                  @click="$emit('create-bookmark')"
                >
                  <AppIcon name="bookmark-plus" :size="16" />
                </button>
                <button
                  type="button"
                  class="r-icon-btn"
                  :class="{ active: showBookmarks }"
                  title="书签列表"
                  aria-label="书签列表"
                  @click="openPanel('bookmarks', $event)"
                >
                  <AppIcon name="bookmarks" :size="16" />
                </button>
              </div>

              <span class="r-group-sep" aria-hidden="true"></span>

              <!-- Group 2: Styling, TTS, Auto-page -->
              <div class="r-icon-group" role="group" aria-label="阅读体验">
                <button
                  type="button"
                  class="r-icon-btn"
                  :class="{ active: showStyling }"
                  title="排版样式"
                  aria-label="排版样式"
                  @click="openPanel('styling', $event)"
                >
                  <AppIcon name="type" :size="16" />
                </button>
                <button
                  type="button"
                  class="r-icon-btn"
                  :class="{ active: showTts || ttsActive }"
                  title="语音听书"
                  aria-label="语音听书"
                  @click="openPanel('tts', $event)"
                >
                  <AppIcon name="headphones" :size="16" />
                </button>
                <button
                  type="button"
                  class="r-icon-btn"
                  :class="{ active: showAutoPage || autoPageActive }"
                  title="自动翻页"
                  aria-label="自动翻页"
                  @click="openPanel('autopage', $event)"
                >
                  <AppIcon name="clock" :size="16" />
                </button>
              </div>
            </template>

            <span class="r-group-sep" aria-hidden="true"></span>

            <!-- Group 3 (Wide): Rules, Always On Top, Fullscreen -->
            <div v-if="isWideToolbar" class="r-icon-group" role="group" aria-label="规则与窗口控制">
              <button
                type="button"
                class="r-icon-btn"
                :class="{ active: showRules }"
                title="内容替换"
                aria-label="内容替换"
                @click="openPanel('rules', $event)"
              >
                <AppIcon name="replace" :size="16" />
              </button>
              <button
                type="button"
                class="r-icon-btn"
                :class="{ active: isAlwaysOnTop }"
                title="窗口置顶"
                aria-label="窗口置顶"
                @click="$emit('toggle-always-on-top')"
              >
                <AppIcon name="pin" :size="16" />
              </button>
              <button
                type="button"
                class="r-icon-btn"
                :class="{ active: isImmersive }"
                :title="isImmersive ? '退出全屏' : '进入全屏'"
                :aria-label="isImmersive ? '退出全屏' : '进入全屏'"
                @click="$emit('toggle-immersive')"
              >
                <AppIcon :name="isImmersive ? 'minimize' : 'maximize'" :size="16" />
              </button>
            </div>

            <!-- Group 3 (Narrow < 780px): Overflow Menu Trigger -->
            <div v-else class="r-icon-group">
              <button
                ref="overflowButtonRef"
                type="button"
                data-testid="reader-toolbar-overflow"
                class="r-icon-btn"
                :class="{
                  active: showOverflowMenu,
                  'has-active-child': !showOverflowMenu && hasOverflowActiveChild,
                }"
                title="更多操作"
                aria-label="更多操作"
                @click="showOverflowMenu = !showOverflowMenu"
              >
                <AppIcon name="more-horizontal" :size="16" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <AnchoredMenu
        :open="showOverflowMenu"
        :anchor-el="overflowButtonRef"
        :items="narrowOverflowItems"
        align="end"
        :min-width="164"
        @close="showOverflowMenu = false"
      />

      <div class="m-bottom-stack" :class="{ 'is-compact': isCompactToolbar }" @click.stop>
        <!-- Floating mini chapter chip for single-row mirror capsule layout -->
        <button
          v-if="readerModernMenuLayout === 'capsule' && isSingleRowBottom"
          type="button"
          class="m-capsule-chapter-chip r-modern-surface"
          title="打开目录"
          @click="openPanel('toc', $event)"
        >
          <span class="truncate">{{ currentChapterTitle || book?.title }}</span>
        </button>

        <div class="m-bottom-dock r-modern-surface" :class="{ 'is-single-row': isSingleRowBottom }">
          <!-- Single-row bottom layout (wide capsule / wide edge) -->
          <div v-if="isSingleRowBottom" class="m-single-inner">
            <button
              type="button"
              class="r-ctrl-btn shrink-0"
              :class="{ active: showToc }"
              @click="openPanel('toc', $event)"
            >
              <AppIcon name="menu" :size="14" />
              <span>目录</span>
            </button>

            <span class="r-group-sep" aria-hidden="true"></span>

            <button
              type="button"
              class="r-icon-btn shrink-0"
              :class="{ 'is-disabled': currentChapterIndex === 0 }"
              title="上一章"
              aria-label="上一章"
              :disabled="currentChapterIndex === 0"
              @click="$emit('go-to-chapter', currentChapterIndex - 1)"
            >
              <AppIcon name="skip-back" :size="15" />
            </button>

            <div class="m-prog">
              <input
                type="range"
                min="0"
                :max="sliderMax"
                :value="sliderValue"
                :disabled="sliderMax <= 0"
                :style="{ '--slider-progress': `${sliderProgressPercent}%` }"
                class="m-slider"
                @input="(e: any) => $emit('slider-input', parseInt(e.target.value))"
              >
            </div>

            <button
              type="button"
              class="r-icon-btn shrink-0"
              :class="{ 'is-disabled': currentChapterIndex >= chapters.length - 1 }"
              title="下一章"
              aria-label="下一章"
              :disabled="currentChapterIndex >= chapters.length - 1"
              @click="$emit('go-to-chapter', currentChapterIndex + 1)"
            >
              <AppIcon name="skip-forward" :size="15" />
            </button>

            <span class="r-group-sep" aria-hidden="true"></span>

            <button
              type="button"
              class="m-inline-meta shrink-0"
              title="打开目录"
              @click="openPanel('toc', $event)"
            >
              <span
                v-if="readerModernMenuLayout === 'edge'"
                class="m-inline-chapter truncate"
              >
                {{ currentChapterTitle || book?.title }}
              </span>
              <span class="m-inline-progress whitespace-nowrap tabular-nums">
                {{ currentChapterIndex + 1 }}/{{ chapters.length }}
                <template v-if="chapters.length > 0"> · {{ bookProgressPercent }}%</template>
              </span>
            </button>

            <button
              type="button"
              class="r-ctrl-btn shrink-0"
              :class="{ active: showReaderOptions }"
              @click="openPanel('readerOptions', $event)"
            >
              <AppIcon name="settings" :size="14" />
              <span>设置</span>
            </button>
          </div>

          <!-- Two-row bottom layout (dock / narrow capsule / narrow edge) -->
          <div v-else class="m-two-row-inner">
            <!-- Tier 1: Contents, Chapter/Page Info, Reader Options -->
            <div class="m-bottom-row m-info-row" :class="{ 'is-compact': isCompactToolbar }">
              <div class="m-info-action flex items-center justify-start shrink-0">
                <button
                  type="button"
                  class="r-ctrl-btn"
                  :class="{ active: showToc }"
                  @click="openPanel('toc', $event)"
                >
                  <AppIcon name="menu" :size="14" />
                  <span>目录</span>
                </button>
              </div>

              <button
                type="button"
                class="m-chapter-meta m-chapter-trigger flex flex-1 flex-col items-center justify-center text-center min-w-0 gap-0.5"
                title="打开目录"
                @click="openPanel('toc', $event)"
              >
                <span class="block w-full truncate max-w-[min(380px,100%)] text-[13px] font-semibold text-[var(--app-text)]">
                  {{ currentChapterTitle || book?.title }}
                </span>
                <div class="flex max-w-full flex-nowrap items-center justify-center gap-1.5 text-[11.5px] font-medium tabular-nums text-[var(--app-text-muted)]">
                  <span class="whitespace-nowrap">第 {{ currentChapterIndex + 1 }}/{{ chapters.length }} 章</span>
                  <span>·</span>
                  <span class="whitespace-nowrap">第 {{ currentPage + 1 }}/{{ totalPages }} 页</span>
                  <template v-if="chapters.length > 0">
                    <span>·</span>
                    <span class="whitespace-nowrap">{{ bookProgressPercent }}%</span>
                  </template>
                </div>
              </button>

              <div class="m-info-action flex items-center justify-end shrink-0">
                <button
                  type="button"
                  class="r-ctrl-btn"
                  :class="{ active: showReaderOptions }"
                  @click="openPanel('readerOptions', $event)"
                >
                  <AppIcon name="settings" :size="14" />
                  <span>设置</span>
                </button>
              </div>
            </div>

            <!-- Tier 2: Chapter Navigation & Progress Slider -->
            <div class="m-bottom-row m-bot-row" :class="{ 'is-compact': isCompactToolbar }">
              <button
                type="button"
                class="r-ctrl-btn shrink-0"
                :class="{ 'is-icon-only': isUltraCompactToolbar }"
                title="上一章"
                aria-label="上一章"
                :disabled="currentChapterIndex === 0"
                @click="$emit('go-to-chapter', currentChapterIndex - 1)"
              >
                <AppIcon name="skip-back" :size="14" />
                <span v-if="!isUltraCompactToolbar">上一章</span>
              </button>
              <div class="m-prog">
                <input
                  type="range"
                  min="0"
                  :max="sliderMax"
                  :value="sliderValue"
                  :disabled="sliderMax <= 0"
                  :style="{ '--slider-progress': `${sliderProgressPercent}%` }"
                  class="m-slider"
                  @input="(e: any) => $emit('slider-input', parseInt(e.target.value))"
                >
              </div>
              <button
                type="button"
                class="r-ctrl-btn shrink-0"
                :class="{ 'is-icon-only': isUltraCompactToolbar }"
                title="下一章"
                aria-label="下一章"
                :disabled="currentChapterIndex >= chapters.length - 1"
                @click="$emit('go-to-chapter', currentChapterIndex + 1)"
              >
                <span v-if="!isUltraCompactToolbar">下一章</span>
                <AppIcon name="skip-forward" :size="14" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- CLASSIC READER TOP/BOTTOM BARS (Preserved 100% Untouched) -->
    <template v-else>
      <div class="m-top" @click.stop>
        <button @click="$emit('back')" class="m-back">← 书架</button>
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
            {{ isImmersive ? '⊡ 退出全屏' : '⛶ 全屏' }}
          </button>
          <button @click="openPanel('search', $event)" class="m-btn" :class="{ active: showSearch }">
            🔍 搜索
          </button>
          <button @click="openPanel('rules', $event)" class="m-btn" :class="{ active: showRules }">
            📝 替换
          </button>
          <button @click="openPanel('styling', $event)" class="m-btn" :class="{ active: showStyling }">
            Aa 排版
          </button>
          <button @click="$emit('create-bookmark')" class="m-btn">
            🔖 标记
          </button>
          <button @click="openPanel('bookmarks', $event)" class="m-btn" :class="{ active: showBookmarks }">
            书签
          </button>
          <button
            @click="openPanel('autopage', $event)"
            class="m-btn shadow-sm"
            :class="showAutoPage || autoPageActive ? 'bg-indigo-600/80 border-indigo-500 text-white' : ''"
          >
            ⏱ 翻页
          </button>
          <button
            @click="openPanel('tts', $event)"
            class="m-btn shadow-sm"
            :class="showTts || ttsActive ? 'bg-violet-600/80 border-violet-500 text-white' : ''"
          >
            🎧 听书
          </button>
        </div>
      </div>

      <div class="m-bottom-stack" @click.stop>
        <div class="m-info">
          <div class="flex items-center justify-start">
            <button @click="openPanel('toc', $event)" class="m-btn" :class="{ active: showToc }">
              ☰ 目录
            </button>
          </div>

          <div class="flex flex-1 min-w-0 flex-wrap items-center justify-around gap-x-2 gap-y-0.5 text-center">
            <span class="whitespace-nowrap">第 {{ currentChapterIndex + 1 }}/{{ chapters.length }} 章</span>
            <span class="truncate max-w-full">「{{ currentChapterTitle }}」</span>
            <span class="whitespace-nowrap">第 {{ currentPage + 1 }}/{{ totalPages }} 页</span>
          </div>

          <div class="flex items-center justify-end">
            <button @click="openPanel('readerOptions', $event)" class="m-btn" :class="{ active: showReaderOptions }">
              ⚙️ 设置
            </button>
          </div>
        </div>

        <div class="m-bot">
          <button @click="$emit('go-to-chapter', currentChapterIndex - 1)" :disabled="currentChapterIndex === 0" class="m-ch">
            ⏮ 上一章
          </button>
          <div class="m-prog">
            <input type="range" min="0" :max="sliderMax" :value="sliderValue" @input="(e: any) => $emit('slider-input', parseInt(e.target.value))" class="m-slider">
          </div>
          <button @click="$emit('go-to-chapter', currentChapterIndex + 1)" :disabled="currentChapterIndex >= chapters.length - 1" class="m-ch">
            下一章 ⏭
          </button>
        </div>
      </div>
    </template>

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

/* Modern adaptive floating bars (3 layouts: capsule / dock / edge) */
.menu-ov.is-modern {
  --r-dock-max-w: 820px;
  --r-dock-radius: 20px;
  --r-ctrl-radius: 12px;
  --r-icon-radius: 9px;
}

.menu-ov.is-modern.layout-capsule {
  --r-dock-max-w: 860px;
  --r-dock-radius: 999px;
  --r-ctrl-radius: 999px;
  --r-icon-radius: 999px;
}

.menu-ov.is-modern.layout-edge {
  --r-dock-max-w: 1080px;
  --r-dock-radius: 0px;
  --r-ctrl-radius: 10px;
  --r-icon-radius: 8px;
}

.menu-ov.is-modern .r-modern-surface {
  background: rgba(255, 255, 255, 0.58);
  border: 0.5px solid rgba(255, 255, 255, 0.72);
  border-radius: var(--r-dock-radius);
  box-shadow:
    0 0 0 0.5px rgba(15, 23, 42, 0.08),
    0 12px 32px rgba(15, 23, 42, 0.11),
    inset 0 1px 0 rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(28px) saturate(195%) brightness(1.04);
  -webkit-backdrop-filter: blur(28px) saturate(195%) brightness(1.04);
}

.menu-ov.is-modern .m-top.r-modern-top {
  width: calc(100% - 40px);
  max-width: var(--r-dock-max-w);
  margin: 16px auto 0;
  padding: 7px 10px 7px 8px;
  min-height: 48px;
  flex-wrap: nowrap;
  gap: 0;
  color: var(--app-text);
  box-sizing: border-box;
}

.menu-ov.is-modern.layout-capsule .m-top.r-modern-top {
  height: 48px;
  padding: 0 10px 0 8px;
}

.menu-ov.is-modern.layout-dock .m-top.r-modern-top {
  padding: 8px 14px;
  min-height: 50px;
}

.menu-ov.is-modern.layout-edge .m-top.r-modern-top {
  width: 100%;
  max-width: none;
  margin: 0;
  padding: 8px 20px;
  min-height: 50px;
  border-radius: 0;
  border-top: 0;
  border-left: 0;
  border-right: 0;
}

.menu-ov.is-modern .m-top.r-modern-top.is-compact {
  width: calc(100% - 24px);
  margin: 12px auto 0;
  padding: 6px 8px;
  min-height: 46px;
  height: auto;
}

.menu-ov.is-modern.layout-edge .m-top.r-modern-top.is-compact {
  width: 100%;
  margin: 0;
  padding: 6px 12px;
}

.menu-ov.is-modern .r-top-inner {
  width: 100%;
  max-width: var(--r-dock-max-w);
  margin: 0 auto;
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.menu-ov.is-modern .m-top.r-modern-top.is-compact .r-top-inner {
  gap: 8px;
}

.menu-ov.is-modern .m-title {
  max-width: none;
  color: var(--app-text);
  opacity: 0.92;
  font-size: 14px;
}

.menu-ov.is-modern .m-title.is-link:hover {
  color: var(--app-accent);
  opacity: 1;
}

/* Unified flat tool strip — eliminates nested pill-inside-pill borders */
.menu-ov.is-modern .r-tool-strip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.menu-ov.is-modern .r-tool-strip.is-compact {
  gap: 2px;
}

.menu-ov.is-modern .r-icon-group {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.menu-ov.is-modern .r-group-sep {
  width: 1px;
  height: 16px;
  margin: 0 4px;
  flex-shrink: 0;
  background: color-mix(in srgb, var(--app-text) 14%, transparent);
}

.menu-ov.is-modern .r-icon-btn {
  width: 32px;
  height: 32px;
  border-radius: var(--r-icon-radius);
  border: none;
  background: transparent;
  color: var(--app-text);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background var(--app-motion), color var(--app-motion), transform 120ms ease-out, opacity 120ms ease-out;
}

.menu-ov.is-modern .r-icon-btn:disabled,
.menu-ov.is-modern .r-icon-btn.is-disabled {
  opacity: 0.3;
  cursor: default;
}

.menu-ov.is-modern .r-icon-btn:hover:not(:disabled) {
  background: color-mix(in srgb, var(--app-text) 9%, transparent);
}

.menu-ov.is-modern .r-icon-btn:active:not(:disabled) {
  transform: scale(0.96);
  opacity: 0.82;
}

.menu-ov.is-modern .r-icon-btn.has-active-child {
  background: color-mix(in srgb, var(--app-accent) 16%, transparent);
  color: var(--app-accent);
}

.menu-ov.is-modern .r-icon-btn.active {
  background: var(--app-accent);
  color: var(--app-text-on-primary);
  box-shadow: 0 2px 8px color-mix(in srgb, var(--app-accent) 30%, transparent);
}

.menu-ov.is-modern .r-ctrl-btn {
  height: 34px;
  min-height: 34px;
  padding: 0 13px;
  border-radius: var(--r-ctrl-radius);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  background: color-mix(in srgb, var(--app-text) 6%, transparent);
  border: 0.75px solid rgba(255, 255, 255, 0.38);
  color: var(--app-text);
  transition: background var(--app-motion), border-color var(--app-motion), color var(--app-motion), transform 120ms ease-out, opacity 120ms ease-out;
  box-sizing: border-box;
}

.menu-ov.is-modern .r-ctrl-btn:hover:not(:disabled) {
  background: color-mix(in srgb, var(--app-accent) 12%, color-mix(in srgb, var(--app-text) 6%, transparent));
  border-color: color-mix(in srgb, var(--app-accent) 36%, var(--app-border));
}

.menu-ov.is-modern .r-ctrl-btn:active:not(:disabled) {
  transform: scale(0.97);
  opacity: 0.82;
}

.menu-ov.is-modern .r-ctrl-btn:disabled {
  opacity: 0.3;
  cursor: default;
}

.menu-ov.is-modern .r-ctrl-btn.active {
  background: var(--app-accent);
  border-color: var(--app-accent);
  color: var(--app-text-on-primary);
  box-shadow: 0 4px 14px color-mix(in srgb, var(--app-accent) 28%, transparent);
}

.menu-ov.is-modern .r-ctrl-btn.is-icon-only {
  width: 34px;
  height: 34px;
  padding: 0;
}

.menu-ov.is-modern .r-back-btn {
  height: 34px;
  min-height: 34px;
  padding: 0 13px;
  border-radius: var(--r-ctrl-radius);
}

.menu-ov.is-modern .r-back-btn.is-icon-only {
  width: 34px;
  height: 34px;
  min-height: 34px;
  padding: 0;
}

/* Floating chapter indicator chip above mirror capsule bar */
.menu-ov.is-modern .m-capsule-chapter-chip {
  align-self: center;
  height: 28px;
  max-width: min(460px, calc(100% - 40px));
  padding: 0 14px;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;
  color: var(--app-text);
  cursor: pointer;
  transition: transform 140ms ease, opacity 140ms ease;
}

.menu-ov.is-modern .m-capsule-chapter-chip:hover {
  transform: translateY(-1px);
}

.menu-ov.is-modern .m-chapter-trigger {
  background: transparent;
  border: 0;
  padding: 3px 10px;
  border-radius: 10px;
  cursor: pointer;
  color: inherit;
  transition: background var(--app-motion);
}

.menu-ov.is-modern .m-chapter-trigger:hover {
  background: color-mix(in srgb, var(--app-text) 6%, transparent);
}

.menu-ov.is-modern .m-bottom-stack {
  gap: 8px;
}

.menu-ov.is-modern .m-bottom-stack.is-compact {
  padding: 0 12px calc(12px + env(safe-area-inset-bottom));
}

.menu-ov.is-modern.layout-edge .m-bottom-stack {
  padding: 0;
}

.menu-ov.is-modern .m-bottom-dock {
  width: 100%;
  max-width: var(--r-dock-max-w);
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: var(--app-text-secondary);
}

/* Narrow capsule falls back gracefully from 999px pill to rounded two-row card */
.menu-ov.is-modern.layout-capsule .m-bottom-dock:not(.is-single-row) {
  border-radius: 20px;
}

.menu-ov.is-modern.layout-capsule .m-bottom-dock:not(.is-single-row) .r-ctrl-btn {
  border-radius: 12px;
}

.menu-ov.is-modern.layout-capsule .m-top.r-modern-top.is-compact {
  border-radius: 20px;
}

.menu-ov.is-modern.layout-capsule .m-top.r-modern-top.is-compact .r-ctrl-btn,
.menu-ov.is-modern.layout-capsule .m-top.r-modern-top.is-compact .r-icon-btn {
  border-radius: 12px;
}

.menu-ov.is-modern.layout-capsule .m-bottom-dock.is-single-row {
  height: 48px;
  border-radius: 999px;
}

.menu-ov.is-modern.layout-edge .m-bottom-dock {
  width: 100%;
  max-width: none;
  border-radius: 0;
  border-bottom: 0;
  border-left: 0;
  border-right: 0;
  padding-bottom: env(safe-area-inset-bottom);
}

.menu-ov.is-modern .m-single-inner {
  width: 100%;
  max-width: var(--r-dock-max-w);
  height: 48px;
  margin: 0 auto;
  padding: 0 8px;
  display: flex;
  align-items: center;
  gap: 6px;
  box-sizing: border-box;
}

.menu-ov.is-modern.layout-edge .m-single-inner {
  height: 52px;
  padding: 0 20px;
  gap: 10px;
}

.menu-ov.is-modern .m-inline-meta {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  max-width: 280px;
  height: 32px;
  padding: 0 10px;
  border: 0;
  border-radius: var(--r-icon-radius);
  background: transparent;
  color: var(--app-text-secondary);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background var(--app-motion), color var(--app-motion);
}

.menu-ov.is-modern .m-inline-meta:hover {
  background: color-mix(in srgb, var(--app-text) 7%, transparent);
  color: var(--app-text);
}

.menu-ov.is-modern .m-inline-chapter {
  max-width: 160px;
  color: var(--app-text);
}

.menu-ov.is-modern .m-two-row-inner {
  width: 100%;
  max-width: var(--r-dock-max-w);
  margin: 0 auto;
  display: flex;
  flex-direction: column;
}

.menu-ov.is-modern .m-bottom-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 9px 14px;
}

.menu-ov.is-modern .m-info-row {
  font-size: 12px;
  font-weight: 600;
  padding: 9px 14px 7px;
}

.menu-ov.is-modern .m-info-row.is-compact {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  padding: 9px 10px 8px;
}

.menu-ov.is-modern .m-info-row.is-compact .m-chapter-meta {
  grid-column: 1 / -1;
  order: -1;
}

.menu-ov.is-modern .m-info-row.is-compact .m-info-action .r-ctrl-btn {
  width: 100%;
}

.menu-ov.is-modern .m-bot-row {
  position: relative;
  padding: 8px 14px 10px;
}

.menu-ov.is-modern .m-bot-row::before {
  content: '';
  position: absolute;
  top: 0;
  left: 14px;
  right: 14px;
  height: 1px;
  background: color-mix(in srgb, var(--app-border) 34%, transparent);
}

.menu-ov.is-modern .m-bot-row.is-compact {
  padding: 8px 10px 9px;
  gap: 10px;
}

.menu-ov.is-modern .m-bot-row.is-compact::before {
  left: 10px;
  right: 10px;
}

.menu-ov.is-modern .m-prog {
  min-width: 0;
}

.menu-ov.is-modern .m-slider {
  height: 6px;
  background: linear-gradient(
    to right,
    var(--app-accent) 0%,
    var(--app-accent) var(--slider-progress, 0%),
    color-mix(in srgb, var(--app-text) 16%, transparent) var(--slider-progress, 0%),
    color-mix(in srgb, var(--app-text) 16%, transparent) 100%
  );
  border-radius: 999px;
}

.menu-ov.is-modern .m-slider:disabled {
  opacity: 0.45;
  cursor: default;
}

.menu-ov.is-modern .m-slider::-webkit-slider-thumb {
  width: 18px;
  height: 18px;
  background: var(--app-surface-raised);
  border: 2.5px solid var(--app-accent);
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.24);
  transition: transform 140ms ease, box-shadow 140ms ease;
}

.menu-ov.is-modern .m-slider:not(:disabled):hover::-webkit-slider-thumb {
  transform: scale(1.1);
  box-shadow: 0 3px 10px color-mix(in srgb, var(--app-accent) 42%, transparent);
}

.menu-ov.is-modern .m-slider:not(:disabled):active::-webkit-slider-thumb {
  transform: scale(1.16);
}

@media (max-width: 440px) {
  .m-bottom-stack {
    padding: 0 12px calc(12px + env(safe-area-inset-bottom));
  }

  .m-prog {
    min-width: 60px;
  }
}
</style>
