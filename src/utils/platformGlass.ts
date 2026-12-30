export type WinBackgroundMaterial = 'mica' | 'tabbed' | 'acrylic' | 'none'
export type AppFloatingGlassMode = 'acrylic' | 'liquid' | 'off'

export interface PlatformGlassInfo {
  platform: string
  nativeLiquidGlassSupported: boolean
  nativeLiquidGlassActive: boolean
}

export function normalizeWinBackgroundMaterial(value: unknown): WinBackgroundMaterial {
  if (value === 'mica' || value === 'tabbed' || value === 'acrylic' || value === 'none') {
    return value
  }
  return 'mica'
}

export function normalizeFloatingGlassMode(value: unknown): AppFloatingGlassMode | null {
  if (value === 'acrylic' || value === 'liquid' || value === 'off') {
    return value
  }
  return null
}

export function resolveDefaultFloatingGlassMode(platform: string): AppFloatingGlassMode {
  return platform === 'mac' || platform === 'darwin' ? 'liquid' : 'acrylic'
}
