import {
  DEFAULT_SEED_COLOR,
  formatColorHex,
  normalizeAppThemeConfig,
  type AppColorSchemeVariant,
  type AppThemeConfig,
} from './appThemeConfig'

export interface AppColorSwatch {
  rgb: number
  name: string
}

export interface HSLColor {
  h: number
  s: number
  l: number
}

export interface AppThemePalette {
  background: number
  surface: number
  surfaceSecondary: number
  backdropTop: number
  backdropBottom: number
  text: number
  secondaryText: number
  mutedText: number
  accent: number
  accentTint: number
  border: number
  borderAlpha?: number
  sidebar: number
}

export const BUILT_IN_SWATCHES: AppColorSwatch[] = [
  { rgb: 0x1b61c9, name: '云蓝' },
  { rgb: 0x5e6ad2, name: '极夜靛紫' },
  { rgb: 0x0a84ff, name: '晴空蓝' },
  { rgb: 0x00897b, name: '青碧' },
  { rgb: 0x2e7d32, name: '森翠' },
  { rgb: 0xd97706, name: '琥珀金' },
  { rgb: 0xea580c, name: '珊瑚橙' },
  { rgb: 0xdc2626, name: '绯红' },
  { rgb: 0xc026d3, name: '蔷薇洋红' },
  { rgb: 0x7c3aed, name: '丁香紫' },
  { rgb: 0x475569, name: '石墨灰' },
  { rgb: 0x7c5a43, name: '暖褐纸墨' },
]

const CLASSIC_BASE_PALETTES: Record<string, { text: number; secondaryText: number; mutedText: number; accent: number; accentTint: number }> = {
  yemu: {
    text: 0xfdfcfc,
    secondaryText: 0xc2bebe,
    mutedText: 0x9a9898,
    accent: 0x007aff,
    accentTint: 0x1b2d45,
  },
  jiye: {
    text: 0xf7f8f8,
    secondaryText: 0xd0d6e0,
    mutedText: 0x8a8f98,
    accent: 0x5e6ad2,
    accentTint: 0x1f2238,
  },
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

export function rgbToHsl(rgb: number): HSLColor {
  const safe = rgb & 0xffffff
  const r = ((safe >> 16) & 255) / 255
  const g = ((safe >> 8) & 255) / 255
  const b = (safe & 255) / 255
  const maxC = Math.max(r, g, b)
  const minC = Math.min(r, g, b)
  const delta = maxC - minC
  const l = (maxC + minC) / 2

  if (delta <= 1e-6) {
    return { h: 0, s: 0, l }
  }
  const s = delta / (1 - Math.abs(2 * l - 1))
  let h = 0
  if (maxC === r) {
    h = 60 * (((g - b) / delta) % 6)
  } else if (maxC === g) {
    h = 60 * ((b - r) / delta + 2)
  } else {
    h = 60 * ((r - g) / delta + 4)
  }
  if (h < 0) h += 360
  return { h, s: clamp(s, 0, 1), l: clamp(l, 0, 1) }
}

export function hslToRgb(hsl: HSLColor): number {
  const h = ((hsl.h % 360) + 360) % 360
  const s = clamp(hsl.s, 0, 1)
  const l = clamp(hsl.l, 0, 1)
  const c = (1 - Math.abs(2 * l - 1)) * s
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = l - c / 2

  let rp = 0
  let gp = 0
  let bp = 0
  if (h < 60) [rp, gp, bp] = [c, x, 0]
  else if (h < 120) [rp, gp, bp] = [x, c, 0]
  else if (h < 180) [rp, gp, bp] = [0, c, x]
  else if (h < 240) [rp, gp, bp] = [0, x, c]
  else if (h < 300) [rp, gp, bp] = [x, 0, c]
  else [rp, gp, bp] = [c, 0, x]

  const r = clamp(Math.round((rp + m) * 255), 0, 255)
  const g = clamp(Math.round((gp + m) * 255), 0, 255)
  const b = clamp(Math.round((bp + m) * 255), 0, 255)
  return (r << 16) | (g << 8) | b
}

function linearize(channel: number): number {
  return channel <= 0.03928 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4)
}

