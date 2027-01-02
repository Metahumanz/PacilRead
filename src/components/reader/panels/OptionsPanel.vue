<script setup lang="ts">
import { ref, watch, onBeforeUnmount } from 'vue'
import { useSettings, type ReaderModernMenuLayout } from '../../../composables/useSettings'
import type { FlipMode, SimulationDoublePageTurnMode } from '../../../types/pagination'
import type { ReaderBook } from '../../../types/entities'
import { notifyError } from '../../../composables/useNotifications'
import { getErrorMessage } from '../../../utils/errorMessage'

const props = defineProps<{
  book: Pick<ReaderBook, 'id' | 'title' | 'author'> | null
  effectivePageMode: 'single' | 'double'
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'update-book', data: { title: string; author: string }): void
  (e: 'open-guide'): void
}>()

const settings = useSettings()
const {
  sliderMode, flipMode, simulationDoublePageTurnMode, saveSetting, saveAllStyling,
  readerAutoNightEnabled, readerAutoNightCustomPolicy,
  hudTopLeft, hudTopCenter, hudTopRight,
  hudBottomLeft, hudBottomCenter, hudBottomRight, hudFollowPage,
  hudTopMargin, hudBottomMargin,
  appUiMode, readerModernMenuLayout,
} = settings

const setReaderModernMenuLayout = (layout: ReaderModernMenuLayout) => {
  readerModernMenuLayout.value = layout
  saveSetting('reader_modern_menu_layout', layout)
}

// Book info editing
const editTitle = ref('')
const editAuthor = ref('')
let saveTimer: any = null
const bookInfoStatus = ref<'idle' | 'saving' | 'saved' | 'error'>('idle')
const bookInfoError = ref('')

// Init from props
watch(() => props.book, (b) => {
  if (b) {
    editTitle.value = b.title || ''
    editAuthor.value = b.author || ''
  }
}, { immediate: true })

const persistBookInfo = async () => {
  if (!props.book) return
  const title = editTitle.value.trim() || '未命名'
  const author = editAuthor.value.trim()
  bookInfoStatus.value = 'saving'
  bookInfoError.value = ''
  try {
    await window.electronAPI.library.updateBook(props.book.id, { title, author: author || null })
    emit('update-book', { title, author })
    bookInfoStatus.value = 'saved'
  } catch (e) {
    console.error('Save book info failed:', e)
    bookInfoStatus.value = 'error'
    bookInfoError.value = getErrorMessage(e, '保存书籍信息失败，请重试')
    notifyError(bookInfoError.value)
  }
}

const saveBookInfo = () => {
  if (!props.book) return
  if (saveTimer) clearTimeout(saveTimer)
  bookInfoStatus.value = 'saving'
  bookInfoError.value = ''
  saveTimer = setTimeout(() => { saveTimer = null; void persistBookInfo() }, 600)
}

const closePanel = () => {
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; void persistBookInfo() }
  emit('close')
}

onBeforeUnmount(() => {
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; void persistBookInfo() }
})

const hudOptions = [
  { value: 'none', label: '隐藏' },
  { value: 'bookTitle', label: '书名' },
  { value: 'chapterTitle', label: '章节名' },
  { value: 'titleOrChapter', label: '书名/章节名' },
  { value: 'currentTime', label: '现在时间' },
  { value: 'batteryLevel', label: '系统电量' },
  { value: 'chapterPage', label: '本章页数' },
  { value: 'bookProgress', label: '全书进度' },
  { value: 'pageAndProgress', label: '页数及进度' },
  { value: 'timeAndBattery', label: '时间及电量' },
]

const setFlipMode = (mode: FlipMode) => {
  flipMode.value = mode
  saveSetting('reader_flipMode', mode)
}

const setSimulationDoublePageTurnMode = (mode: SimulationDoublePageTurnMode) => {
  simulationDoublePageTurnMode.value = mode
  saveSetting('reader_simulationDoublePageTurnMode', mode)
}

