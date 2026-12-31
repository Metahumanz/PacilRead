import { app, BrowserWindow } from 'electron'
import { existsSync } from 'fs'
import { createRequire } from 'module'
import { join } from 'path'
import type { PlatformGlassInfo } from '../src/utils/platformGlass'

interface MacosLiquidGlassAddon {
  isSupported(): boolean
  getStatus(): { supported: boolean; className: string; osVersion: string }
  applyToWindow(
    handleBuffer: Buffer,
    options?: { dark?: boolean; cornerRadius?: number; style?: 'regular' | 'clear'; variant?: number }
  ): boolean
  updateAppearance(handleBuffer: Buffer, dark: boolean): boolean
  setGlassVisible?(handleBuffer: Buffer, visible: boolean): boolean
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
    const applied = Boolean(addon.applyToWindow(handle, { dark, style: 'regular', cornerRadius: 0, variant: 16 }))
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
    return Boolean(addon.updateAppearance(win.getNativeWindowHandle(), dark))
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
