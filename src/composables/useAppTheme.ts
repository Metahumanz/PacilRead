import { computed, onMounted, onUnmounted, ref, watch, type CSSProperties } from 'vue'
import {
  saveSetting,
  useSettings,
  type AppDarkStyleVariant,
  type AppLightStyleVariant,
  type AppThemeMode,
  type AppUiMode,
  type ResolvedAppStyle,
} from './useSettings'
import {
  APP_MODERN_PROMPT_DISMISSED_KEY,
  APP_UI_MODE_KEY,
} from '../utils/uiMode'
import {
  APP_COLOR_SCHEME_VARIANTS,
  APP_THEME_CONFIG_KEY,
  APP_THEME_PRESETS_KEY,
  MAX_CUSTOM_SWATCHES,
  MAX_THEME_PRESETS,
  decodeThemePresetList,
  encodeThemePresetList,
  exportStandalonePresetJson,
  importPresetFromJson,
  normalizeAppThemeConfig,
  normalizeThemePresetRecord,
  parseAppThemeConfigJson,
  serializeAppThemeConfig,
  type AppColorSchemeVariant,
  type AppThemeConfig,
  type AppThemePresetRecord,
} from '../utils/appThemeConfig'
import {
  DYNAMIC_CSS_VAR_KEYS,
  paletteToCssVarMap,
  resolveDynamicPalette,
  type AppThemePalette,
} from '../utils/dynamicPalette'
import {
  normalizeFloatingGlassMode,
  normalizeWinBackgroundMaterial,
  resolveDefaultFloatingGlassMode,
  type AppFloatingGlassMode,
  type WinBackgroundMaterial,
} from '../utils/platformGlass'

let lastAppliedNativeTheme = ''
let lastAppliedWinMaterial = ''

type ResolvedAppBucket = 'light' | 'dark'
export type AppPlatform = 'mac' | 'win' | 'linux'

const LIGHT_STYLE_LABELS: Record<AppLightStyleVariant, string> = {
  yaobai: '曜白',
  yunbai: '云白',
}

const DARK_STYLE_LABELS: Record<AppDarkStyleVariant, string> = {
  yemu: '夜幕',
  jiye: '极夜',
}

const CLASSIC_PALETTE_PREVIEW: Record<ResolvedAppStyle, { background: number; surface: number; surfaceSecondary: number; text: number; secondaryText: number; mutedText: number; accent: number; border: number }> = {
  yaobai: {
    background: 0xf7f8fa,
    surface: 0xfafafa,
    surfaceSecondary: 0xf1f4f7,
    text: 0x262626,
    secondaryText: 0x6f7379,
    mutedText: 0x95999f,
    accent: 0x1c69d4,
    border: 0xd0d6df,
  },
  yunbai: {
    background: 0xf6f8fb,
    surface: 0xf9fbfd,
    surfaceSecondary: 0xeef3f8,
    text: 0x181d26,
    secondaryText: 0x364152,
    mutedText: 0x6d7684,
    accent: 0x1b61c9,
    border: 0xcfd8e6,
  },
  yemu: {
    background: 0x201d1d,
    surface: 0x302c2c,
    surfaceSecondary: 0x292525,
    text: 0xfdfcfc,
    secondaryText: 0xc2bebe,
    mutedText: 0x9a9898,
    accent: 0x007aff,
    border: 0x4b4444,
  },
  jiye: {
    background: 0x08090a,
    surface: 0x0f1011,
    surfaceSecondary: 0x191a1b,
    text: 0xf7f8f8,
    secondaryText: 0xd0d6e0,
    mutedText: 0x8a8f98,
    accent: 0x5e6ad2,
    border: 0x2b2d31,
  },
}

const clampGlassOpacity = (value: number) => Math.max(20, Math.min(100, value))

const detectInitialPlatform = (): AppPlatform => {
  if (typeof navigator !== 'undefined') {
    const ua = navigator.userAgent.toLowerCase()
    if (ua.includes('mac')) return 'mac'
    if (ua.includes('linux')) return 'linux'
  }
  return 'win'
}

