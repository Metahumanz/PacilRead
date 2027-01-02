import { app, BrowserWindow, Menu, nativeTheme, screen, shell } from 'electron'
import { join } from 'path'
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { is } from '@electron-toolkit/utils'
import { autoUpdater } from 'electron-updater'
import { assertHttpUrl } from './ipcGuards'
import { isPortableBuild } from './runtime'
import {
  applyNativeLiquidGlass,
  isNativeLiquidGlassSupported,
  updateNativeLiquidGlassAppearance,
} from './macosGlass'
import { normalizeWinBackgroundMaterial, type WinBackgroundMaterial } from '../src/utils/platformGlass'

let mainWindow: BrowserWindow | null = null
let nativeThemeListenerAttached = false
let windowControlsVisible = true
const MIN_DISPLAY_REFRESH_RATE = 24
const MAX_DISPLAY_REFRESH_RATE = 360
const DEFAULT_DISPLAY_REFRESH_RATE = 60

function iconPath(classic: boolean): string {
  const name = classic ? 'icon-classic.png' : 'icon.png'
  return is.dev ? join(app.getAppPath(), 'public', name) : join(__dirname, '../dist', name)
}

function iconPreference(): string {
  return join(app.getPath('userData'), 'window-icon.txt')
}

export function usesClassicIcon(): boolean {
  try {
    return readFileSync(iconPreference(), 'utf8') === 'classic'
  } catch {
    return false
  }
}

export function setClassicIcon(classic: unknown): void {
  if (typeof classic !== 'boolean' || !mainWindow || mainWindow.isDestroyed()) {
    throw new Error('Invalid window icon request')
  }
  const win = mainWindow
  const apply = (path: string) => {
    if (process.platform === 'darwin') app.dock?.setIcon(path)
    else win.setIcon(path)
  }
  const previous = usesClassicIcon()
  apply(iconPath(classic))
  try {
    writeFileSync(iconPreference(), classic ? 'classic' : 'blue')
  } catch (error) {
    apply(iconPath(previous))
    throw error
  }
}

export function getMainWindow(): BrowserWindow | null {
  return mainWindow
}

export function setWindowControlsVisible(visible: boolean): boolean {
  windowControlsVisible = Boolean(visible)
  if (process.platform === 'darwin' && mainWindow && !mainWindow.isDestroyed()) {
    try {
      if (!mainWindow.isFullScreen()) {
        mainWindow.setWindowButtonVisibility(windowControlsVisible)
      }
    } catch (error) {
      console.warn('[Window] setWindowButtonVisibility failed:', error)
    }
  }
  return windowControlsVisible
}

// ---- Window bounds persistence ----
const boundsFile = join(app.getPath('userData'), 'window-bounds.json')
function loadBounds(): Electron.Rectangle | null {
  try { if (existsSync(boundsFile)) return JSON.parse(readFileSync(boundsFile, 'utf8')) } catch {}
  return null
}
export function saveBounds(): void {
  if (!mainWindow) return
  try {
    const b = mainWindow.isMaximized() ? mainWindow.getNormalBounds() : mainWindow.getBounds()
    writeFileSync(boundsFile, JSON.stringify(b))
  } catch {}
}

let lastDisplayRefreshRate = 0

function normalizeDisplayRefreshRate(value: unknown): number {
  const hz = Number(value)
  if (!Number.isFinite(hz) || hz < MIN_DISPLAY_REFRESH_RATE || hz > MAX_DISPLAY_REFRESH_RATE) {
    return DEFAULT_DISPLAY_REFRESH_RATE
  }
  return Math.round(hz)
}

export function getCurrentDisplayRefreshRate(): number {
  try {
    const display = mainWindow && !mainWindow.isDestroyed()
      ? screen.getDisplayMatching(mainWindow.getBounds())
      : screen.getPrimaryDisplay()
    return normalizeDisplayRefreshRate(display.displayFrequency)
  } catch {
    return DEFAULT_DISPLAY_REFRESH_RATE
  }
}

export function notifyDisplayRefreshRate(force = false): void {
  if (!mainWindow || mainWindow.isDestroyed()) return
  const hz = getCurrentDisplayRefreshRate()
  if (!force && Math.abs(hz - lastDisplayRefreshRate) < 1) return
  lastDisplayRefreshRate = hz
  mainWindow.webContents.send('win:displayRefreshRateChanged', hz)
}

