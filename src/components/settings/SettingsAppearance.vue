<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useAppTheme } from '../../composables/useAppTheme'
import { useThemeBridge } from '../../composables/useThemeBridge'
import { notifyError, notifySuccess } from '../../composables/useNotifications'
import AppIcon from '../common/AppIcon.vue'
import {
  APP_COLOR_SCHEME_VARIANTS,
  formatColorHex,
  parseColorHex,
  type AppThemePresetRecord,
} from '../../utils/appThemeConfig'
import { BUILT_IN_SWATCHES } from '../../utils/dynamicPalette'
import type {
  AppDarkStyleVariant,
  AppLightStyleVariant,
  AppThemeMode,
  AppUiMode,
} from '../../composables/useSettings'
import type { AppFloatingGlassMode, WinBackgroundMaterial } from '../../utils/platformGlass'

const {
  appThemeMode,
  appLightStyleVariant,
  appDarkStyleVariant,
  glassOpacityPercent,
  appUiMode,
  appPlatform,
  winBackgroundMaterial,
  appFloatingGlassMode,
  nativeLiquidGlassActive,
  appThemeConfig,
  isDynamicThemeEnabled,
  appThemePresets,
  activePaletteColors,
  resolvedAppearanceLabel,
  setAppThemeMode,
  setAppLightStyleVariant,
  setAppDarkStyleVariant,
  setGlassOpacityPercent,
  setWinBackgroundMaterial,
  setAppFloatingGlassMode,
  setAppUiMode,
  setDynamicThemeEnabled,
  setSeedColor,
  setSchemeVariant,
  setPureBlack,
  addCustomSwatch,
  removeCustomSwatch,
  saveThemePreset,
  applyThemePreset,
  deleteThemePreset,
  importThemePresetJson,
  exportThemePresetJson,
} = useAppTheme()

const {
  canUndoReaderSync,
  canUndoAppSync,
  applyAppThemeToReader,
  undoReaderThemeSync,
  applyReaderThemeToApp,
  undoAppThemeSync,
} = useThemeBridge()

const classicIcon = ref<boolean | null>(null)
const savingIcon = ref(false)
window.electronAPI?.win?.usesClassicIcon?.()
  .then(value => { classicIcon.value = value })
  .catch(() => notifyError('无法读取图标设置'))

async function changeIcon(value: boolean) {
  if (savingIcon.value || classicIcon.value === value) return
  savingIcon.value = true
  try {
    await window.electronAPI.win.setClassicIcon(value)
    classicIcon.value = value
  } catch {
    notifyError('无法更换运行图标')
  } finally {
    savingIcon.value = false
  }
}

const hexInput = ref(formatColorHex(appThemeConfig.value.primarySeedColor))
const presetNameInput = ref('')
const showImportBox = ref(false)
const importJsonText = ref('')
const importError = ref('')

watch(
  () => appThemeConfig.value.primarySeedColor,
  (rgb) => {
    hexInput.value = formatColorHex(rgb)
  },
)

const modernPlatformHint = computed(() => {
  if (appPlatform.value === 'mac') {
    return nativeLiquidGlassActive.value
      ? 'macOS 原生液态玻璃侧栏与矢量图标'
      : 'macOS 原生 Vibrancy 毛玻璃侧栏与矢量图标'
  }
  return 'Windows 11 Fluent 2 分层画布与 Mica 材质'
})

const uiModes = computed<Array<{ value: AppUiMode; label: string; hint: string }>>(() => [
  { value: 'modern', label: '现代版', hint: modernPlatformHint.value },
  { value: 'classic', label: '经典版', hint: '保留熟悉的旧版布局与图标风格' },
])

const themeModes: Array<{ value: AppThemeMode; label: string; hint: string }> = [
  { value: 'system', label: '跟随系统', hint: '随系统浅深色自动切换' },
  { value: 'light', label: '浅色', hint: '固定使用浅色风格' },
  { value: 'dark', label: '深色', hint: '固定使用深色风格' },
]