const saveAutoNight = () => {
  saveSetting('reader_auto_night_enabled', readerAutoNightEnabled.value ? 'true' : 'false')
  saveSetting('reader_auto_night_custom_policy', readerAutoNightCustomPolicy.value)
}
</script>

<template>
  <div class="reader-options-p" @click.stop @wheel.stop>
    <div class="ph"><span class="pt">阅读选项</span><button type="button" @click="closePanel" class="px" aria-label="关闭">✕</button></div>

    <div class="panel-scroll-body">
    <div class="panel-section-title">书籍信息</div>
    <!-- Book info editing -->
    <div class="book-info-section">
      <div class="info-row">
        <label>书名</label>
        <input v-model="editTitle" @input="saveBookInfo" class="info-input" placeholder="输入书名" />
      </div>
      <div class="info-row">
        <label>作者</label>
        <input v-model="editAuthor" @input="saveBookInfo" class="info-input" placeholder="输入作者名" />
      </div>
      <p v-if="bookInfoError" class="book-info-status error" role="alert">{{ bookInfoError }}</p>
      <p v-else-if="bookInfoStatus === 'saving'" class="book-info-status">正在保存…</p>
      <p v-else-if="bookInfoStatus === 'saved'" class="book-info-status">已保存</p>
    </div>

    <div class="sp-divider"></div>
    <div class="panel-section-title">阅读与翻页</div>

    <div class="sr" v-if="appUiMode === 'modern'">
      <label>菜单样式</label>
      <div class="btn-group">
        <button type="button" @click="setReaderModernMenuLayout('capsule')" :class="{active: readerModernMenuLayout==='capsule'}">双胶囊</button>
        <button type="button" @click="setReaderModernMenuLayout('dock')" :class="{active: readerModernMenuLayout==='dock'}">双岛</button>
        <button type="button" @click="setReaderModernMenuLayout('edge')" :class="{active: readerModernMenuLayout==='edge'}">通栏</button>
      </div>
    </div>
    
    <div class="sr">
      <label>进度调节</label>
      <div class="btn-group">
        <button @click="sliderMode='book'" :class="{active: sliderMode==='book'}">全书章节</button>
        <button @click="sliderMode='chapter'" :class="{active: sliderMode==='chapter'}">本章页数</button>
      </div>
    </div>

    <div class="sr">
      <label>翻页效果</label>
      <div class="btn-group">
        <button @click="setFlipMode('cover')" :class="{active: flipMode==='cover'}">覆盖</button>
        <button @click="setFlipMode('slide')" :class="{active: flipMode==='slide'}">平移</button>
        <button @click="setFlipMode('simulation')" :class="{active: flipMode==='simulation'}">仿真</button>
        <button @click="setFlipMode('scroll')" :class="{active: flipMode==='scroll'}">滚动</button>
        <button @click="setFlipMode('none')" :class="{active: flipMode==='none'}">无动画</button>
      </div>
    </div>

    <div class="sr" v-if="flipMode === 'simulation' && effectivePageMode === 'double'">
      <label>双页仿真方式</label>
      <div class="btn-group">
        <button @click="setSimulationDoublePageTurnMode('outerPage')" :class="{active: simulationDoublePageTurnMode==='outerPage'}">外侧单页</button>
        <button @click="setSimulationDoublePageTurnMode('spread')" :class="{active: simulationDoublePageTurnMode==='spread'}">整张双页</button>
      </div>
    </div>

    <div class="sr">
      <label>自动夜间</label>
      <div class="btn-group">
        <button @click="readerAutoNightEnabled=false; saveAutoNight()" :class="{active: !readerAutoNightEnabled}">关闭</button>
        <button @click="readerAutoNightEnabled=true; saveAutoNight()" :class="{active: readerAutoNightEnabled}">跟随系统</button>
      </div>
    </div>

    <div class="sr" v-if="readerAutoNightEnabled">
      <label>夜间策略</label>
      <div class="btn-group">
        <button @click="readerAutoNightCustomPolicy='preserve'; saveAutoNight()" :class="{active: readerAutoNightCustomPolicy==='preserve'}">保留主题</button>
        <button @click="readerAutoNightCustomPolicy='override'; saveAutoNight()" :class="{active: readerAutoNightCustomPolicy==='override'}">夜色覆盖</button>
      </div>
    </div>

    <div class="sp-divider"></div>

    <!-- HUD Settings (always shown) -->
    <div class="hud-section-title">HUD 显示</div>
    <div class="sr">
      <label>HUD 动效</label>
      <div class="btn-group">
        <button @click="hudFollowPage=false; saveAllStyling()" :class="{active: !hudFollowPage}">固定悬浮</button>
        <button @click="hudFollowPage=true; saveAllStyling()" :class="{active: hudFollowPage}">跟随翻页</button>
      </div>
    </div>
    <div class="sr">
      <label>HUD 上边距</label>
      <input type="range" min="0" max="32" step="1" v-model.number="hudTopMargin" @input="saveAllStyling()" class="sl">
      <input type="number" min="0" max="32" v-model.number="hudTopMargin" @change="saveAllStyling()" class="sn"><span class="su">px</span>
    </div>
    <div class="sr">
      <label>HUD 下边距</label>
      <input type="range" min="0" max="32" step="1" v-model.number="hudBottomMargin" @input="saveAllStyling()" class="sl">
      <input type="number" min="0" max="32" v-model.number="hudBottomMargin" @change="saveAllStyling()" class="sn"><span class="su">px</span>
    </div>
    <div class="hud-grid">
      <div class="hud-item">
        <label>左上</label>
        <select v-model="hudTopLeft" @change="saveAllStyling()" class="ss">
          <option v-for="opt in hudOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
        </select>
      </div>
      <div class="hud-item">
        <label>中上</label>
        <select v-model="hudTopCenter" @change="saveAllStyling()" class="ss">
          <option v-for="opt in hudOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
        </select>
      </div>
      <div class="hud-item">
        <label>右上</label>
        <select v-model="hudTopRight" @change="saveAllStyling()" class="ss">
          <option v-for="opt in hudOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
        </select>
      </div>
      <div class="hud-item">
        <label>左下</label>
        <select v-model="hudBottomLeft" @change="saveAllStyling()" class="ss">
          <option v-for="opt in hudOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
        </select>
      </div>
      <div class="hud-item">
        <label>中下</label>
        <select v-model="hudBottomCenter" @change="saveAllStyling()" class="ss">
          <option v-for="opt in hudOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
        </select>
      </div>
      <div class="hud-item">
        <label>右下</label>
        <select v-model="hudBottomRight" @change="saveAllStyling()" class="ss">
          <option v-for="opt in hudOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
        </select>
      </div>
    </div>

    <div class="sp-divider"></div>
    <button type="button" class="guide-reopen-btn" @click="emit('open-guide')">
      查看阅读操作指南
    </button>
    </div>
  </div>