export function relativeLuminance(rgb: number): number {
  const safe = rgb & 0xffffff
  const r = linearize(((safe >> 16) & 255) / 255)
  const g = linearize(((safe >> 8) & 255) / 255)
  const b = linearize((safe & 255) / 255)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrastRatio(a: number, b: number): number {
  const l1 = relativeLuminance(a)
  const l2 = relativeLuminance(b)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return (lighter + 0.05) / (darker + 0.05)
}

export function blendRgb(from: number, to: number, ratio: number): number {
  const t = clamp(ratio, 0, 1)
  const r1 = (from >> 16) & 255
  const g1 = (from >> 8) & 255
  const b1 = from & 255
  const r2 = (to >> 16) & 255
  const g2 = (to >> 8) & 255
  const b2 = to & 255
  const r = clamp(Math.round(r1 + (r2 - r1) * t), 0, 255)
  const g = clamp(Math.round(g1 + (g2 - g1) * t), 0, 255)
  const b = clamp(Math.round(b1 + (b2 - b1) * t), 0, 255)
  return (r << 16) | (g << 8) | b
}

export function ensureContrast(foreground: number, background: number, minRatio: number): number {
  const fg = foreground & 0xffffff
  const bg = background & 0xffffff
  if (contrastRatio(fg, bg) >= minRatio) return fg

  const hsl = rgbToHsl(fg)
  const bgIsDark = relativeLuminance(bg) < 0.45
  const step = bgIsDark ? 0.025 : -0.025
  for (let i = 0; i < 45; i++) {
    hsl.l = clamp(hsl.l + step, 0, 1)
    const candidate = hslToRgb(hsl)
    if (contrastRatio(candidate, bg) >= minRatio) return candidate
    if (hsl.l <= 0 || hsl.l >= 1) break
  }
  return bgIsDark ? 0xf7f8fa : 0x111318
}

export function extractSeedFromReaderPalette(backgroundRgb: number, inkRgb: number): number {
  const bgHsl = rgbToHsl(backgroundRgb & 0xffffff)
  const inkHsl = rgbToHsl(inkRgb & 0xffffff)
  if (bgHsl.s < 0.14 && inkHsl.s < 0.14) {
    return DEFAULT_SEED_COLOR
  }
  const chosen = inkHsl.s >= bgHsl.s ? inkHsl : bgHsl
  return hslToRgb({
    h: chosen.h,
    s: clamp(Math.max(chosen.s, 0.45), 0.35, 0.78),
    l: clamp(chosen.l, 0.38, 0.52),
  })
}

interface VariantProfile {
  accentSatScale: number
  accentSatFloor: number
  accentSatCap: number
  neutralSat: number
  tintSat: number
  companionHueShift: number
}

function profileForVariant(variant: AppColorSchemeVariant, seedSat: number): VariantProfile {
  switch (variant) {
    case 'vibrant':
      return { accentSatScale: 1.15, accentSatFloor: 0.72, accentSatCap: 0.92, neutralSat: 0.14, tintSat: 0.58, companionHueShift: 0 }
    case 'tonal':
      return { accentSatScale: 0.92, accentSatFloor: 0.48, accentSatCap: 0.76, neutralSat: 0.1, tintSat: 0.4, companionHueShift: 0 }
    case 'fidelity':
      return {
        accentSatScale: 1.0,
        accentSatFloor: Math.min(seedSat, 0.95),
        accentSatCap: Math.min(Math.max(seedSat, 0.1), 0.95),
        neutralSat: Math.min(seedSat * 0.18, 0.14),
        tintSat: Math.min(seedSat * 0.55, 0.55),
        companionHueShift: 0,
      }
    case 'expressive':
      return { accentSatScale: 1.1, accentSatFloor: 0.66, accentSatCap: 0.88, neutralSat: 0.13, tintSat: 0.52, companionHueShift: 35 }
    case 'content':
      return { accentSatScale: 0.85, accentSatFloor: 0.42, accentSatCap: 0.68, neutralSat: 0.08, tintSat: 0.3, companionHueShift: -8 }
    case 'neutral':
      return { accentSatScale: 0.55, accentSatFloor: 0.22, accentSatCap: 0.42, neutralSat: 0.05, tintSat: 0.18, companionHueShift: 0 }
    case 'monochrome':
      return { accentSatScale: 0, accentSatFloor: 0, accentSatCap: 0, neutralSat: 0, tintSat: 0, companionHueShift: 0 }
  }
}

export function generateDynamicPalette(options: {
  seed: number
  variant: AppColorSchemeVariant
  isDark: boolean
  pureBlack: boolean
}): AppThemePalette {
  const { seed, variant, isDark, pureBlack } = options
  const seedHsl = rgbToHsl(seed & 0xffffff)
  const p = profileForVariant(variant, seedHsl.s)
  const hue = seedHsl.h
  const companionHue = (((hue + p.companionHueShift) % 360) + 360) % 360
  const satFloor = Math.min(p.accentSatFloor, p.accentSatCap)
  const satCap = Math.max(p.accentSatFloor, p.accentSatCap)
  const accentSat = variant === 'monochrome'
    ? 0
    : clamp(seedHsl.s * p.accentSatScale, satFloor, satCap)

  if (!isDark) {
    const background = hslToRgb({ h: hue, s: p.neutralSat * 1.1, l: 0.955 })
    const surface = hslToRgb({ h: hue, s: p.neutralSat * 0.25, l: 0.995 })
    const surfaceSecondary = hslToRgb({ h: hue, s: p.neutralSat * 1.35, l: 0.925 })
    const backdropTop = hslToRgb({ h: hue, s: p.neutralSat * 1.15, l: 0.962 })
    const backdropBottom = hslToRgb({ h: companionHue, s: p.neutralSat * 1.55, l: 0.935 })
    const sidebar = hslToRgb({ h: hue, s: p.neutralSat * 1.05, l: 0.958 })
    const border = hslToRgb({ h: hue, s: p.neutralSat * 1.25, l: 0.865 })

    const rawAccent = variant === 'monochrome'
      ? 0x1e2024
      : hslToRgb({ h: hue, s: accentSat, l: 0.44 })
    const accentTint = variant === 'monochrome'
      ? 0xe6e7ea
      : hslToRgb({ h: companionHue, s: p.tintSat, l: 0.925 })

    const rawText = hslToRgb({ h: hue, s: p.neutralSat * 1.2, l: 0.115 })
    const rawSecondary = hslToRgb({ h: hue, s: p.neutralSat * 0.95, l: 0.37 })
    const rawMuted = hslToRgb({ h: hue, s: p.neutralSat * 0.65, l: 0.5 })

    const text = ensureContrast(ensureContrast(rawText, background, 7.0), surface, 7.0)
    const secondaryText = ensureContrast(rawSecondary, surface, 4.5)
    const mutedText = ensureContrast(rawMuted, surface, 3.0)
    const accent = ensureContrast(ensureContrast(rawAccent, surface, 3.4), accentTint, 3.4)

    return {
      background,
      surface,
      surfaceSecondary,
      backdropTop,
      backdropBottom,
      text,
      secondaryText,
      mutedText,
      accent,
      accentTint,
      border,
      borderAlpha: 0.85,
      sidebar,
    }
  }

  const background = pureBlack ? 0x000000 : hslToRgb({ h: hue, s: p.neutralSat * 1.2, l: 0.085 })
  const backdropTop = pureBlack ? 0x000000 : background
  const backdropBottom = pureBlack
    ? hslToRgb({ h: companionHue, s: p.neutralSat * 0.8, l: 0.025 })
    : hslToRgb({ h: companionHue, s: p.neutralSat * 1.3, l: 0.105 })
  const sidebar = pureBlack
    ? hslToRgb({ h: hue, s: p.neutralSat * 0.8, l: 0.048 })
    : hslToRgb({ h: hue, s: p.neutralSat * 1.15, l: 0.105 })
  const surface = pureBlack
    ? hslToRgb({ h: hue, s: p.neutralSat * 0.9, l: 0.078 })
    : hslToRgb({ h: hue, s: p.neutralSat * 1.15, l: 0.145 })
  const surfaceSecondary = pureBlack
    ? hslToRgb({ h: hue, s: p.neutralSat * 0.95, l: 0.118 })
    : hslToRgb({ h: hue, s: p.neutralSat * 1.15, l: 0.185 })
  const border = 0xffffff
  const borderAlpha = pureBlack ? 0.13 : 0.14

  const rawAccent = variant === 'monochrome'
    ? 0xe8eaed
    : hslToRgb({ h: hue, s: Math.min(accentSat * 1.05, 0.92), l: 0.68 })
  const accentTint = variant === 'monochrome'
    ? 0x24262b
    : hslToRgb({ h: companionHue, s: p.tintSat * 0.85, l: pureBlack ? 0.16 : 0.21 })

  const rawText = hslToRgb({ h: hue, s: p.neutralSat * 0.45, l: 0.945 })
  const rawSecondary = hslToRgb({ h: hue, s: p.neutralSat * 0.6, l: 0.68 })
  const rawMuted = hslToRgb({ h: hue, s: p.neutralSat * 0.5, l: 0.53 })

  const text = ensureContrast(ensureContrast(rawText, background, 7.0), surface, 7.0)
  const secondaryText = ensureContrast(rawSecondary, surface, 4.5)
  const mutedText = ensureContrast(rawMuted, surface, 3.0)
  const accent = ensureContrast(ensureContrast(rawAccent, surface, 3.4), accentTint, 3.4)

  return {
    background,
    surface,
    surfaceSecondary,
    backdropTop,
    backdropBottom,
    text,
    secondaryText,
    mutedText,
    accent,
    accentTint,
    border,
    borderAlpha,
    sidebar,
  }
}

export function resolveDynamicPalette(options: {
  config: AppThemeConfig
  isDark: boolean
  darkStyle: string
}): AppThemePalette | null {
  const norm = normalizeAppThemeConfig(options.config)
  if (norm.classicPaletteLocked && !(options.isDark && norm.pureBlack)) {
    return null
  }
  if (norm.classicPaletteLocked && options.isDark && norm.pureBlack) {
    const base = CLASSIC_BASE_PALETTES[options.darkStyle] || CLASSIC_BASE_PALETTES.yemu
    const bg = 0x000000
    const surface = 0x111215
    const surfaceSecondary = 0x191b1f
    return {
      background: bg,
      surface,
      surfaceSecondary,
      backdropTop: bg,
      backdropBottom: 0x060708,
      text: ensureContrast(base.text, surface, 7.0),
      secondaryText: ensureContrast(base.secondaryText, surface, 4.5),
      mutedText: ensureContrast(base.mutedText, surface, 3.0),
      accent: ensureContrast(base.accent, surface, 3.4),
      accentTint: base.accentTint,
      border: 0xffffff,
      borderAlpha: 0.13,
      sidebar: 0x0a0b0d,
    }
  }

  return generateDynamicPalette({
    seed: norm.primarySeedColor,
    variant: norm.schemeVariant,
    isDark: options.isDark,
    pureBlack: options.isDark && norm.pureBlack,
  })
}

function rgbTuple(rgb: number): string {
  const safe = rgb & 0xffffff
  return `${(safe >> 16) & 255}, ${(safe >> 8) & 255}, ${safe & 255}`
}

function rgbaColor(rgb: number, alpha: number): string {
  return `rgba(${rgbTuple(rgb)}, ${alpha.toFixed(2)})`
}

export function paletteToCssVarMap(palette: AppThemePalette, isDark: boolean): Record<string, string> {
  const raised = isDark ? blendRgb(palette.surface, 0xffffff, 0.05) : blendRgb(palette.surface, 0xffffff, 0.65)
  const accentHover = isDark
    ? blendRgb(palette.accent, 0xffffff, 0.18)
    : blendRgb(palette.accent, 0x000000, 0.14)
  const onPrimary = contrastRatio(0xffffff, palette.accent) >= contrastRatio(0x111318, palette.accent)
    ? '#ffffff'
    : '#111318'
  const borderAlpha = palette.borderAlpha ?? (isDark ? 0.14 : 0.72)
  const borderStrongAlpha = clamp(borderAlpha + (isDark ? 0.12 : 0.2), 0.18, 0.98)

  return {
    '--app-bg': formatColorHex(palette.background),
    '--app-backdrop-top': formatColorHex(palette.backdropTop),
    '--app-backdrop-bottom': formatColorHex(palette.backdropBottom),
    '--app-surface': formatColorHex(palette.surface),
    '--app-surface-secondary': formatColorHex(palette.surfaceSecondary),
    '--app-surface-raised': formatColorHex(raised),
    '--app-card': `rgba(${rgbTuple(palette.surface)}, var(--app-glass-opacity, 0.84))`,
    '--app-card-strong': `rgba(${rgbTuple(raised)}, var(--app-glass-opacity, 0.92))`,
    '--app-text': formatColorHex(palette.text),
    '--app-text-secondary': formatColorHex(palette.secondaryText),
    '--app-text-muted': formatColorHex(palette.mutedText),
    '--app-text-on-primary': onPrimary,
    '--app-accent': formatColorHex(palette.accent),
    '--app-accent-hover': formatColorHex(accentHover),
    '--app-accent-soft': rgbaColor(palette.accent, isDark ? 0.18 : 0.12),
    '--app-border': rgbaColor(palette.border, borderAlpha),
    '--app-border-strong': rgbaColor(palette.border, borderStrongAlpha),
    '--app-glass-rgb': rgbTuple(palette.sidebar),
    '--app-glass-strong-rgb': rgbTuple(raised),
    '--app-glass-stroke': rgbaColor(palette.border, isDark ? 0.12 : 0.52),
  }
}

export const DYNAMIC_CSS_VAR_KEYS = [
  '--app-bg',
  '--app-backdrop-top',
  '--app-backdrop-bottom',
  '--app-surface',
  '--app-surface-secondary',
  '--app-surface-raised',
  '--app-card',
  '--app-card-strong',
  '--app-text',
  '--app-text-secondary',
  '--app-text-muted',
  '--app-text-on-primary',
  '--app-accent',
  '--app-accent-hover',
  '--app-accent-soft',
  '--app-border',
  '--app-border-strong',
  '--app-glass-rgb',
  '--app-glass-strong-rgb',
  '--app-glass-stroke',
] as const