const lightStyles: Array<{ value: AppLightStyleVariant; label: string; hint: string }> = [
  { value: 'yaobai', label: '曜白', hint: '方正、克制、明亮' },
  { value: 'yunbai', label: '云白', hint: '柔和、通透、轻盈' },
]

const darkStyles: Array<{ value: AppDarkStyleVariant; label: string; hint: string }> = [
  { value: 'yemu', label: '夜幕', hint: '暖暗、低饱和、文本感' },
  { value: 'jiye', label: '极夜', hint: '冷暗、精密、层级感' },
]

const floatingGlassOptions: Array<{ value: AppFloatingGlassMode; label: string; hint: string }> = [
  { value: 'acrylic', label: 'Fluent Acrylic', hint: '高穿透亚克力模糊与边缘高光' },
  { value: 'liquid', label: '液态玻璃', hint: '边缘折射高光与轻弹性浮层质感' },
  { value: 'off', label: '关闭', hint: '纯实体层级表面，高对比低开销' },
]

const winMaterialOptions: Array<{ value: WinBackgroundMaterial; label: string; hint: string }> = [
  { value: 'mica', label: 'Mica', hint: 'Win11 默认桌面壁纸融合' },
  { value: 'tabbed', label: 'Mica Alt', hint: '更深邃的标签页式云母底壳' },
  { value: 'acrylic', label: 'Acrylic', hint: '实时透视背景亚克力模糊' },
  { value: 'none', label: '关闭', hint: '使用纯色实底不透出桌面' },
]

const previewStyles = computed(() => {
  const p = activePaletteColors.value
  return {
    bg: formatColorHex(p.background),
    surface: formatColorHex(p.surface),
    surfaceSecondary: formatColorHex(p.surfaceSecondary),
    text: formatColorHex(p.text),
    secondaryText: formatColorHex(p.secondaryText),
    accent: formatColorHex(p.accent),
    border: formatColorHex(p.border),
  }
})

const currentSeedHex = computed(() => formatColorHex(appThemeConfig.value.primarySeedColor))

const handleColorPickerInput = (event: Event) => {
  const raw = (event.target as HTMLInputElement).value
  const rgb = parseColorHex(raw)
  if (rgb !== null) void setSeedColor(rgb)
}

const applyHexInput = () => {
  const rgb = parseColorHex(hexInput.value)
  if (rgb === null) {
    notifyError('请输入有效的 6 位 Hex 颜色（例如 #1B61C9）')
    return
  }
  void setSeedColor(rgb)
}

const handleAddCustomSwatch = () => {
  const rgb = parseColorHex(hexInput.value) ?? appThemeConfig.value.primarySeedColor
  void addCustomSwatch(rgb)
  notifySuccess(`已添加到自定义色块：${formatColorHex(rgb)}`)
}

const handleSavePreset = async () => {
  const name = presetNameInput.value.trim() || `方案 ${appThemePresets.value.length + 1}`
  await saveThemePreset(name)
  presetNameInput.value = ''
  notifySuccess(`已保存主题方案「${name}」`)
}

const handleCopyPresetJson = async (preset: AppThemePresetRecord) => {
  const json = exportThemePresetJson(preset)
  try {
    await navigator.clipboard.writeText(json)
    notifySuccess(`已复制「${preset.name}」的方案 JSON（兼容手机端导入）`)
  } catch {
    importJsonText.value = json
    showImportBox.value = true
    notifySuccess('已将方案 JSON 填入下方文本框，可手动复制')
  }
}

const handleImportPreset = async () => {
  importError.value = ''
  try {
    const imported = await importThemePresetJson(importJsonText.value, true)
    importJsonText.value = ''
    showImportBox.value = false
    notifySuccess(`已导入并应用「${imported.name}」`)
  } catch (error) {
    importError.value = error instanceof Error ? error.message : '导入失败'
  }
}

const handleApplyAppToReader = async () => {
  await applyAppThemeToReader()
  notifySuccess('已将当前界面配色同步到阅读纸张')
}

