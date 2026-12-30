import { computed } from 'vue'
import { saveSetting, useSettings } from './useSettings'
import { useAppTheme } from './useAppTheme'
import {
  APP_THEME_CONFIG_KEY,
  APP_THEME_UNDO_KEY,
  READER_THEME_UNDO_KEY,
  formatColorHex,
  parseAppThemeConfigJson,
  parseColorHex,
  serializeAppThemeConfig,
} from '../utils/appThemeConfig'
import {
  ensureContrast,
  extractSeedFromReaderPalette,
  relativeLuminance,
} from '../utils/dynamicPalette'

interface ReaderThemeSyncSnapshot {
  coverColor: string
  fontColor: string
  bgImage: string
}

interface AppThemeSyncSnapshot {
  appThemeMode: 'system' | 'light' | 'dark'
  appLightStyleVariant: 'yaobai' | 'yunbai'
  appDarkStyleVariant: 'yemu' | 'jiye'
  appThemeConfigJson: string
}

export function useThemeBridge() {
  const settings = useSettings()
  const {
    coverColor,
    fontColor,
    bgImage,
    saveAllStyling,
    appThemeMode,
    appLightStyleVariant,
    appDarkStyleVariant,
    appThemeConfigJson,
    appThemeUndoSnapshotJson,
    readerThemeUndoSnapshotJson,
  } = settings

  const { activePaletteColors } = useAppTheme()

  const canUndoReaderSync = computed(() => Boolean(readerThemeUndoSnapshotJson.value.trim()))
  const canUndoAppSync = computed(() => Boolean(appThemeUndoSnapshotJson.value.trim()))

  const applyAppThemeToReader = async () => {
    const snapshot: ReaderThemeSyncSnapshot = {
      coverColor: coverColor.value,
      fontColor: fontColor.value,
      bgImage: bgImage.value,
    }
    const serialized = JSON.stringify(snapshot)
    readerThemeUndoSnapshotJson.value = serialized
    await saveSetting(READER_THEME_UNDO_KEY, serialized)

    const palette = activePaletteColors.value
    const nextInk = ensureContrast(palette.text, palette.background, 7.0)
    bgImage.value = ''
    coverColor.value = formatColorHex(palette.background)
    fontColor.value = formatColorHex(nextInk)
    await saveAllStyling()
  }

  const undoReaderThemeSync = async (): Promise<boolean> => {
    const raw = readerThemeUndoSnapshotJson.value.trim()
    if (!raw) return false
    try {
      const snapshot = JSON.parse(raw) as ReaderThemeSyncSnapshot
      if (typeof snapshot.coverColor !== 'string' || typeof snapshot.fontColor !== 'string') {
        return false
      }
      coverColor.value = snapshot.coverColor
      fontColor.value = snapshot.fontColor
      bgImage.value = typeof snapshot.bgImage === 'string' ? snapshot.bgImage : ''
      await saveAllStyling()
      readerThemeUndoSnapshotJson.value = ''
      await saveSetting(READER_THEME_UNDO_KEY, '')
      return true
    } catch {
      return false
    }
  }

  const applyReaderThemeToApp = async () => {
    const snapshot: AppThemeSyncSnapshot = {
      appThemeMode: appThemeMode.value,
      appLightStyleVariant: appLightStyleVariant.value,
      appDarkStyleVariant: appDarkStyleVariant.value,
      appThemeConfigJson: appThemeConfigJson.value,
    }
    const serializedSnapshot = JSON.stringify(snapshot)
    appThemeUndoSnapshotJson.value = serializedSnapshot
    await saveSetting(APP_THEME_UNDO_KEY, serializedSnapshot)

    const bgRgb = parseColorHex(coverColor.value) ?? 0xf4ecd8
    const inkRgb = parseColorHex(fontColor.value) ?? 0x5c4b37
    const isDark = relativeLuminance(bgRgb) < 0.45
    const pureBlack = isDark && relativeLuminance(bgRgb) < 0.03
    const seed = extractSeedFromReaderPalette(bgRgb, inkRgb)

    const nextConfig = parseAppThemeConfigJson(appThemeConfigJson.value)
    nextConfig.classicPaletteLocked = false
    nextConfig.primarySeedColor = seed
    nextConfig.schemeVariant = 'tonal'
    nextConfig.pureBlack = pureBlack

    const nextConfigJson = serializeAppThemeConfig(nextConfig)
    appThemeConfigJson.value = nextConfigJson
    appThemeMode.value = isDark ? 'dark' : 'light'

    await saveSetting('app_theme_mode', appThemeMode.value)
    await saveSetting(APP_THEME_CONFIG_KEY, nextConfigJson)
  }

  const undoAppThemeSync = async (): Promise<boolean> => {
    const raw = appThemeUndoSnapshotJson.value.trim()
    if (!raw) return false
    try {
      const snapshot = JSON.parse(raw) as AppThemeSyncSnapshot
      appThemeMode.value = snapshot.appThemeMode === 'light' || snapshot.appThemeMode === 'dark'
        ? snapshot.appThemeMode
        : 'system'
      appLightStyleVariant.value = snapshot.appLightStyleVariant === 'yaobai' ? 'yaobai' : 'yunbai'
      appDarkStyleVariant.value = snapshot.appDarkStyleVariant === 'jiye' ? 'jiye' : 'yemu'
      appThemeConfigJson.value = typeof snapshot.appThemeConfigJson === 'string'
        ? snapshot.appThemeConfigJson
        : ''

      await saveSetting('app_theme_mode', appThemeMode.value)
      await saveSetting('app_light_style_variant', appLightStyleVariant.value)
      await saveSetting('app_dark_style_variant', appDarkStyleVariant.value)
      await saveSetting(APP_THEME_CONFIG_KEY, appThemeConfigJson.value)

      appThemeUndoSnapshotJson.value = ''
      await saveSetting(APP_THEME_UNDO_KEY, '')
      return true
    } catch {
      return false
    }
  }

  return {
    canUndoReaderSync,
    canUndoAppSync,
    applyAppThemeToReader,
    undoReaderThemeSync,
    applyReaderThemeToApp,
    undoAppThemeSync,
  }
}