</template>

<style scoped>
.reader-options-p { position:absolute; right:20px; bottom:80px; width:300px; max-height: calc(100vh - 200px); overflow: hidden; background:rgba(15,23,42,0.95); backdrop-filter:blur(24px); border:1px solid rgba(255,255,255,0.15); border-radius:16px; padding:20px; z-index:60; box-shadow:0 20px 60px rgba(0,0,0,0.5); display:flex; flex-direction:column; }
.panel-scroll-body { flex:1; min-height:0; overflow-y:auto; padding-right:2px; -webkit-overflow-scrolling: touch; }
.panel-scroll-body::-webkit-scrollbar { width: 4px; }
.panel-scroll-body::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.15); border-radius: 4px; }
.panel-section-title { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.12em; color: rgba(255,255,255,0.45); margin: 0 0 10px; }
.ph { display:flex; justify-content:space-between; align-items:center; margin-bottom:20px; flex-shrink:0; }
.pt { font-size:13px; font-weight:800; text-transform:uppercase; letter-spacing:0.15em; opacity:0.5; }
.px { background:none; border:none; color:rgba(255,255,255,0.4); cursor:pointer; font-size:16px; }
.px:hover { color:white; }
.sr { display:flex; align-items:center; gap:10px; margin-bottom:16px; flex-wrap:wrap; }
.sr label { font-size:12px; font-weight:600; opacity:0.6; min-width:56px; flex-shrink:0; }
.btn-group { display:flex; gap:6px; flex:1; flex-wrap:wrap; }
.btn-group button { flex:1 1 64px; min-width:0; padding:6px; border-radius:8px; background:rgba(255,255,255,0.06); border:1px solid rgba(255,255,255,0.1); color:white; font-size:12px; cursor:pointer; transition:all .2s; }
.btn-group button:hover { background:rgba(255,255,255,0.1); }
.btn-group button.active { background:#3b82f6; border-color:#3b82f6; font-weight:700; }
.sl { flex:1; height:4px; -webkit-appearance:none; appearance:none; background:rgba(255,255,255,0.1); border-radius:2px; outline:none; min-width:80px; }
.sl::-webkit-slider-thumb { -webkit-appearance:none; width:14px; height:14px; background:white; border:2px solid #3b82f6; border-radius:50%; cursor:pointer; }
.sn { width:52px; background:rgba(255,255,255,0.06); border:1px solid rgba(255,255,255,0.1); border-radius:8px; padding:4px 6px; text-align:center; font-size:12px; font-family:monospace; color:white; outline:none; }
.sn:focus { border-color:#3b82f6; }
.su { font-size:10px; opacity:0.3; font-family:monospace; min-width:20px; }
.sp-divider { height:1px; background:rgba(255,255,255,0.06); margin:12px 0; }

.book-info-section { display: flex; flex-direction: column; gap: 10px; }
.info-row { display: flex; align-items: center; gap: 10px; }
.info-row label { font-size: 12px; font-weight: 600; opacity: 0.6; min-width: 32px; flex-shrink: 0; }
.info-input { flex: 1; min-width: 0; height: 32px; font-size: 13px; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; color: white; padding: 0 10px; outline: none; transition: border-color 0.2s; }
.info-input:focus { border-color: #3b82f6; }
.info-input::placeholder { color: rgba(255,255,255,0.25); }
.book-info-status { margin:0; text-align:right; font-size:10px; color:rgba(255,255,255,.4); }
.book-info-status.error { color:#fca5a5; }

.hud-section-title { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.12em; opacity: 0.4; margin-bottom: 10px; }
.hud-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.hud-item { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.hud-item label { font-size: 11px; opacity: 0.6; padding-left: 4px; }
.hud-item .ss { width: 100%; height: 32px; font-size: 12px; background:rgba(255,255,255,0.06); border:1px solid rgba(255,255,255,0.1); border-radius:8px; color:white; padding:0 8px; outline:none; }
.guide-reopen-btn { width: 100%; height: 36px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.14); background: rgba(255,255,255,0.06); color: white; font-size: 12.5px; font-weight: 600; cursor: pointer; transition: background 0.15s, border-color 0.15s, color 0.15s; }
.guide-reopen-btn:hover { background: rgba(59,130,246,0.18); border-color: rgba(96,165,250,0.45); }
:global(:root[data-ui-mode="modern"]) .guide-reopen-btn { background: var(--app-surface-secondary); border-color: var(--app-border); color: var(--app-text); }
:global(:root[data-ui-mode="modern"]) .guide-reopen-btn:hover { background: color-mix(in srgb, var(--app-accent) 12%, var(--app-surface-secondary)); border-color: color-mix(in srgb, var(--app-accent) 42%, var(--app-border)); color: var(--app-accent); }
</style>