const handleUndoReaderSync = async () => {
  if (await undoReaderThemeSync()) {
    notifySuccess('已恢复同步前的阅读纸张样式')
  }
}

const handleApplyReaderToApp = async () => {
  await applyReaderThemeToApp()
  notifySuccess('已从阅读纸张提取并应用动态界面配色')
}

const handleUndoAppSync = async () => {
  if (await undoAppThemeSync()) {
    notifySuccess('已恢复提取前的界面外观')
  }
}
</script>

<template>
  <div class="mb-8 space-y-6">
    <!-- 界面风格 + 主题模式 -->
    <div>
      <h3 class="app-section-label text-[14px] mb-3 px-1">应用外观</h3>
      <div class="app-card app-card-hover app-divide-y overflow-hidden">
        <!-- UI Mode Switch (Modern / Classic) -->
        <div class="p-4 app-row">
          <div class="flex items-start gap-4 mb-4">
            <span class="w-5 flex justify-center shrink-0 mt-0.5 opacity-80">
              <AppIcon v-if="appUiMode === 'modern'" name="layout" :size="18" />
              <span v-else class="text-xl leading-none">❖</span>
            </span>
            <div class="min-w-0">
              <div class="text-[14px] font-medium app-title">界面风格</div>
              <div class="text-[12px] app-muted mt-0.5">
                在现代原生质感与熟悉经典界面间即时切换，数据与进度完全互通
              </div>
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
            <button
              v-for="mode in uiModes"
              :key="mode.value"
              type="button"
              :data-ui-mode-option="mode.value"
              @click="setAppUiMode(mode.value)"
              class="app-button p-3 text-left"
              :class="{ 'app-button-primary': appUiMode === mode.value }"
            >
              <span class="block text-[13px] font-semibold">{{ mode.label }}</span>
              <span class="block text-[11px] opacity-75 mt-1">{{ mode.hint }}</span>
            </button>
          </div>
        </div>

        <div v-if="classicIcon !== null" class="p-4 app-row">
          <div class="flex items-start gap-4 mb-3">
            <span class="w-5 flex justify-center shrink-0 mt-0.5 opacity-80">
              <AppIcon v-if="appUiMode === 'modern'" name="app-window" :size="18" />
              <span v-else class="text-xl leading-none">▣</span>
            </span>
            <div class="min-w-0">
              <div class="text-[14px] font-medium app-title">应用图标</div>
              <div class="text-[12px] app-muted mt-0.5">
                仅更改{{ appPlatform === 'mac' ? '运行时的 Dock' : '运行中的窗口' }}图标，安装包和固定快捷方式保持默认。
              </div>
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              v-for="choice in [false, true]"
              :key="String(choice)"
              type="button"
              class="app-button p-3 flex items-center justify-center gap-2.5 text-[13px] font-medium"
              :class="{ 'app-button-primary': classicIcon === choice }"
              :aria-pressed="classicIcon === choice"
              :disabled="savingIcon"
              @click="changeIcon(choice)"
            >
              <img :src="choice ? './icon-classic.png' : './icon.png'" width="28" height="28" class="rounded-lg shrink-0" alt="" />
              <span class="truncate">{{ choice ? '经典' : '蓝色书签（默认）' }}</span>
            </button>
          </div>
        </div>

        <!-- Theme Mode -->
        <div class="p-4 app-row">
          <div class="flex items-start gap-4 mb-4">
            <span class="w-5 flex justify-center shrink-0 mt-0.5 opacity-80">
              <AppIcon v-if="appUiMode === 'modern'" name="palette" :size="18" />
              <span v-else class="text-xl leading-none">◐</span>
            </span>
            <div class="min-w-0">
              <div class="text-[14px] font-medium app-title">应用主题模式</div>
              <div class="text-[12px] app-muted mt-0.5">当前外观：{{ resolvedAppearanceLabel }}</div>
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-3 gap-2">
            <button
              v-for="mode in themeModes"
              :key="mode.value"
              type="button"
              :data-theme-mode-option="mode.value"
              @click="setAppThemeMode(mode.value)"
              class="app-button p-3 text-left"
              :class="{ 'app-button-primary': appThemeMode === mode.value }"
            >
              <span class="block text-[13px] font-semibold">{{ mode.label }}</span>
              <span class="block text-[11px] opacity-70 mt-1">{{ mode.hint }}</span>
            </button>
          </div>
        </div>

        <!-- Dynamic Theme Master Toggle & OLED Pure Black -->
        <div class="p-4 app-row flex items-center justify-between gap-4">
          <div class="flex items-start gap-4 min-w-0">
            <span class="w-5 flex justify-center shrink-0 mt-0.5 opacity-80">
              <AppIcon v-if="appUiMode === 'modern'" name="sparkles" :size="18" />
              <span v-else class="text-xl leading-none">✦</span>
            </span>
            <div class="min-w-0">
              <div class="text-[14px] font-medium app-title">动态应用配色</div>
              <div class="text-[12px] app-muted mt-0.5">
                基于种子色与 7 种算法生成高对比度自适应色板（与经典 4 套预设互斥）
              </div>
            </div>
          </div>
          <label class="flex items-center cursor-pointer relative shrink-0">
            <input
              type="checkbox"
              data-testid="toggle-dynamic-theme"
              :checked="isDynamicThemeEnabled"
              class="peer sr-only"
              @change="setDynamicThemeEnabled(($event.target as HTMLInputElement).checked)"
            />
            <div class="app-switch"></div>
          </label>
        </div>

        <div class="p-4 app-row flex items-center justify-between gap-4">
          <div class="flex items-start gap-4 min-w-0">
            <span class="w-5 flex justify-center shrink-0 mt-0.5 opacity-80">
              <AppIcon v-if="appUiMode === 'modern'" name="moon" :size="18" />
              <span v-else class="text-xl leading-none">●</span>
            </span>
            <div class="min-w-0">
              <div class="text-[14px] font-medium app-title">深色 OLED 纯黑</div>
              <div class="text-[12px] app-muted mt-0.5">深色模式下使用纯黑背景与深邃层级表面</div>
            </div>
          </div>
          <label class="flex items-center cursor-pointer relative shrink-0">
            <input
              type="checkbox"
              data-testid="toggle-oled-pure-black"
              :checked="appThemeConfig.pureBlack"
              class="peer sr-only"
              @change="setPureBlack(($event.target as HTMLInputElement).checked)"
            />
            <div class="app-switch"></div>
          </label>
        </div>

        <!-- Classic Locked Style vs Dynamic Palette Engine (animated swap) -->
        <Transition name="modern-section-swap" mode="out-in">
          <div v-if="!isDynamicThemeEnabled" key="classic-styles" class="app-divide-y">
          <div class="p-4 app-row">
            <div class="text-[14px] font-medium app-title mb-3">浅色风格</div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
              <button
                v-for="style in lightStyles"
                :key="style.value"
                type="button"
                @click="setAppLightStyleVariant(style.value)"
                class="app-button p-3 text-left"
                :class="{ 'app-button-primary': appLightStyleVariant === style.value }"
              >
                <span class="block text-[13px] font-semibold">{{ style.label }}</span>
                <span class="block text-[11px] opacity-70 mt-1">{{ style.hint }}</span>
              </button>
            </div>
          </div>

          <div class="p-4 app-row">
            <div class="text-[14px] font-medium app-title mb-3">深色风格</div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
              <button
                v-for="style in darkStyles"
                :key="style.value"
                type="button"
                @click="setAppDarkStyleVariant(style.value)"
                class="app-button p-3 text-left"
                :class="{ 'app-button-primary': appDarkStyleVariant === style.value }"
              >
                <span class="block text-[13px] font-semibold">{{ style.label }}</span>
                <span class="block text-[11px] opacity-70 mt-1">{{ style.hint }}</span>
              </button>
            </div>
          </div>
          </div>

          <!-- Dynamic Palette Engine Controls -->
          <div v-else key="dynamic-engine" class="app-divide-y">
          <!-- Live Palette Preview -->
          <div class="p-4 app-row">
            <div class="text-[13px] font-medium app-title mb-3">色板实时预览</div>
            <div
              class="rounded-xl p-4 border transition-colors"
              :style="{
                background: previewStyles.bg,
                borderColor: previewStyles.border,
              }"
            >
              <div class="flex flex-wrap items-center justify-between gap-3">
                <div
                  class="rounded-lg px-3.5 py-2.5 flex-1 min-w-0"
                  :style="{
                    background: previewStyles.surface,
                    color: previewStyles.text,
                  }"
                >
                  <div class="text-[13px] font-semibold">书架卡片与正文层次</div>
                  <div class="text-[11.5px] mt-0.5" :style="{ color: previewStyles.secondaryText }">
                    种子色 {{ currentSeedHex }} · 自动保障 WCAG 阅读对比度
                  </div>
                </div>
                <span
                  class="px-3.5 py-2 rounded-lg text-[12px] font-semibold shrink-0"
                  :style="{
                    background: previewStyles.accent,
                    color: 'var(--app-text-on-primary)',
                  }"
                >
                  主强调按钮
                </span>
              </div>
            </div>
          </div>

          <!-- Seed Color & Swatches -->
          <div class="p-4 app-row space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div class="text-[14px] font-medium app-title">主题种子色</div>
                <div class="text-[12px] app-muted mt-0.5">选择内置色块、自定义色块或自由拾色</div>
              </div>
              <div class="flex items-center gap-2">
                <input
                  type="color"
                  :value="currentSeedHex"
                  aria-label="选择主题种子色"
                  class="w-8 h-8 rounded-lg border border-[var(--app-border)] bg-transparent cursor-pointer p-0.5"
                  @input="handleColorPickerInput"
                />
                <input
                  v-model="hexInput"
                  type="text"
                  maxlength="9"
                  class="app-input w-24 px-2.5 py-1.5 text-[12px] font-mono uppercase"
                  @keydown.enter="applyHexInput"
                  @blur="applyHexInput"
                />
                <button
                  type="button"
                  class="app-button px-2.5 py-1.5 text-[12px]"
                  @click="handleAddCustomSwatch"
                >
                  存为色块
                </button>
              </div>
            </div>

            <!-- Built-in Swatches -->
            <div class="flex flex-wrap gap-2 pt-1">
              <button
                v-for="swatch in BUILT_IN_SWATCHES"
                :key="swatch.rgb"
                type="button"
                :title="swatch.name"
                :data-swatch-hex="formatColorHex(swatch.rgb)"
                class="w-7 h-7 rounded-full border-2 transition-transform hover:scale-110 flex items-center justify-center"
                :style="{
                  backgroundColor: formatColorHex(swatch.rgb),
                  borderColor: appThemeConfig.primarySeedColor === swatch.rgb ? 'var(--app-text)' : 'transparent',
                }"
                @click="setSeedColor(swatch.rgb)"
              >
                <AppIcon
                  v-if="appThemeConfig.primarySeedColor === swatch.rgb"
                  name="check"
                  :size="13"
                  :stroke-width="2.6"
                  class="text-white drop-shadow"
                />
              </button>
            </div>

            <!-- Custom Swatches -->
            <div v-if="appThemeConfig.customSwatches.length > 0" class="pt-1">
              <div class="text-[11.5px] app-muted mb-1.5">自定义色块（右键或点击 × 移除）</div>
              <div class="flex flex-wrap gap-2">
                <div
                  v-for="rgb in appThemeConfig.customSwatches"
                  :key="rgb"
                  class="relative group"
                >
                  <button
                    type="button"
                    :title="formatColorHex(rgb)"
                    class="w-7 h-7 rounded-full border-2 transition-transform hover:scale-110 flex items-center justify-center"
                    :style="{
                      backgroundColor: formatColorHex(rgb),
                      borderColor: appThemeConfig.primarySeedColor === rgb ? 'var(--app-text)' : 'transparent',
                    }"
                    @click="setSeedColor(rgb)"
                    @contextmenu.prevent="removeCustomSwatch(rgb)"
                  >
                    <AppIcon
                      v-if="appThemeConfig.primarySeedColor === rgb"
                      name="check"
                      :size="13"
                      :stroke-width="2.6"
                      class="text-white drop-shadow"
                    />
                  </button>
                  <button
                    type="button"
                    title="移除色块"
                    class="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-black/75 text-white text-[10px] leading-none flex items-center justify-center opacity-75 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity"
                    @click.stop="removeCustomSwatch(rgb)"
                  >
                    ×
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- 7 Dynamic Scheme Variants -->
          <div class="p-4 app-row">
            <div class="text-[14px] font-medium app-title mb-3">配色算法</div>
            <div class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
              <button
                v-for="variant in APP_COLOR_SCHEME_VARIANTS"
                :key="variant.value"
                type="button"
                :title="variant.subtitle"
                :data-scheme-variant="variant.value"
                class="app-button px-2.5 py-2 text-center"
                :class="{ 'app-button-primary': appThemeConfig.schemeVariant === variant.value }"
                @click="setSchemeVariant(variant.value)"
              >
                <span class="block text-[12.5px] font-semibold">{{ variant.label }}</span>
              </button>
            </div>
            <p class="text-[11.5px] app-muted mt-2">
              {{ APP_COLOR_SCHEME_VARIANTS.find(v => v.value === appThemeConfig.schemeVariant)?.subtitle }}
            </p>
          </div>
        </div>
        </Transition>

        <!-- Glass Opacity -->
        <div class="p-4 app-row">
          <div class="flex items-center justify-between gap-4">
            <div>
              <div class="text-[14px] font-medium app-title">毛玻璃不透明度</div>
              <div class="text-[12px] app-muted mt-0.5">控制非阅读界面侧栏、卡片和弹窗的透视强度</div>
            </div>
            <span class="app-badge px-3 py-1 text-[12px] font-mono">{{ glassOpacityPercent }}%</span>
          </div>
          <input
            v-model.number="glassOpacityPercent"
            type="range"
            min="20"
            max="100"
            step="1"
            class="w-full mt-4 h-1.5 rounded-full appearance-none cursor-pointer bg-[var(--app-surface-secondary)] border border-[var(--app-border)] accent-[var(--app-accent)]"
            @change="setGlassOpacityPercent(glassOpacityPercent)"
          />
        </div>

        <!-- Floating Glass Material (Modern UI) -->
        <div v-if="appUiMode === 'modern'" class="p-4 app-row">
          <div class="flex items-start justify-between gap-4 mb-3">
            <div class="flex items-start gap-4 min-w-0">
              <span class="w-5 flex justify-center shrink-0 mt-0.5 opacity-80">
                <AppIcon name="layers" :size="18" />
              </span>
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-[14px] font-medium app-title">浮层玻璃质感</span>
                  <span
                    v-if="appPlatform === 'mac' && nativeLiquidGlassActive"
                    class="app-badge is-active px-2 py-0.5 text-[11px]"
                  >
                    macOS 原生液态玻璃已启用
                  </span>
                </div>
                <div class="text-[12px] app-muted mt-0.5">
                  控制弹出菜单、悬浮管理条、窄屏底栏与阅读器轻磨砂玻璃的开关
                </div>
              </div>
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-3 gap-2">
            <button
              v-for="opt in floatingGlassOptions"
              :key="opt.value"
              type="button"
              :data-floating-glass-option="opt.value"
              class="app-button p-3 text-left"
              :class="{ 'app-button-primary': appFloatingGlassMode === opt.value }"
              @click="setAppFloatingGlassMode(opt.value)"
            >
              <span class="block text-[13px] font-semibold">{{ opt.label }}</span>
              <span class="block text-[11px] opacity-75 mt-1">{{ opt.hint }}</span>
            </button>
          </div>
        </div>

        <!-- Windows 11 Native Window Material (Modern UI + Win) -->
        <div v-if="appUiMode === 'modern' && appPlatform === 'win'" class="p-4 app-row">
          <div class="flex items-start gap-4 mb-3">
            <span class="w-5 flex justify-center shrink-0 mt-0.5 opacity-80">
              <AppIcon name="monitor" :size="18" />
            </span>
            <div class="min-w-0">
              <div class="text-[14px] font-medium app-title">窗口底层材质 (Windows 11)</div>
              <div class="text-[12px] app-muted mt-0.5">
                切换主窗口 DWM 背景材质，即时生效
              </div>
            </div>
          </div>

          <div class="grid grid-cols-2 md:grid-cols-4 gap-2">
            <button
              v-for="mat in winMaterialOptions"
              :key="mat.value"
              type="button"
              :data-win-material-option="mat.value"
              class="app-button p-3 text-left"
              :class="{ 'app-button-primary': winBackgroundMaterial === mat.value }"
              @click="setWinBackgroundMaterial(mat.value)"
            >
              <span class="block text-[13px] font-semibold">{{ mat.label }}</span>
              <span class="block text-[11px] opacity-75 mt-1">{{ mat.hint }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 主题方案预设（兼容移动端 JSON 导入/导出） -->
    <div>
      <h3 class="app-section-label text-[14px] mb-3 px-1">主题方案预设</h3>
      <div class="app-card app-card-hover app-divide-y overflow-hidden">
        <div class="p-4 app-row flex flex-wrap items-center gap-2.5">
          <input
            v-model="presetNameInput"
            type="text"
            placeholder="输入方案名称（如：青碧护眼）"
            class="app-input flex-1 min-w-[min(180px,100%)] px-3 py-1.5 text-[13px]"
            @keydown.enter="handleSavePreset"
          />
          <button
            type="button"
            class="app-button app-button-primary px-3.5 py-1.5 text-[12.5px]"
            @click="handleSavePreset"
          >
            保存当前方案
          </button>
          <button
            type="button"
            class="app-button px-3.5 py-1.5 text-[12.5px]"
            @click="showImportBox = !showImportBox"
          >
            {{ showImportBox ? '收起导入' : '导入 JSON' }}
          </button>
        </div>

        <div class="modern-collapse" :class="{ 'is-open': showImportBox }" :aria-hidden="!showImportBox">
          <div class="modern-collapse-inner">
            <div class="p-4 app-row space-y-2.5 border-t border-[var(--app-border)]">
              <div class="text-[12px] app-muted">粘贴桌面端、iOS 或 Android 导出的主题方案 JSON：</div>
              <textarea
                v-model="importJsonText"
                rows="4"
                placeholder='{"format":"pacilread_theme_preset","version":1,...}'
                class="app-input w-full p-2.5 text-[12px] font-mono"
              ></textarea>
              <p v-if="importError" class="text-[12px] app-danger-text">{{ importError }}</p>
              <div class="flex justify-end gap-2">
                <button type="button" class="app-button px-3 py-1.5 text-[12px]" @click="showImportBox = false">取消</button>
                <button type="button" class="app-button app-button-primary px-3 py-1.5 text-[12px]" @click="handleImportPreset">导入并应用</button>
              </div>
            </div>
          </div>
        </div>

        <div v-if="appThemePresets.length === 0" class="p-4 text-[12.5px] app-muted">
          尚未保存主题预设；保存后可一键切换或导出 JSON 与手机端共享。
        </div>

        <TransitionGroup v-else tag="div" name="settings-list" class="app-divide-y relative">
          <div
            v-for="preset in appThemePresets"
            :key="preset.id"
            class="p-3.5 px-4 app-row flex flex-wrap items-center justify-between gap-3"
          >
            <div class="flex items-center gap-3 min-w-0">
              <span
                class="w-5 h-5 rounded-full border border-[var(--app-border)] shrink-0"
                :style="{ backgroundColor: formatColorHex(preset.config.primarySeedColor) }"
              ></span>
              <div class="min-w-0">
                <div class="text-[13px] font-medium app-title truncate">{{ preset.name }}</div>
                <div class="text-[11px] app-muted">
                  {{ preset.config.classicPaletteLocked ? '经典模式' : APP_COLOR_SCHEME_VARIANTS.find(v => v.value === preset.config.schemeVariant)?.label || '动态' }}
                  · {{ formatColorHex(preset.config.primarySeedColor) }}
                </div>
              </div>
            </div>

            <div class="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                class="app-button px-2.5 py-1 text-[12px]"
                @click="applyThemePreset(preset)"
              >
                应用
              </button>
              <button
                type="button"
                class="app-button px-2.5 py-1 text-[12px]"
                @click="handleCopyPresetJson(preset)"
              >
                导出 JSON
              </button>
              <button
                type="button"
                class="app-button app-button-danger px-2.5 py-1 text-[12px]"
                @click="deleteThemePreset(preset.id)"
              >
                删除
              </button>
            </div>
          </div>
        </TransitionGroup>
      </div>
    </div>

    <!-- 界面配色 ↔ 阅读纸张 双向同步 -->
    <div>
      <h3 class="app-section-label text-[14px] mb-3 px-1">界面与阅读样式互通</h3>
      <div class="app-card app-card-hover app-divide-y overflow-hidden">
        <div class="p-4 app-row flex flex-wrap items-center justify-between gap-3">
          <div>
            <div class="text-[13.5px] font-medium app-title">界面配色 ↔ 阅读纸张</div>
            <div class="text-[12px] app-muted mt-0.5">在应用外观与阅读器背景/墨水色之间互相提取，支持一步撤销</div>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              class="app-button px-3 py-1.5 text-[12.5px]"
              @click="handleApplyAppToReader"
            >
              界面色 → 阅读纸张
            </button>
            <button
              type="button"
              class="app-button px-3 py-1.5 text-[12.5px]"
              @click="handleApplyReaderToApp"
            >
              阅读纸张 → 界面色
            </button>
          </div>
        </div>

        <Transition name="settings-list">
          <div v-if="canUndoReaderSync" class="p-3.5 px-4 app-row flex flex-wrap items-center justify-between gap-3">
            <span class="text-[12.5px] app-muted">已将界面配色同步至阅读纸张</span>
            <button type="button" class="app-button px-3 py-1 text-[12px] shrink-0" @click="handleUndoReaderSync">
              撤销阅读纸张同步
            </button>
          </div>
        </Transition>

        <Transition name="settings-list">
          <div v-if="canUndoAppSync" class="p-3.5 px-4 app-row flex flex-wrap items-center justify-between gap-3">
            <span class="text-[12.5px] app-muted">已从阅读纸张提取界面配色</span>
            <button type="button" class="app-button px-3 py-1 text-[12px] shrink-0" @click="handleUndoAppSync">
              撤销界面配色提取
            </button>
          </div>
        </Transition>
      </div>
    </div>
  </div>
</template>

<style scoped>
.settings-list-enter-active {
  transition: opacity 220ms cubic-bezier(0.22, 1, 0.36, 1), transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
}

.settings-list-leave-active {
  transition: opacity 150ms cubic-bezier(0.4, 0, 1, 1), transform 150ms cubic-bezier(0.4, 0, 1, 1);
}

.settings-list-move {
  transition: transform 260ms cubic-bezier(0.22, 1, 0.36, 1);
}

.settings-list-enter-from,
.settings-list-leave-to {
  opacity: 0;
  transform: translateY(6px);
}

@media (prefers-reduced-motion: reduce) {
  .settings-list-enter-active,
  .settings-list-leave-active,
  .settings-list-move {
    transition-duration: 60ms;
  }

  .settings-list-enter-from,
  .settings-list-leave-to {
    transform: none;
  }
}
</style>