function saveBoundsAndNotifyDisplay(): void {
  saveBounds()
  notifyDisplayRefreshRate()
}

// ---- Migrate data from old EleWinReader installation ----
function migrateOldData(): void {
  const newUserData = app.getPath('userData')
  const newBoundsPath = join(newUserData, 'window-bounds.json')
  if (existsSync(newBoundsPath)) return

  const parentDir = join(newUserData, '..')
  const oldNames = ['EleWinReader', 'ele-win-reader']
  let oldUserData: string | null = null
  for (const name of oldNames) {
    const candidate = join(parentDir, name)
    if (existsSync(join(candidate, 'window-bounds.json'))) {
      oldUserData = candidate
      break
    }
  }
  if (!oldUserData) return

  console.log(`[Migration] Found old data at: ${oldUserData}`)
  try {
    // Ensure new directory exists
    if (!existsSync(newUserData)) mkdirSync(newUserData, { recursive: true })
    const src = join(oldUserData, 'window-bounds.json')
    const dst = join(newUserData, 'window-bounds.json')
    if (existsSync(src) && !existsSync(dst)) {
      copyFileSync(src, dst)
      console.log('[Migration] Copied: window-bounds.json')
    }
    console.log('[Migration] Data migration completed successfully')
  } catch (e) {
    console.error('[Migration] Failed to migrate old data:', e)
  }
}

// ---- Auto updater setup ----
export function setupAutoUpdater(): void {
  if (isPortableBuild()) return
  autoUpdater.autoDownload = false
  autoUpdater.autoInstallOnAppQuit = process.platform !== 'darwin'
  autoUpdater.on('checking-for-update', () => {
    mainWindow?.webContents.send('updater:status', { status: 'checking' })
  })
  autoUpdater.on('update-available', (info) => {
    mainWindow?.webContents.send('updater:status', { status: 'available', version: info.version })
  })
  autoUpdater.on('update-not-available', () => {
    mainWindow?.webContents.send('updater:status', { status: 'up-to-date' })
  })
  autoUpdater.on('download-progress', (progress) => {
    mainWindow?.webContents.send('updater:status', { status: 'downloading', percent: Math.round(progress.percent) })
  })
  autoUpdater.on('update-downloaded', () => {
    mainWindow?.webContents.send('updater:status', { status: 'downloaded' })
  })
  autoUpdater.on('error', (err) => {
    mainWindow?.webContents.send('updater:status', { status: 'error', message: String(err) })
  })
}

function readPersistedWinBackgroundMaterial(): WinBackgroundMaterial {
  try {
    const settingsPath = join(app.getPath('userData'), 'data', 'settings.json')
    if (!existsSync(settingsPath)) return 'mica'
    const raw = JSON.parse(readFileSync(settingsPath, 'utf8'))
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      return normalizeWinBackgroundMaterial((raw as Record<string, unknown>).win_background_material)
    }
  } catch {}
  return 'mica'
}

function readPersistedAppThemeMode(): 'system' | 'light' | 'dark' {
  try {
    const settingsPath = join(app.getPath('userData'), 'data', 'settings.json')
    if (!existsSync(settingsPath)) return 'system'
    const raw = JSON.parse(readFileSync(settingsPath, 'utf8'))
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      const mode = (raw as Record<string, unknown>).app_theme_mode
      if (mode === 'light' || mode === 'dark' || mode === 'system') return mode
    }
  } catch {}
  return 'system'
}

export function setWinBackgroundMaterial(material: unknown): WinBackgroundMaterial {
  const normalized = normalizeWinBackgroundMaterial(material)
  if (process.platform === 'win32' && mainWindow && !mainWindow.isDestroyed()) {
    try {
      mainWindow.setBackgroundMaterial(normalized)
    } catch (error) {
      console.warn('[Window] setBackgroundMaterial failed:', error)
    }
  }
  return normalized
}

export function setNativeThemeSource(mode: unknown): void {
  if (mode === 'system' || mode === 'light' || mode === 'dark') {
    nativeTheme.themeSource = mode
  }
}

