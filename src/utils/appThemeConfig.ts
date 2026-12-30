export type AppColorSchemeVariant =
  | 'vibrant'
  | 'tonal'
  | 'fidelity'
  | 'expressive'
  | 'content'
  | 'neutral'
  | 'monochrome'

export const APP_COLOR_SCHEME_VARIANTS: Array<{
  value: AppColorSchemeVariant
  label: string
  subtitle: string
}> = [
  { value: 'vibrant', label: '鲜活', subtitle: '高饱和度强调色与轻盈色调背景' },
  { value: 'tonal', label: '柔和', subtitle: '平衡柔和的色阶，适合日常长时间阅读' },
  { value: 'fidelity', label: '忠实', subtitle: '贴近所选种子色的原始色相与彩度' },
  { value: 'expressive', label: '表现', subtitle: '引入邻近伴随色，界面层次更丰富' },
  { value: 'content', label: '内容', subtitle: '低干扰纸墨质感背景，保留清晰主色' },
  { value: 'neutral', label: '中性', subtitle: '克制的低彩度中性色阶' },
  { value: 'monochrome', label: '单色', subtitle: '纯净无彩色灰阶' },
]

export const APP_THEME_CONFIG_KEY = 'app_theme_config_json'
export const APP_THEME_PRESETS_KEY = 'app_theme_presets_json'
export const APP_THEME_UNDO_KEY = 'app_theme_undo_snapshot_json'
export const READER_THEME_UNDO_KEY = 'reader_theme_undo_snapshot_json'

export const DEFAULT_SEED_COLOR = 0x1b61c9
export const MAX_CUSTOM_SWATCHES = 16
export const MAX_THEME_PRESETS = 64

export interface AppThemeConfig {
  basePresetId: string
  classicPaletteLocked: boolean
  pureBlack: boolean
  primarySeedColor: number
  schemeVariant: AppColorSchemeVariant
  customSwatches: number[]
}

export interface AppThemePresetRecord {
  id: string
  name: string
  updatedAt: number
  config: AppThemeConfig
}

const VALID_BASE_PRESET_IDS = new Set(['yaobai', 'yunbai', 'yemu', 'jiye'])
const VALID_SCHEME_VARIANTS = new Set<AppColorSchemeVariant>(
  APP_COLOR_SCHEME_VARIANTS.map(item => item.value),
)

export function isAppColorSchemeVariant(value: unknown): value is AppColorSchemeVariant {
  return typeof value === 'string' && VALID_SCHEME_VARIANTS.has(value as AppColorSchemeVariant)
}

export function parseColorHex(raw: string): number | null {
  const trimmed = String(raw || '').trim()
  const stripped = trimmed.startsWith('#') ? trimmed.slice(1) : trimmed
  if ((stripped.length !== 6 && stripped.length !== 8) || !/^[0-9a-fA-F]+$/.test(stripped)) {
    return null
  }
  const value = Number.parseInt(stripped, 16)
  if (!Number.isFinite(value)) return null
  return value & 0xffffff
}

export function formatColorHex(rgb: number): string {
  const safe = (Math.trunc(Number(rgb) || 0) >>> 0) & 0xffffff
  return `#${safe.toString(16).toUpperCase().padStart(6, '0')}`
}

export function rgbToArgbInt32(rgb: number): number {
  return (0xff000000 | (rgb & 0xffffff)) | 0
}

export function parseColorAny(value: unknown): number | null {
  if (typeof value === 'string') return parseColorHex(value)
  if (typeof value === 'number' && Number.isFinite(value)) {
    return (Math.trunc(value) >>> 0) & 0xffffff
  }
  return null
}

export function defaultAppThemeConfig(): AppThemeConfig {
  return {
    basePresetId: 'yunbai',
    classicPaletteLocked: true,
    pureBlack: false,
    primarySeedColor: DEFAULT_SEED_COLOR,
    schemeVariant: 'vibrant',
    customSwatches: [],
  }
}