export function useAppTheme() {
  const settings = useSettings()
  const {
    appThemeMode,
    appLightStyleVariant,
    appDarkStyleVariant,
    glassOpacityPercent,
    appUiMode,
    appUiModeMigratedFromLegacy,
    appModernPromptDismissed,
    appThemeConfigJson,
    appThemePresetsJson,
    winBackgroundMaterial,
    appFloatingGlassMode,
  } = settings

  const systemPrefersDark = ref(false)
  const appPlatform = ref<AppPlatform>(detectInitialPlatform())
  const nativeLiquidGlassSupported = ref(false)
  const nativeLiquidGlassActive = ref(false)
  let mediaQuery: MediaQueryList | null = null

  const updateSystemPreference = () => {
    systemPrefersDark.value = Boolean(mediaQuery?.matches)
  }

  const resolvedBucket = computed<ResolvedAppBucket>(() => {
    if (appThemeMode.value === 'light' || appThemeMode.value === 'dark') return appThemeMode.value
    return systemPrefersDark.value ? 'dark' : 'light'
  })

  const resolvedStyle = computed<ResolvedAppStyle>(() => (
    resolvedBucket.value === 'dark'
      ? appDarkStyleVariant.value
      : appLightStyleVariant.value
  ))

  const appThemeConfig = computed<AppThemeConfig>(() => parseAppThemeConfigJson(appThemeConfigJson.value))
  const isDynamicThemeEnabled = computed(() => !appThemeConfig.value.classicPaletteLocked)
  const appThemePresets = computed<AppThemePresetRecord[]>(() => decodeThemePresetList(appThemePresetsJson.value))

  const resolvedDynamicPalette = computed<AppThemePalette | null>(() => (
    resolveDynamicPalette({
      config: appThemeConfig.value,
      isDark: resolvedBucket.value === 'dark',
      darkStyle: appDarkStyleVariant.value,
    })
  ))

  const activePaletteColors = computed(() => {
    const dyn = resolvedDynamicPalette.value
    if (dyn) {
      return {
        background: dyn.background,
        surface: dyn.surface,
        surfaceSecondary: dyn.surfaceSecondary,
        text: dyn.text,
        secondaryText: dyn.secondaryText,
        mutedText: dyn.mutedText,
        accent: dyn.accent,
        border: dyn.border,
      }
    }
    return CLASSIC_PALETTE_PREVIEW[resolvedStyle.value]
  })

  const resolvedAppearanceLabel = computed(() => {
    const bucketLabel = resolvedBucket.value === 'dark' ? '深色' : '浅色'
    const cfg = appThemeConfig.value
    if (!cfg.classicPaletteLocked) {
      const variantLabel = APP_COLOR_SCHEME_VARIANTS.find(v => v.value === cfg.schemeVariant)?.label || '鲜活'
      const pureTag = resolvedBucket.value === 'dark' && cfg.pureBlack ? '·纯黑' : ''
      return `${bucketLabel}·动态（${variantLabel}${pureTag}）`
    }
    const styleLabel = resolvedBucket.value === 'dark'
      ? DARK_STYLE_LABELS[appDarkStyleVariant.value]
      : LIGHT_STYLE_LABELS[appLightStyleVariant.value]
    const pureTag = resolvedBucket.value === 'dark' && cfg.pureBlack ? '·纯黑' : ''
    return `${bucketLabel}·${styleLabel}${pureTag}`
  })

  const showModernUiPrompt = computed(() => (
    appUiMode.value === 'classic'
    && appUiModeMigratedFromLegacy.value
    && !appModernPromptDismissed.value
  ))

  const resolvedFloatingGlassMode = computed<AppFloatingGlassMode>(() => (
    normalizeFloatingGlassMode(appFloatingGlassMode.value)
    ?? resolveDefaultFloatingGlassMode(appPlatform.value)
  ))

  const resolvedWinBackgroundMaterial = computed<WinBackgroundMaterial>(() => (
    normalizeWinBackgroundMaterial(winBackgroundMaterial.value)
  ))

  const appThemeStyle = computed<CSSProperties>(() => ({
    '--app-glass-opacity': (clampGlassOpacity(glassOpacityPercent.value) / 100).toFixed(2),
  } as CSSProperties))

  const applyDocumentTheme = () => {
    if (typeof document === 'undefined') return
    const root = document.documentElement
    root.dataset.appBucket = resolvedBucket.value
    root.dataset.appStyle = resolvedStyle.value
    root.dataset.uiMode = appUiMode.value
    root.dataset.platform = appPlatform.value
    root.dataset.dynamicTheme = isDynamicThemeEnabled.value ? 'on' : 'off'
    root.dataset.floatingGlass = resolvedFloatingGlassMode.value
    root.dataset.winMaterial = resolvedWinBackgroundMaterial.value
    root.dataset.nativeLiquidGlass = nativeLiquidGlassActive.value ? 'true' : 'false'
    root.classList.toggle('dark', resolvedBucket.value === 'dark')
    root.style.colorScheme = resolvedBucket.value

    const dynPalette = resolvedDynamicPalette.value
    if (dynPalette) {
      const vars = paletteToCssVarMap(dynPalette, resolvedBucket.value === 'dark')
      for (const [key, value] of Object.entries(vars)) {
        root.style.setProperty(key, value)
      }
    } else {
      for (const key of DYNAMIC_CSS_VAR_KEYS) {
        root.style.removeProperty(key)
      }
    }

    if (lastAppliedNativeTheme !== appThemeMode.value) {
      lastAppliedNativeTheme = appThemeMode.value
      window.electronAPI?.win?.setNativeTheme?.(appThemeMode.value)?.catch(() => {})
    }
    if (appPlatform.value === 'win' && lastAppliedWinMaterial !== resolvedWinBackgroundMaterial.value) {
      lastAppliedWinMaterial = resolvedWinBackgroundMaterial.value
      window.electronAPI?.win?.setBackgroundMaterial?.(resolvedWinBackgroundMaterial.value)?.catch(() => {})
    }
  }

  const updateThemeConfig = async (mutator: (current: AppThemeConfig) => AppThemeConfig) => {
    const next = normalizeAppThemeConfig(mutator({ ...appThemeConfig.value }))
    const serialized = serializeAppThemeConfig(next)
    appThemeConfigJson.value = serialized
    await saveSetting(APP_THEME_CONFIG_KEY, serialized)
  }

  const persistPresets = async (presets: AppThemePresetRecord[]) => {
    const encoded = encodeThemePresetList(presets.slice(0, MAX_THEME_PRESETS))
    appThemePresetsJson.value = encoded
    await saveSetting(APP_THEME_PRESETS_KEY, encoded)
  }

  const setAppThemeMode = async (value: AppThemeMode) => {
    appThemeMode.value = value === 'light' || value === 'dark' ? value : 'system'
    await saveSetting('app_theme_mode', appThemeMode.value)
  }

  const setAppLightStyleVariant = async (value: AppLightStyleVariant) => {
    appLightStyleVariant.value = value === 'yaobai' ? 'yaobai' : 'yunbai'
    await saveSetting('app_light_style_variant', appLightStyleVariant.value)
  }

  const setAppDarkStyleVariant = async (value: AppDarkStyleVariant) => {
    appDarkStyleVariant.value = value === 'jiye' ? 'jiye' : 'yemu'
    await saveSetting('app_dark_style_variant', appDarkStyleVariant.value)
  }

  const setGlassOpacityPercent = async (value: number) => {
    glassOpacityPercent.value = clampGlassOpacity(value)
    await saveSetting('glass_opacity_percent', glassOpacityPercent.value)
  }

  const setWinBackgroundMaterial = async (material: WinBackgroundMaterial) => {
    const normalized = normalizeWinBackgroundMaterial(material)
    winBackgroundMaterial.value = normalized
    lastAppliedWinMaterial = normalized
    await saveSetting('win_background_material', normalized)
    await window.electronAPI?.win?.setBackgroundMaterial?.(normalized)?.catch(() => {})
  }

  const setAppFloatingGlassMode = async (mode: AppFloatingGlassMode) => {
    const normalized = normalizeFloatingGlassMode(mode) ?? resolveDefaultFloatingGlassMode(appPlatform.value)
    appFloatingGlassMode.value = normalized
    await saveSetting('app_floating_glass_mode', normalized)
  }

  const setAppUiMode = async (mode: AppUiMode) => {
    const nextMode: AppUiMode = mode === 'classic' ? 'classic' : 'modern'
    if (nextMode === 'modern' && !appModernPromptDismissed.value) {
      appModernPromptDismissed.value = true
      await saveSetting(APP_MODERN_PROMPT_DISMISSED_KEY, 'true')
    }
    await saveSetting(APP_UI_MODE_KEY, nextMode)
    appUiMode.value = nextMode
  }

  const dismissModernUiPrompt = async () => {
    appModernPromptDismissed.value = true
    await saveSetting(APP_MODERN_PROMPT_DISMISSED_KEY, 'true')
  }

  const setDynamicThemeEnabled = async (enabled: boolean) => {
    await updateThemeConfig(cfg => ({
      ...cfg,
      classicPaletteLocked: !enabled,
    }))
  }

  const setSeedColor = async (rgb: number) => {
    await updateThemeConfig(cfg => ({
      ...cfg,
      classicPaletteLocked: false,
      primarySeedColor: rgb & 0xffffff,
    }))
  }

  const setSchemeVariant = async (variant: AppColorSchemeVariant) => {
    await updateThemeConfig(cfg => ({
      ...cfg,
      classicPaletteLocked: false,
      schemeVariant: variant,
    }))
  }

  const setPureBlack = async (enabled: boolean) => {
    await updateThemeConfig(cfg => ({
      ...cfg,
      pureBlack: enabled,
    }))
  }

  const addCustomSwatch = async (rgb: number) => {
    const clean = rgb & 0xffffff
    await updateThemeConfig(cfg => {
      const next = [clean, ...cfg.customSwatches.filter(item => item !== clean)].slice(0, MAX_CUSTOM_SWATCHES)
      return {
        ...cfg,
        classicPaletteLocked: false,
        primarySeedColor: clean,
        customSwatches: next,
      }
    })
  }

  const removeCustomSwatch = async (rgb: number) => {
    const clean = rgb & 0xffffff
    await updateThemeConfig(cfg => ({
      ...cfg,
      customSwatches: cfg.customSwatches.filter(item => item !== clean),
    }))
  }

  const saveThemePreset = async (name: string) => {
    const record = normalizeThemePresetRecord({
      name,
      config: appThemeConfig.value,
    })
    await persistPresets([record, ...appThemePresets.value])
    return record
  }

  const applyThemePreset = async (preset: AppThemePresetRecord) => {
    const serialized = serializeAppThemeConfig(preset.config)
    appThemeConfigJson.value = serialized
    await saveSetting(APP_THEME_CONFIG_KEY, serialized)
  }

  const deleteThemePreset = async (presetId: string) => {
    await persistPresets(appThemePresets.value.filter(item => item.id !== presetId))
  }

  const importThemePresetJson = async (raw: string, applyImmediately = true): Promise<AppThemePresetRecord> => {
    const record = importPresetFromJson(raw)
    await persistPresets([record, ...appThemePresets.value])
    if (applyImmediately) {
      await applyThemePreset(record)
    }
    return record
  }

  const exportThemePresetJson = (preset: AppThemePresetRecord): string => {
    return exportStandalonePresetJson(preset)
  }

  onMounted(async () => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
      updateSystemPreference()
      mediaQuery.addEventListener('change', updateSystemPreference)
    }
    try {
      const platform = await window.electronAPI?.app?.getPlatform?.()
      if (platform === 'darwin') appPlatform.value = 'mac'
      else if (platform === 'win32') appPlatform.value = 'win'
      else if (platform) appPlatform.value = 'linux'
    } catch {}
    try {
      const glassInfo = await window.electronAPI?.win?.getPlatformGlassInfo?.()
      if (glassInfo) {
        nativeLiquidGlassSupported.value = Boolean(glassInfo.nativeLiquidGlassSupported)
        nativeLiquidGlassActive.value = Boolean(glassInfo.nativeLiquidGlassActive)
      }
    } catch {}
    applyDocumentTheme()
  })

  onUnmounted(() => {
    mediaQuery?.removeEventListener('change', updateSystemPreference)
    mediaQuery = null
  })

  watch(
    [
      resolvedBucket,
      resolvedStyle,
      appThemeMode,
      appUiMode,
      appPlatform,
      appThemeConfigJson,
      winBackgroundMaterial,
      appFloatingGlassMode,
      nativeLiquidGlassActive,
    ],
    applyDocumentTheme,
    { immediate: true },
  )

  return {
    appThemeMode,
    appLightStyleVariant,
    appDarkStyleVariant,
    glassOpacityPercent,
    appUiMode,
    appPlatform,
    winBackgroundMaterial: resolvedWinBackgroundMaterial,
    appFloatingGlassMode: resolvedFloatingGlassMode,
    nativeLiquidGlassSupported,
    nativeLiquidGlassActive,
    appThemeConfig,
    isDynamicThemeEnabled,
    appThemePresets,
    resolvedDynamicPalette,
    activePaletteColors,
    showModernUiPrompt,
    resolvedBucket,
    resolvedStyle,
    resolvedAppearanceLabel,
    appThemeStyle,
    setAppThemeMode,
    setAppLightStyleVariant,
    setAppDarkStyleVariant,
    setGlassOpacityPercent,
    setWinBackgroundMaterial,
    setAppFloatingGlassMode,
    setAppUiMode,
    dismissModernUiPrompt,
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
  }
}

export type {
  AppThemeMode,
  AppLightStyleVariant,
  AppDarkStyleVariant,
  AppUiMode,
  ResolvedAppStyle,
}
