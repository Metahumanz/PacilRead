<script setup lang="ts">
import { computed } from 'vue'
import { changelogItems } from '../../data/changelog'
import { useSettings } from '../../composables/useSettings'
import type { UpdaterStateKind } from '../../composables/useUpdaterStatus'
import AppIcon, { type AppIconName } from '../common/AppIcon.vue'

const props = defineProps<{
  appVersion: string
  dataSize: string
  chapterTextSize: string
  jsonDataSize: string
  totalDataSize: string
  updateStatus: string
  updateDetail: string
  updateStateKind: UpdaterStateKind
  updateAvailable: boolean
  updateReady: boolean
  isDownloading: boolean
  isInstalling: boolean
  updateManual: boolean
  downloadUpdate: () => void
  installNow: () => void
  checkForUpdate: () => void
  toggleSilentUpdate: () => void
}>()

const settings = useSettings()
const { appUiMode, silentUpdate } = settings

const statusIconName = computed<AppIconName | null>(() => {
  switch (props.updateStateKind) {
    case 'checking':
    case 'downloading':
    case 'installing':
      return 'loader'
    case 'available':
      return 'sparkles'
    case 'up-to-date':
    case 'downloaded':
      return 'check-circle'
    case 'error':
      return 'alert-circle'
    case 'info':
      return 'info'
    default:
      return null
  }
})

const statusSpinning = computed(() => (
  props.updateStateKind === 'checking' ||
  props.updateStateKind === 'downloading' ||
  props.updateStateKind === 'installing'
))

const statusColorClass = computed(() => {
  switch (props.updateStateKind) {
    case 'error':
      return 'app-danger-text'
    case 'info':
      return 'app-muted'
    case 'checking':
    case 'downloading':
    case 'installing':
      return 'app-accent-text'
    default:
      return 'app-positive-text'
  }
})
</script>