function sendMenuAction(action: string): void {
  if (!mainWindow || mainWindow.isDestroyed()) return
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.focus()
  mainWindow.webContents.send('app:menuAction', action)
}

export function setupApplicationMenu(): void {
  if (process.platform !== 'darwin') return
  const template: Electron.MenuItemConstructorOptions[] = [
    {
      label: app.name,
      submenu: [
        { role: 'about', label: '关于 PacilRead' },
        { type: 'separator' },
        {
          label: '偏好设置…',
          accelerator: 'CmdOrCtrl+,',
          click: () => sendMenuAction('open-settings'),
        },
        { type: 'separator' },
        { role: 'services', label: '服务' },
        { type: 'separator' },
        { role: 'hide', label: '隐藏 PacilRead' },
        { role: 'hideOthers', label: '隐藏其他' },
        { role: 'unhide', label: '全部显示' },
        { type: 'separator' },
        { role: 'quit', label: '退出 PacilRead' },
      ],
    },
    {
      label: '文件',
      submenu: [
        {
          label: '导入书籍…',
          accelerator: 'CmdOrCtrl+O',
          click: () => sendMenuAction('import-book'),
        },
        {
          label: '导入文件夹…',
          accelerator: 'CmdOrCtrl+Shift+O',
          click: () => sendMenuAction('import-folder'),
        },
        { type: 'separator' },
        { role: 'close', label: '关闭窗口' },
      ],
    },
    {
      label: '编辑',
      submenu: [
        { role: 'undo', label: '撤销' },
        { role: 'redo', label: '重做' },
        { type: 'separator' },
        { role: 'cut', label: '剪切' },
        { role: 'copy', label: '拷贝' },
        { role: 'paste', label: '粘贴' },
        { role: 'selectAll', label: '全选' },
        { type: 'separator' },
        {
          label: '查找…',
          accelerator: 'CmdOrCtrl+F',
          click: () => sendMenuAction('focus-search'),
        },
      ],
    },
    {
      label: '视图',
      submenu: [
        {
          label: '切换侧边栏',
          accelerator: 'CmdOrCtrl+\\',
          click: () => sendMenuAction('toggle-sidebar'),
        },
        { type: 'separator' },
        ...(is.dev
          ? [
              { role: 'reload' as const, label: '重新加载' },
              { role: 'toggleDevTools' as const, label: '开发者工具' },
              { type: 'separator' as const },
            ]
          : []),
        { role: 'togglefullscreen', label: '进入全屏' },
      ],
    },
    {
      label: '窗口',
      submenu: [
        { role: 'minimize', label: '最小化' },
        { role: 'zoom', label: '缩放' },
        { type: 'separator' },
        { role: 'front', label: '前置全部窗口' },
      ],
    },
  ]
  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

export function createWindow(): void {
  migrateOldData()
  let saved = loadBounds()
  // Requirement 2: validate saved bounds against available screens
  if (saved) {
    const displays = screen.getAllDisplays()
    const target = displays.find(d => {
      const b = d.bounds
      return saved!.x >= b.x - 50 && saved!.x < b.x + b.width &&
             saved!.y >= b.y - 50 && saved!.y < b.y + b.height
    })
    if (!target) {
      const primary = screen.getPrimaryDisplay()
      const wa = primary.workArea
      const pw = Math.round(wa.width * 0.8)
      const ph = Math.round(wa.height * 0.8)
      saved = {
        x: wa.x + Math.round((wa.width - pw) / 2),
        y: wa.y + Math.round((wa.height - ph) / 2),
        width: pw, height: ph
      }
    } else {
      // Clamp size to not exceed the target screen's work area
      const wa = target.workArea
      saved.width = Math.min(saved.width, wa.width)
      saved.height = Math.min(saved.height, wa.height)
      // Clamp position so the window doesn't overflow
      if (saved.x + saved.width > wa.x + wa.width) saved.x = wa.x + wa.width - saved.width
      if (saved.y + saved.height > wa.y + wa.height) saved.y = wa.y + wa.height - saved.height
      if (saved.x < wa.x) saved.x = wa.x
      if (saved.y < wa.y) saved.y = wa.y
    }
  }
  const windowIcon = iconPath(usesClassicIcon())
  if (process.platform === 'darwin') app.dock?.setIcon(windowIcon)

  const isMac = process.platform === 'darwin'
  const isWin = process.platform === 'win32'
  const isOffscreenQa = process.env.PACILREAD_QA_OFFSCREEN === '1'
  windowControlsVisible = true
  if (isMac) {
    setNativeThemeSource(readPersistedAppThemeMode())
  }
  const wantsNativeGlass = isMac && !isOffscreenQa && isNativeLiquidGlassSupported()

  mainWindow = new BrowserWindow({
    width: saved?.width || 1200,
    height: saved?.height || 800,
    x: saved?.x,
    y: saved?.y,
    minWidth: 300,
    minHeight: 300,
    show: !isOffscreenQa,
    focusable: !isOffscreenQa,
    autoHideMenuBar: !isMac,
    titleBarStyle: isMac ? 'hiddenInset' : 'hidden',
    ...(isMac
      ? wantsNativeGlass
        ? {
            trafficLightPosition: { x: 16, y: 17 },
            transparent: true,
          }
        : {
            trafficLightPosition: { x: 16, y: 17 },
            vibrancy: isOffscreenQa ? undefined : ('under-window' as const),
            visualEffectState: 'followWindow' as const,
          }
      : {}),
    icon: windowIcon,
    backgroundMaterial: isWin ? readPersistedWinBackgroundMaterial() : 'none',
    webPreferences: {
      preload: join(__dirname, 'preload.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
      ...(isOffscreenQa ? { offscreen: true } : {}),
    }
  })

  if (wantsNativeGlass) {
    const applied = applyNativeLiquidGlass(mainWindow, nativeTheme.shouldUseDarkColors)
    if (!applied) {
      mainWindow.setVibrancy('under-window')
    }
  }

  if (!nativeThemeListenerAttached) {
    nativeThemeListenerAttached = true
    nativeTheme.on('updated', () => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        updateNativeLiquidGlassAppearance(mainWindow, nativeTheme.shouldUseDarkColors)
      }
    })
  }
  // mainWindow.on('ready-to-show', () => mainWindow?.show())
  mainWindow.on('resize', saveBoundsAndNotifyDisplay)
  mainWindow.on('move', saveBoundsAndNotifyDisplay)
  mainWindow.on('close', saveBounds)
  mainWindow.on('closed', () => { mainWindow = null })
  mainWindow.webContents.on('did-finish-load', () => notifyDisplayRefreshRate(true))
  mainWindow.webContents.once('did-finish-load', () => {
    if (wantsNativeGlass && mainWindow && !mainWindow.isDestroyed()) {
      applyNativeLiquidGlass(mainWindow, nativeTheme.shouldUseDarkColors)
      if (!mainWindow.isFullScreen()) {
        mainWindow.setWindowButtonVisibility(windowControlsVisible)
      }
    }
  })
  
  // Send window state to renderer for custom window controls
  mainWindow.on('maximize', () => mainWindow?.webContents.send('win:isMaximized', true))
  mainWindow.on('unmaximize', () => mainWindow?.webContents.send('win:isMaximized', false))
  mainWindow.on('restore', () => mainWindow?.webContents.send('win:isMaximized', false))
  mainWindow.on('enter-full-screen', () => mainWindow?.webContents.send('win:isFullScreen', true))
  mainWindow.on('leave-full-screen', () => {
    mainWindow?.webContents.send('win:isFullScreen', false)
    if (process.platform === 'darwin') {
      setTimeout(() => {
        if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.isFullScreen()) {
          mainWindow.setWindowButtonVisibility(windowControlsVisible)
        }
      }, 0)
    }
  })
  mainWindow.webContents.setWindowOpenHandler((details) => {
    try {
      shell.openExternal(assertHttpUrl(details.url, '外部链接'))
    } catch (error) {
      console.warn('[Security] Blocked external link:', details.url, error)
    }
    return { action: 'deny' }
  })
  if (is.dev && process.env['VITE_DEV_SERVER_URL']) {
    mainWindow.loadURL(process.env['VITE_DEV_SERVER_URL'])
  } else if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../dist/index.html'))
  }
}
