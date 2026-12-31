import { app, BrowserWindow } from 'electron'
import { existsSync } from 'fs'
import { createRequire } from 'module'
import { join } from 'path'
import type { PlatformGlassInfo } from '../src/utils/platformGlass'

export interface NativeGlassRect {
  x: number
  y: number
  width: number
  height: number
  cornerRadius?: number
}

interface MacosLiquidGlassAddon {
  isSupported(): boolean
  getStatus(): { supported: boolean; className: string; osVersion: string }
  applyToWindow(
    handleBuffer: Buffer,
    options?: {
      dark?: boolean
      cornerRadius?: number
      style?: 'regular' | 'clear'
      variant?: number
      hasTint?: boolean
      tintR?: number
      tintG?: number
      tintB?: number
      tintA?: number
    }
  ): boolean
  updateAppearance(
    handleBuffer: Buffer,
    options: boolean | {
      dark: boolean
      hasTint?: boolean
      tintR?: number
      tintG?: number
      tintB?: number
      tintA?: number
    }
  ): boolean
  setGlassVisible?(handleBuffer: Buffer, visible: boolean): boolean
  setGlassFrame?(handleBuffer: Buffer, rect: NativeGlassRect | null): boolean
}

function getGlassTintForAppearance(dark: boolean): {
  hasTint: boolean
  tintR: number
  tintG: number
  tintB: number
  tintA: number
} {
  if (dark) {
    return { hasTint: true, tintR: 0.11, tintG: 0.12, tintB: 0.15, tintA: 0.24 }
  }
  return { hasTint: true, tintR: 1.0, tintG: 1.0, tintB: 1.0, tintA: 0.36 }
}

let cachedAddon: MacosLiquidGlassAddon | null | undefined
let nativeLiquidGlassActive = false

function loadMacosGlassAddon(): MacosLiquidGlassAddon | null {
  if (process.platform !== 'darwin') return null
  if (cachedAddon !== undefined) return cachedAddon

  const candidatePaths = [
    join(process.resourcesPath || '', 'app.asar.unpacked', 'dist-electron', 'native', 'macos_liquid_glass.node'),
    join(__dirname, 'native', 'macos_liquid_glass.node'),
    join(app.getAppPath(), 'dist-electron', 'native', 'macos_liquid_glass.node'),
  ]

  const nodeRequire = createRequire(__filename)
  for (const candidate of candidatePaths) {
    try {
      if (!candidate || !existsSync(candidate)) continue
      const loaded = nodeRequire(candidate) as MacosLiquidGlassAddon
      if (loaded && typeof loaded.isSupported === 'function') {
        cachedAddon = loaded
        return cachedAddon
      }
    } catch (error) {
      console.warn(`[macos-glass] failed to load addon from ${candidate}:`, error)
    }
  }

  cachedAddon = null
  return null
}

export function isNativeLiquidGlassSupported(): boolean {
  if (process.platform !== 'darwin') return false
  try {
    return Boolean(loadMacosGlassAddon()?.isSupported())
  } catch {
    return false
  }
}

export function applyNativeLiquidGlass(win: BrowserWindow, dark: boolean): boolean {
  if (process.platform !== 'darwin' || !win || win.isDestroyed()) {
    nativeLiquidGlassActive = false
    return false
  }

  try {
    const addon = loadMacosGlassAddon()
    if (!addon || !addon.isSupported()) {
      nativeLiquidGlassActive = false
      return false
    }
    const handle = win.getNativeWindowHandle()
    const tint = getGlassTintForAppearance(dark)
    const applied = Boolean(addon.applyToWindow(handle, {
      dark,
      style: 'regular',
      cornerRadius: 0,
      ...tint,
    }))
    nativeLiquidGlassActive = applied
    return applied
  } catch (error) {
    console.warn('[macos-glass] applyToWindow failed, falling back to vibrancy:', error)
    nativeLiquidGlassActive = false
    return false
  }
}

export function updateNativeLiquidGlassAppearance(win: BrowserWindow, dark: boolean): boolean {
  if (process.platform !== 'darwin' || !nativeLiquidGlassActive || !win || win.isDestroyed()) {
    return false
  }

  try {
    const addon = loadMacosGlassAddon()
    if (!addon) return false
    const tint = getGlassTintForAppearance(dark)
    return Boolean(addon.updateAppearance(win.getNativeWindowHandle(), { dark, ...tint }))
  } catch {
    return false
  }
}

export function setNativeLiquidGlassFrame(win: BrowserWindow | null, rect: NativeGlassRect | null): boolean {
  if (process.platform !== 'darwin' || !nativeLiquidGlassActive || !win || win.isDestroyed()) {
    return false
  }

  try {
    const addon = loadMacosGlassAddon()
    if (!addon || typeof addon.setGlassFrame !== 'function') return false
    const normalized: NativeGlassRect | null = rect && rect.width >= 1 && rect.height >= 1
      ? {
          x: Math.max(0, Math.round(rect.x)),
          y: Math.max(0, Math.round(rect.y)),
          width: Math.max(0, Math.round(rect.width)),
          height: Math.max(0, Math.round(rect.height)),
          cornerRadius: rect.cornerRadius ?? 0,
        }
      : null
    return Boolean(addon.setGlassFrame(win.getNativeWindowHandle(), normalized))
  } catch {
    return false
  }
}

export function setNativeLiquidGlassVisible(win: BrowserWindow | null, visible: boolean): boolean {
  if (process.platform !== 'darwin' || !nativeLiquidGlassActive || !win || win.isDestroyed()) {
    return false
  }

  try {
    const addon = loadMacosGlassAddon()
    if (!addon || typeof addon.setGlassVisible !== 'function') return false
    const updated = Boolean(addon.setGlassVisible(win.getNativeWindowHandle(), visible))
    if (updated && visible && !win.webContents.isDestroyed()) {
      win.webContents.invalidate()
    }
    return updated
  } catch {
    return false
  }
}

export function getPlatformGlassInfo(): PlatformGlassInfo {
  return {
    platform: process.platform,
    nativeLiquidGlassSupported: isNativeLiquidGlassSupported(),
    nativeLiquidGlassActive,
  }
}
