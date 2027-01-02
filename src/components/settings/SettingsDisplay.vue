<script setup lang="ts">
import { useSettings, type HomeManualNavMode, type ReaderModernMenuLayout } from '../../composables/useSettings'
import AppIcon from '../common/AppIcon.vue'

const { setAspectRatio } = defineProps<{
  setAspectRatio: (ratio: number) => void
}>()

const settings = useSettings()
const {
  appUiMode,
  homeNavAutoSwitchEnabled,
  homeNavManualMode,
  homeNavPortraitMode,
  homeNavLandscapeMode,
  bookshelfPinTagFilter,
  bookshelfPinSeriesFilter,
  bookshelfPinStatusFilter,
  bookshelfShowsQuickTagStrip,
  readerModernMenuLayout,
  saveSetting,
} = settings

const readerMenuLayoutOptions: Array<{ value: ReaderModernMenuLayout; label: string; hint: string }> = [
  { value: 'capsule', label: '镜像双胶囊', hint: '上下同宽同高单行细胶囊，遮挡最少' },
  { value: 'dock', label: '对称双岛', hint: '上下等宽同心圆角，保留完整双行章节栏' },
  { value: 'edge', label: '贴边通栏', hint: '紧贴窗口上下边缘铺满，经典桌面阅读感' },
]

const setReaderMenuLayout = async (layout: ReaderModernMenuLayout) => {
  readerModernMenuLayout.value = layout
  await saveSetting('reader_modern_menu_layout', layout)
}

const saveFilterPref = async (key: string, value: boolean) => {
  await saveSetting(key, value ? 'true' : 'false')
}

const saveAutoSwitch = async () => {
  await saveSetting('home_nav_auto_switch_enabled', homeNavAutoSwitchEnabled.value ? 'true' : 'false')
}

const setManualMode = async (mode: HomeManualNavMode) => {
  homeNavManualMode.value = mode
  await saveSetting('home_nav_manual_mode', mode)
}

const setAutoRule = async (target: 'portrait' | 'landscape', mode: 'sidebar' | 'bottom') => {
  if (target === 'portrait') {
    homeNavPortraitMode.value = mode
    await saveSetting('home_nav_portrait_mode', mode)
  } else {
    homeNavLandscapeMode.value = mode
    await saveSetting('home_nav_landscape_mode', mode)
  }
}
</script>