export function normalizeAppThemeConfig(input?: Partial<AppThemeConfig> | null): AppThemeConfig {
  const base = defaultAppThemeConfig()
  const basePresetId = typeof input?.basePresetId === 'string' && VALID_BASE_PRESET_IDS.has(input.basePresetId)
    ? input.basePresetId
    : base.basePresetId
  const classicPaletteLocked = typeof input?.classicPaletteLocked === 'boolean'
    ? input.classicPaletteLocked
    : base.classicPaletteLocked
  const pureBlack = typeof input?.pureBlack === 'boolean'
    ? input.pureBlack
    : base.pureBlack
  const parsedSeed = parseColorAny(input?.primarySeedColor)
  const primarySeedColor = parsedSeed !== null ? parsedSeed : base.primarySeedColor
  const schemeVariant = isAppColorSchemeVariant(input?.schemeVariant)
    ? input.schemeVariant
    : base.schemeVariant

  const seen = new Set<number>()
  const customSwatches: number[] = []
  if (Array.isArray(input?.customSwatches)) {
    for (const raw of input.customSwatches) {
      const rgb = parseColorAny(raw)
      if (rgb === null || seen.has(rgb)) continue
      seen.add(rgb)
      customSwatches.push(rgb)
      if (customSwatches.length >= MAX_CUSTOM_SWATCHES) break
    }
  }

  return {
    basePresetId,
    classicPaletteLocked,
    pureBlack,
    primarySeedColor,
    schemeVariant,
    customSwatches,
  }
}

export function appThemeConfigToJsonObject(config: AppThemeConfig): Record<string, unknown> {
  const norm = normalizeAppThemeConfig(config)
  return {
    basePresetId: norm.basePresetId,
    classicPaletteLocked: norm.classicPaletteLocked,
    pureBlack: norm.pureBlack,
    primarySeedColor: rgbToArgbInt32(norm.primarySeedColor),
    schemeVariant: norm.schemeVariant,
    customSwatches: norm.customSwatches.map(rgbToArgbInt32),
  }
}

export function appThemeConfigFromJsonObject(dict: Record<string, unknown>): AppThemeConfig {
  return normalizeAppThemeConfig({
    basePresetId: typeof dict.basePresetId === 'string' ? dict.basePresetId : undefined,
    classicPaletteLocked: typeof dict.classicPaletteLocked === 'boolean' ? dict.classicPaletteLocked : undefined,
    pureBlack: typeof dict.pureBlack === 'boolean' ? dict.pureBlack : undefined,
    primarySeedColor: parseColorAny(dict.primarySeedColor) ?? undefined,
    schemeVariant: isAppColorSchemeVariant(dict.schemeVariant) ? dict.schemeVariant : undefined,
    customSwatches: Array.isArray(dict.customSwatches)
      ? dict.customSwatches.map(parseColorAny).filter((item): item is number => item !== null)
      : undefined,
  })
}

export function serializeAppThemeConfig(config: AppThemeConfig): string {
  return JSON.stringify(appThemeConfigToJsonObject(config))
}

export function parseAppThemeConfigJson(raw?: string | null): AppThemeConfig {
  const trimmed = String(raw || '').trim()
  if (!trimmed) return defaultAppThemeConfig()
  try {
    const parsed = JSON.parse(trimmed)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return defaultAppThemeConfig()
    }
    return appThemeConfigFromJsonObject(parsed as Record<string, unknown>)
  } catch {
    return defaultAppThemeConfig()
  }
}