<template>
  <div class="mb-8">
    <h3 class="app-section-label text-[14px] mb-3 px-1">关于与更新</h3>
    <div class="app-card app-card-hover app-divide-y">
      
      <!-- 关于基础 -->
      <div class="flex flex-wrap items-center justify-between gap-3 p-4 app-row font-medium">
        <div class="flex items-start gap-4 min-w-0">
          <span class="w-5 flex justify-center shrink-0 mt-0.5 opacity-80">
            <AppIcon v-if="appUiMode === 'modern'" name="refresh" :size="18" />
            <span v-else class="text-xl leading-none">🔄</span>
          </span>
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <span class="text-[14px] font-medium app-title">PacilRead 更新维护</span>
              <span class="app-badge text-[11px] font-mono px-2 py-0.5">v{{ appVersion }}</span>
              <span v-if="dataSize" class="text-[11.5px] app-muted font-mono">{{ dataSize }}</span>
            </div>
            <div v-if="updateStatus" class="text-[12px] mt-1 flex flex-wrap items-center gap-1.5" :class="statusColorClass">
              <AppIcon v-if="appUiMode === 'modern' && statusIconName" :name="statusIconName" :size="13" :class="{ 'animate-spin': statusSpinning }" />
              <span>{{ updateStatus }}</span>
              <span v-if="updateDetail" class="app-muted break-all">{{ updateDetail }}</span>
            </div>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2 shrink-0">
          <button v-if="updateManual" @click="downloadUpdate" class="app-button app-button-primary px-3.5 py-1.5 text-[12.5px] inline-flex items-center justify-center gap-1.5 whitespace-nowrap">
            前往下载
          </button>
          <button v-else-if="updateAvailable" @click="downloadUpdate" class="app-button app-button-primary px-3.5 py-1.5 text-[12.5px] inline-flex items-center justify-center gap-1.5 whitespace-nowrap">
            <AppIcon v-if="appUiMode === 'modern'" :name="silentUpdate ? 'zap' : 'download'" :size="13" />
            <span>{{ silentUpdate ? '下载并自动更新' : '下载最新版' }}</span>
          </button>
          <button v-else-if="isInstalling" disabled class="app-button app-button-positive px-3.5 py-1.5 text-[12.5px] inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-not-allowed opacity-80">
            <AppIcon v-if="appUiMode === 'modern'" name="loader" :size="13" class="animate-spin" />
            <span>正在安装并重启...</span>
          </button>
          <button v-else-if="updateReady" @click="installNow" class="app-button app-button-positive px-3.5 py-1.5 text-[12.5px] inline-flex items-center justify-center gap-1.5 whitespace-nowrap">
            立即安装
          </button>
          <button v-else-if="isDownloading" disabled class="app-button px-3.5 py-1.5 text-[12.5px] inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-not-allowed opacity-60">
            <AppIcon v-if="appUiMode === 'modern'" name="loader" :size="13" class="animate-spin" />
            <span>下载中...</span>
          </button>
          <button v-else @click="checkForUpdate" class="app-button px-3.5 py-1.5 text-[12.5px] inline-flex items-center justify-center gap-1.5 whitespace-nowrap">
            检查更新
          </button>
          
          <a href="https://github.com/Metahumanz/PacilRead" target="_blank" class="app-button px-3.5 py-1.5 text-[12.5px] inline-flex items-center justify-center gap-1.5 whitespace-nowrap">
            <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"></path></svg>
            <span>GitHub</span>
          </a>
        </div>
      </div>

      <!-- 本地数据 -->
      <div class="flex items-center justify-between gap-4 p-4 app-row">
        <div class="flex items-start gap-4 min-w-0">
          <span class="w-5 flex justify-center shrink-0 mt-0.5 opacity-80">
            <AppIcon v-if="appUiMode === 'modern'" name="database" :size="18" />
            <span v-else class="text-xl leading-none">🧩</span>
          </span>
          <div class="min-w-0">
            <div class="text-[14px] font-medium app-title">本地 JSON 数据</div>
            <div class="text-[12px] app-muted mt-0.5">
              JSON {{ jsonDataSize || '—' }} · 正文 {{ chapterTextSize || '—' }} · 合计 {{ totalDataSize || '—' }} · JSON-only
            </div>
          </div>
        </div>
      </div>

      <!-- 行为控制 -->
      <div class="flex items-center justify-between gap-4 p-4 app-row">
        <div class="flex items-start gap-4 min-w-0">
          <span class="w-5 flex justify-center shrink-0 mt-0.5 opacity-80">
            <AppIcon v-if="appUiMode === 'modern'" name="zap" :size="18" />
            <span v-else class="text-xl leading-none">🤫</span>
          </span>
          <div class="min-w-0">
            <div class="text-[14px] font-medium app-title">允许静默更新</div>
            <div class="text-[12px] app-muted mt-0.5">开启后点击一次「下载并自动更新」即可自动完成下载、静默覆盖安装并重新启动新版，全程无需二次点击</div>
          </div>
        </div>
        <label class="flex items-center cursor-pointer relative shrink-0">
          <input type="checkbox" v-model="silentUpdate" @change="toggleSilentUpdate" class="peer sr-only" />
          <div class="app-switch"></div>
        </label>
      </div>

      <!-- 日志 -->
      <div class="p-4">
        <div class="flex items-center gap-4 mb-3">
          <span class="w-5 flex justify-center shrink-0 opacity-80">
            <AppIcon v-if="appUiMode === 'modern'" name="history" :size="18" />
            <span v-else class="text-xl leading-none">📜</span>
          </span>
          <div class="text-[14px] font-medium app-title">版本演进日志</div>
        </div>
        <div class="app-divide-y max-h-[400px] overflow-y-auto changelog-scroll pr-2">
          <div
            v-for="(entry, index) in changelogItems"
            :key="entry.version"
            :class="index === 0 ? 'pb-4 pt-2' : 'py-4'"
          >
            <div class="flex items-center gap-2 mb-2">
              <span v-if="index === 0" class="app-badge px-2 py-0.5 text-[11px] font-bold app-positive-text">最新</span>
              <span class="text-[14px] font-bold app-title">v{{ entry.version }}</span>
              <span v-if="entry.date" class="text-[11px] app-muted ml-auto">{{ entry.date }}</span>
            </div>
            <ul class="text-[12px] app-muted space-y-1.5 pl-4 list-disc">
              <li v-for="change in entry.changes" :key="change">{{ change }}</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.changelog-scroll::-webkit-scrollbar { width: 4px; }
.changelog-scroll::-webkit-scrollbar-thumb { background: var(--app-border-strong); border-radius: 2px; }
</style>