<template>
  <div class="mb-8">
    <h3 class="app-section-label text-[14px] mb-3 px-1">窗口与显示</h3>
    <div class="app-card app-card-hover app-divide-y">
      <div class="p-4 app-row">
        <div class="flex items-start gap-4">
          <span class="w-5 flex justify-center shrink-0 opacity-80 mt-0.5">
            <AppIcon v-if="appUiMode === 'modern'" name="menu" :size="18" />
            <span v-else class="text-xl leading-none">☰</span>
          </span>
          <div class="flex-1 min-w-0">
            <div class="flex items-center justify-between gap-4">
              <div class="min-w-0">
                <div class="text-[14px] font-medium app-title">首页导航模式</div>
                <div class="text-[12px] app-muted mt-0.5">
                  {{ homeNavAutoSwitchEnabled ? '自动：窄窗口按窄屏规则，宽窗口按宽屏规则' : '手动：固定使用所选导航' }}
                </div>
              </div>
              <label class="flex items-center cursor-pointer relative shrink-0">
                <input type="checkbox" v-model="homeNavAutoSwitchEnabled" @change="saveAutoSwitch" class="peer sr-only" />
                <div class="app-switch"></div>
              </label>
            </div>

            <div class="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
              <div class="app-card app-card-strong p-3">
                <div class="text-[12px] font-medium app-title mb-2">自动规则</div>
                <div class="space-y-2">
                  <div class="flex flex-wrap items-center justify-between gap-3">
                    <span class="text-[12px] app-muted">窄窗口</span>
                    <div class="grid grid-cols-2 gap-1.5 min-w-[128px]">
                      <button
                        @click="setAutoRule('portrait', 'bottom')"
                        :class="{ 'app-button-primary': homeNavPortraitMode === 'bottom' }"
                        class="app-button px-3 py-1.5 text-[12px] inline-flex items-center justify-center"
                      >
                        底栏
                      </button>
                      <button
                        @click="setAutoRule('portrait', 'sidebar')"
                        :class="{ 'app-button-primary': homeNavPortraitMode === 'sidebar' }"
                        class="app-button px-3 py-1.5 text-[12px] inline-flex items-center justify-center"
                      >
                        侧栏
                      </button>
                    </div>
                  </div>
                  <div class="flex flex-wrap items-center justify-between gap-3">
                    <span class="text-[12px] app-muted">宽窗口</span>
                    <div class="grid grid-cols-2 gap-1.5 min-w-[128px]">
                      <button
                        @click="setAutoRule('landscape', 'sidebar')"
                        :class="{ 'app-button-primary': homeNavLandscapeMode === 'sidebar' }"
                        class="app-button px-3 py-1.5 text-[12px] inline-flex items-center justify-center"
                      >
                        侧栏
                      </button>
                      <button
                        @click="setAutoRule('landscape', 'bottom')"
                        :class="{ 'app-button-primary': homeNavLandscapeMode === 'bottom' }"
                        class="app-button px-3 py-1.5 text-[12px] inline-flex items-center justify-center"
                      >
                        底栏
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div class="app-card app-card-strong p-3">
                <div class="text-[12px] font-medium app-title mb-2">手动模式</div>
                <div class="grid grid-cols-2 gap-2">
                  <button
                    @click="setManualMode('sidebar')"
                    :class="{ 'app-button-primary': homeNavManualMode === 'sidebar' }"
                    class="app-button px-3 py-2 text-[12px] inline-flex items-center justify-center"
                  >
                    固定侧栏
                  </button>
                  <button
                    @click="setManualMode('bottom')"
                    :class="{ 'app-button-primary': homeNavManualMode === 'bottom' }"
                    class="app-button px-3 py-2 text-[12px] inline-flex items-center justify-center"
                  >
                    固定底栏
                  </button>
                </div>
                <div class="mt-2 text-[11px] app-muted">
                  关闭自动切换后立即使用。
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      <div v-if="appUiMode === 'modern'" class="p-4 app-row">
        <div class="flex items-start gap-4">
          <span class="w-5 flex justify-center shrink-0 opacity-80 mt-0.5">
            <AppIcon name="layout" :size="18" />
          </span>
          <div class="flex-1 min-w-0">
            <div class="text-[14px] font-medium app-title">阅读菜单样式</div>
            <div class="text-[12px] app-muted mt-0.5 mb-3">
              自定义现代版阅读界面上下工具栏的形态，切换即时生效
            </div>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-2">
              <button
                v-for="opt in readerMenuLayoutOptions"
                :key="opt.value"
                type="button"
                @click="setReaderMenuLayout(opt.value)"
                class="app-button p-3 text-left"
                :class="{ 'app-button-primary': readerModernMenuLayout === opt.value }"
              >
                <span class="block text-[13px] font-semibold">{{ opt.label }}</span>
                <span class="block text-[11.5px] opacity-75 mt-0.5">{{ opt.hint }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div class="p-4 app-row">
        <div class="flex items-start gap-4">
          <span class="w-5 flex justify-center shrink-0 opacity-80 mt-0.5">
            <AppIcon v-if="appUiMode === 'modern'" name="monitor" :size="18" />
            <span v-else class="text-xl leading-none">🪟</span>
          </span>
          <div class="flex-1 min-w-0">
            <div class="text-[14px] font-medium app-title">默认窗口比例</div>
            <div class="text-[12px] app-muted mt-0.5 mb-3">快速调整主阅读窗口的大小特征预设</div>
            <div class="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
              <button @click="setAspectRatio(16/9)" class="app-button px-4 py-1.5 text-[12.5px] font-mono inline-flex items-center justify-center">16 : 9</button>
              <button @click="setAspectRatio(9/16)" class="app-button px-4 py-1.5 text-[12.5px] font-mono inline-flex items-center justify-center">9 : 16</button>
              <button @click="setAspectRatio(4/3)" class="app-button px-4 py-1.5 text-[12.5px] font-mono inline-flex items-center justify-center">4 : 3</button>
              <button @click="setAspectRatio(3/4)" class="app-button px-4 py-1.5 text-[12.5px] font-mono inline-flex items-center justify-center">3 : 4</button>
            </div>
          </div>
        </div>
      </div>

    </div>

    <h3 class="app-section-label text-[14px] mt-8 mb-3 px-1">书架筛选栏</h3>
    <div class="app-card app-card-hover app-divide-y overflow-hidden">
      <div class="p-4 app-row flex items-center justify-between gap-4">
        <div class="min-w-0">
          <div class="text-[14px] font-medium app-title">常驻阅读状态筛选</div>
          <div class="text-[12px] app-muted mt-0.5">在书架顶部固定「全部 / 未读 / 阅读中 / 已读完」胶囊筛选</div>
        </div>
        <label class="flex items-center cursor-pointer relative shrink-0">
          <input type="checkbox" v-model="bookshelfPinStatusFilter" @change="saveFilterPref('bookshelf_pin_status_filter', bookshelfPinStatusFilter)" class="peer sr-only" />
          <div class="app-switch"></div>
        </label>
      </div>

      <div class="p-4 app-row flex items-center justify-between gap-4">
        <div class="min-w-0">
          <div class="text-[14px] font-medium app-title">常驻系列筛选</div>
          <div class="text-[12px] app-muted mt-0.5">在书架顶部固定按系列筛选下拉菜单（有系列书籍时展示）</div>
        </div>
        <label class="flex items-center cursor-pointer relative shrink-0">
          <input type="checkbox" v-model="bookshelfPinSeriesFilter" @change="saveFilterPref('bookshelf_pin_series_filter', bookshelfPinSeriesFilter)" class="peer sr-only" />
          <div class="app-switch"></div>
        </label>
      </div>

      <div class="p-4 app-row flex items-center justify-between gap-4">
        <div class="min-w-0">
          <div class="text-[14px] font-medium app-title">常驻标签筛选入口</div>
          <div class="text-[12px] app-muted mt-0.5">在书架顶部显示「全部标签」与「且 / 或」多标签匹配入口</div>
        </div>
        <label class="flex items-center cursor-pointer relative shrink-0">
          <input type="checkbox" v-model="bookshelfPinTagFilter" @change="saveFilterPref('bookshelf_pin_tag_filter', bookshelfPinTagFilter)" class="peer sr-only" />
          <div class="app-switch"></div>
        </label>
      </div>

      <div class="p-4 app-row flex items-center justify-between gap-4">
        <div class="min-w-0">
          <div class="text-[14px] font-medium app-title">显示快捷标签胶囊条</div>
          <div class="text-[12px] app-muted mt-0.5">直接展示常用标签胶囊，点击即可快速多选过滤</div>
        </div>
        <label class="flex items-center cursor-pointer relative shrink-0">
          <input type="checkbox" v-model="bookshelfShowsQuickTagStrip" @change="saveFilterPref('bookshelf_shows_quick_tag_strip', bookshelfShowsQuickTagStrip)" class="peer sr-only" />
          <div class="app-switch"></div>
        </label>
      </div>
    </div>
  </div>
</template>