export function normalizeThemePresetRecord(
  input: Partial<AppThemePresetRecord> & { config: AppThemeConfig },
): AppThemePresetRecord {
  const trimmedName = String(input.name || '').trim()
  const safeName = (trimmedName || '未命名方案').slice(0, 64)
  const id = String(input.id || '').trim() || (
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `preset-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  )
  const updatedAt = typeof input.updatedAt === 'number' && Number.isFinite(input.updatedAt)
    ? Math.trunc(input.updatedAt)
    : Date.now()
  return {
    id,
    name: safeName,
    updatedAt,
    config: normalizeAppThemeConfig(input.config),
  }
}

export function exportStandalonePresetJson(preset: AppThemePresetRecord): string {
  const normalized = normalizeThemePresetRecord(preset)
  return JSON.stringify({
    format: 'pacilread_theme_preset',
    version: 1,
    name: normalized.name,
    updatedAt: normalized.updatedAt,
    config: appThemeConfigToJsonObject(normalized.config),
  }, null, 2)
}

export function importPresetFromJson(raw: string, fallbackName = '导入的主题方案'): AppThemePresetRecord {
  const trimmed = String(raw || '').trim()
  if (!trimmed) throw new Error('无法解析 JSON 内容，请确认格式完整。')

  let root: unknown
  try {
    root = JSON.parse(trimmed)
  } catch {
    throw new Error('无法解析 JSON 内容，请确认格式完整。')
  }
  if (!root || typeof root !== 'object' || Array.isArray(root)) {
    throw new Error('无法解析 JSON 内容，请确认格式完整。')
  }

  const record = root as Record<string, unknown>
  if (typeof record.format === 'string') {
    if (record.format !== 'pacilread_theme_preset') {
      throw new Error('不支持的主题方案格式或版本。')
    }
    if (record.version !== undefined && record.version !== 1) {
      throw new Error('不支持的主题方案格式或版本。')
    }
    if (!record.config || typeof record.config !== 'object' || Array.isArray(record.config)) {
      throw new Error('JSON 中缺少有效的主题配色配置。')
    }
    const name = typeof record.name === 'string' && record.name.trim() ? record.name.trim() : fallbackName
    const updatedAt = typeof record.updatedAt === 'number' && Number.isFinite(record.updatedAt)
      ? Math.trunc(record.updatedAt)
      : Date.now()
    return normalizeThemePresetRecord({
      name,
      updatedAt,
      config: appThemeConfigFromJsonObject(record.config as Record<string, unknown>),
    })
  }

  const knownKeys = [
    'basePresetId',
    'classicPaletteLocked',
    'pureBlack',
    'primarySeedColor',
    'schemeVariant',
    'customSwatches',
  ]
  if (!knownKeys.some(key => key in record)) {
    throw new Error('JSON 中缺少有效的主题配色配置。')
  }

  return normalizeThemePresetRecord({
    name: fallbackName,
    config: appThemeConfigFromJsonObject(record),
  })
}

export function encodeThemePresetList(list: AppThemePresetRecord[]): string {
  const capped = list.slice(0, MAX_THEME_PRESETS).map(item => ({
    id: item.id,
    name: item.name,
    updatedAt: item.updatedAt,
    config: appThemeConfigToJsonObject(item.config),
  }))
  return JSON.stringify(capped)
}

export function decodeThemePresetList(raw?: string | null): AppThemePresetRecord[] {
  const trimmed = String(raw || '').trim()
  if (!trimmed) return []
  try {
    const parsed = JSON.parse(trimmed)
    if (!Array.isArray(parsed)) return []
    const result: AppThemePresetRecord[] = []
    for (const item of parsed.slice(0, MAX_THEME_PRESETS)) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue
      const row = item as Record<string, unknown>
      const configObj = row.config && typeof row.config === 'object' && !Array.isArray(row.config)
        ? appThemeConfigFromJsonObject(row.config as Record<string, unknown>)
        : defaultAppThemeConfig()
      result.push(normalizeThemePresetRecord({
        id: typeof row.id === 'string' ? row.id : undefined,
        name: typeof row.name === 'string' ? row.name : '未命名方案',
        updatedAt: typeof row.updatedAt === 'number' ? row.updatedAt : undefined,
        config: configObj,
      }))
    }
    return result
  } catch {
    return []
  }
}
