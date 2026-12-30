export type AppUiMode = 'modern' | 'classic'

export const APP_UI_MODE_KEY = 'app_ui_mode'
export const APP_UI_MODE_MIGRATED_KEY = 'app_ui_mode_migrated_from_legacy'
export const APP_MODERN_PROMPT_DISMISSED_KEY = 'app_modern_ui_prompt_dismissed'

const UI_MODE_INTERNAL_KEYS = new Set([
  APP_UI_MODE_KEY,
  APP_UI_MODE_MIGRATED_KEY,
  APP_MODERN_PROMPT_DISMISSED_KEY,
])

export interface InitialUiModeResolution {
  uiMode: AppUiMode
  migratedFromLegacy: boolean
  showModernPrompt: boolean
  needsPersist: boolean
}

export function normalizeAppUiMode(value: unknown): AppUiMode | null {
  if (value === 'modern' || value === 'classic') return value
  return null
}

export function resolveInitialUiMode(settings: Record<string, string>): InitialUiModeResolution {
  const existing = normalizeAppUiMode(settings[APP_UI_MODE_KEY])
  const dismissed = settings[APP_MODERN_PROMPT_DISMISSED_KEY] === 'true'

  if (existing !== null) {
    const migratedFromLegacy = settings[APP_UI_MODE_MIGRATED_KEY] === 'true'
    return {
      uiMode: existing,
      migratedFromLegacy,
      showModernPrompt: existing === 'classic' && migratedFromLegacy && !dismissed,
      needsPersist: false,
    }
  }

  const hasLegacyConfig = Object.keys(settings).some(key => !UI_MODE_INTERNAL_KEYS.has(key))
  if (hasLegacyConfig) {
    return {
      uiMode: 'classic',
      migratedFromLegacy: true,
      showModernPrompt: !dismissed,
      needsPersist: true,
    }
  }

  return {
    uiMode: 'modern',
    migratedFromLegacy: false,
    showModernPrompt: false,
    needsPersist: true,
  }
}
