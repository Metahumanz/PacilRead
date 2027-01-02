import { createApp, h, nextTick } from 'vue'
import { saveSetting, useSettings } from './useSettings'
import { useDataStore } from './useDataStore'
import {
  DEFAULT_DESKTOP_SETTINGS_DIR,
  buildBasicAuth,
  buildPacilReadBaseUrl,
  extractHrefValues,
  fileUrlToLocalPath,
  isLocalFileUrl,
  localPathToFileUrl,
  sanitizeRemoteFileName,
  sanitizeWebdavDirectorySegment,
} from '../utils/webdav'
import { SETTING_KEYS_BY_SCOPE } from '../utils/settingsSchema'
import {
  buildAnnualReadingReport,
  buildAnnualReportHtml,
  buildReadingCalendarRecentDays,
  buildReadingHabitInsights,
  buildReadingPeriodReport,
  buildReadingPeriodReportHtml,
  buildReadingReportRange,
  buildReadingCalendar,
  calculateLongestStreak,
  calculateReadingSpeed,
  estimateBookProgressChars,
  estimateFinishTime,
  isAtLatestReadingPeriod,
  shiftReadingAnchorDate,
  type AnnualReadingReport,
  type AnnualReportMetricKey,
  type EstimatedFinish,
  type ReadingHabitInsights,
  type ReadingPeriodReport,
  type ReadingReportPeriod,
  type ReadingCalendarDay,
  type ReadingSpeedStats,
  type ReportColorTheme,
  type ReportTemplateStyle,
  type MonthlyReportRangeMode,
  type WeeklyReportRangeMode,
  type YearlyReportRangeMode,
} from '../utils/readingInsights'

export {
  buildPacilReadBaseUrl,
  extractHrefValues,
  sanitizeWebdavDirectorySegment,
} from '../utils/webdav'

export {
  buildReadingReportRange,
  isAtLatestReadingPeriod,
  shiftReadingAnchorDate,
  type ReadingHabitInsights,
  type ReportColorTheme,
  type ReportTemplateStyle,
}

export type ReadingStatsPeriod = 'today' | 'week' | 'month' | 'year'
export type ReadingStatsWeekMode = WeeklyReportRangeMode
export type ReadingStatsMonthMode = MonthlyReportRangeMode
export type ReadingStatsYearMode = YearlyReportRangeMode
export type { ReadingPeriodReport, ReadingReportPeriod }
export type AnnualReportImageTemplate = ReportTemplateStyle
export type AnnualReportImageTheme = ReportColorTheme
export type ReportImageAspect = 'portrait' | 'landscape'

export const REPORT_IMAGE_DIMENSIONS: Record<ReportImageAspect, { width: number; height: number }> = {
  portrait: { width: 1080, height: 1920 },
  landscape: { width: 1920, height: 1080 },
}

export const ANNUAL_REPORT_IMAGE_WIDTH = 1920
export const ANNUAL_REPORT_IMAGE_HEIGHT = 1080

export const ANOMALOUS_READING_SECONDS_THRESHOLD = 8 * 3600

export interface ReadingStatsOverview {
  today: number
  week: number
  last7Days: number
  month: number
  last30Days: number
  year: number
  last365Days: number
}

export interface ReadingStatsBookRankItem {
  bookIdentity: string
  bookTitle: string
  bookAuthor: string
  totalSeconds: number
  totalChars: number
  lastUpdatedAt: number
  localBookId: number | null
  coverPath: string | null
}

export interface ReadingStatsBookDetail {
  id: number
  title: string
  author: string
  coverPath: string | null
  lastRead: string
  progressIndex: number
  chapterCount: number
  progressPercent: number
  readingStatus: string
  readingStatsKey: string
  totalBookSeconds: number
  totalBookChars: number
  totalReadingDays: number
  speed: ReadingSpeedStats
  estimate: EstimatedFinish
}

export interface ReadingCalendarSummary {
  days: ReadingCalendarDay[]
  longestStreak: number
}

export interface ReadingStatRecordView {
  date: string
  sourceDeviceId: string
  shortDeviceId: string
  isLocalDevice: boolean
  bookIdentity: string
  bookTitle: string
  bookAuthor: string
  localBookId: number | null
  coverPath: string | null
  durationSeconds: number
  charCount: number
  updatedAt: number
  isAnomalous: boolean
}

export interface ReadingStatsSyncSummary {
  deviceId: string
  shortDeviceId: string
  webdavEnabled: boolean
  webdavStatsEnabled: boolean
  localRecordCount: number
  totalRecordCount: number
  deviceCount: number
  anomalousCount: number
  latestUpdatedAt: number
}

interface ReadingStatsRowPayload {
  date: string
  sourceDeviceId: string
  bookIdentity: string
  bookTitle: string
  bookAuthor: string
  durationSeconds: number
  charCount: number
  updatedAt: number
}

interface DesktopSettingsBackgroundFile {
  token: string
  remoteFileName: string
}

interface DesktopSettingsPayload {
  schemaVersion: number
  platform: 'desktop'
  generatedAt: number
  settings: Record<string, string>
  backgroundFiles: DesktopSettingsBackgroundFile[]
}

interface DesktopSettingsSnapshot {
  payload: DesktopSettingsPayload
  backgroundUploads: Array<{ localPath: string; remoteFileName: string }>
}

export interface DesktopSettingsUploadResult {
  uploaded: boolean
  skipped: boolean
  message?: string
  remoteUrl?: string
  settingsCount: number
  backgroundsUploaded: number
  backgroundsFailed: number
}

const READING_STATS_SCHEMA_VERSION = 1
const DESKTOP_SETTINGS_SCHEMA_VERSION = 1
const DESKTOP_SETTINGS_FILE_NAME = 'desktop-settings.json'
const READING_STATS_REMOTE_DIR = 'readingStats'
const REMOTE_BG_PLACEHOLDER_PREFIX = '__PACILREAD_REMOTE_BG__:'
const READING_STATS_IDLE_MS = 60_000

const UI_SETTINGS_KEYS = [
  'hideKeyHints',
  'autoOpenLastRead',
  'silentUpdate',
  'reader_nextKeys',
  'reader_prevKeys',
  'reader_autoPageSpeed',
  'reader_ttsEngine',
  'reader_ttsVoice',
  'reader_ttsRate',
  'reader_highlightColor',
  'reader_ttsMiMoApiKey',
  'reader_ttsMiMoVoice',
  'reader_alwaysOnTop',
  'reader_sliderMode',
  'reader_flipMode',
  'reader_flipSpeed',
  'reader_simulationDoublePageTurnMode',
  'reader_pageMode',
  'reader_double_page_enabled',
  'reader_double_page_mode',
  'reader_doublePageStep',
  'reader_auto_night_enabled',
  'reader_auto_night_custom_policy',
  'reader_textAlign',
  'reader_alignBottom',
  'hud_tl',
  'hud_tc',
  'hud_tr',
  'hud_bl',
  'hud_bc',
  'hud_br',
  'hud_follow_page',
  'hud_top_margin',
  'hud_bottom_margin',
  'chapterTitleDisplay',
  'sidebarCollapsed',
  'viewMode',
  'bookshelf_show_add_entry',
  'bookshelf_progress_prefetch_limit',
  'home_nav_auto_switch_enabled',
  'home_nav_manual_mode',
  'home_bottom_nav_style',
  'reader_modern_menu_layout',
  'home_nav_portrait_mode',
  'home_nav_landscape_mode',
  'home_sidebar_presentation',
  'home_fixed_sidebar_style',
  'app_theme_mode',
  'app_light_style_variant',
  'app_dark_style_variant',
  'glass_opacity_percent',
  'app_ui_mode',
  'app_modern_ui_prompt_dismissed',
  'app_theme_config_json',
  'app_theme_presets_json',
  'bookshelf_pin_tag_filter',
  'bookshelf_pin_series_filter',
  'bookshelf_pin_status_filter',
  'bookshelf_shows_quick_tag_strip',
  'readingTimeTrackingEnabled',
  'reading_time_tracking_enabled',
  'readingTimeStatsHidden',
  'webdav_sync_reading_stats',
]

const THEME_SETTINGS_KEYS = [
  'reader_fontSize',
  'reader_lineHeight',
  'reader_letterSpacing',
  'reader_fontWeight',
  'reader_marginX',
  'reader_marginY',
  'reader_marginTop',
  'reader_marginBottom',
  'reader_fontFamily',
  'reader_fontColor',
  'reader_coverColor',
  'bgImage',
  'reader_flipMode',
  'reader_flipSpeed',
  'reader_simulationDoublePageTurnMode',
  'reader_pageMode',
  'reader_double_page_enabled',
  'reader_double_page_mode',
  'reader_doublePageStep',
  'reader_auto_night_enabled',
  'reader_auto_night_custom_policy',
  'reader_blurAmount',
  'reader_textAlign',
  'reader_alignBottom',
  'custom_themes',
  'hud_tl',
  'hud_tc',
  'hud_tr',
  'hud_bl',
  'hud_bc',
  'hud_br',
  'hud_follow_page',
  'hud_top_margin',
  'hud_bottom_margin',
  'chapterTitleDisplay',
  'reader_pIndent',
  'reader_pSpacing',
]

const LOCAL_ONLY_SETTING_KEYS = SETTING_KEYS_BY_SCOPE.localOnly

export const readingStatsIdleMs = READING_STATS_IDLE_MS

export function formatDuration(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(seconds))
  const hours = Math.floor(safeSeconds / 3600)
  const minutes = Math.floor((safeSeconds % 3600) / 60)
  const remainSeconds = safeSeconds % 60

  if (hours > 0) {
    return `${hours}小时 ${minutes}分钟`
  }
  if (minutes > 0) {
    return `${minutes}分钟 ${remainSeconds}秒`
  }
  return `${remainSeconds}秒`
}

function buildRemoteReadingStatsFileName(deviceId: string): string {
  return `device-${deviceId}.json`
}

function getPeriodRange(
  period: ReadingStatsPeriod,
  options: {
    weekMode?: ReadingStatsWeekMode
    monthMode?: ReadingStatsMonthMode
    yearMode?: ReadingStatsYearMode
    anchorDate?: string
  } = {},
): { start: string; end: string } {
  const reportPeriod: ReadingReportPeriod = period === 'today' ? 'day' : period
  const range = buildReadingReportRange(reportPeriod, {
    weekMode: options.weekMode,
    monthMode: options.monthMode,
    yearMode: options.yearMode,
    anchorDate: options.anchorDate,
  })
  return { start: range.startDate, end: range.endDate }
}

async function readSettingsMap(): Promise<Record<string, string>> {
  const settings = await window.electronAPI.data.readEntity('settings')
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) return {}
  const result: Record<string, string> = {}
  for (const [key, value] of Object.entries(settings as Record<string, unknown>)) {
    result[key] = String(value)
  }
  return result
}

async function saveSettingsMap(settings: Record<string, string>): Promise<void> {
  const current = await readSettingsMap()
  await writeSettingsMap({ ...current, ...settings })
}

async function replaceSettingsMap(settings: Record<string, string>): Promise<void> {
  await writeSettingsMap(settings)
}

async function writeSettingsMap(settings: Record<string, string>): Promise<void> {
  const store = useDataStore()
  if (store.dataLoaded.value) {
    store.settingsMap.value = { ...settings }
  }
  await window.electronAPI.data.writeEntity('settings', settings)
}

export function isLocalOnlySettingKey(key: string): boolean {
  return key.startsWith('webdav') || LOCAL_ONLY_SETTING_KEYS.has(key)
}

export function extractDesktopSettingsValues(settings: Record<string, string>): Record<string, string> {
  const snapshot: Record<string, string> = {}
  for (const [key, value] of Object.entries(settings)) {
    if (shouldIncludeSettingKey(key, { includeUi: true, includeThemes: true })) {
      snapshot[key] = value
    }
  }
  return snapshot
}

export function shouldIncludeV8SyncSettingKey(key: string): boolean {
  if (isLocalOnlySettingKey(key)) return false
  if (UI_SETTINGS_KEYS.includes(key)) return false
  if (THEME_SETTINGS_KEYS.includes(key)) return false
  return true
}

export function filterV8SyncSettings(settings: Record<string, string>): Record<string, string> {
  const shared: Record<string, string> = {}
  for (const [key, value] of Object.entries(settings)) {
    if (shouldIncludeV8SyncSettingKey(key)) shared[key] = value
  }
  return shared
}

export async function getCurrentDesktopSettingsSnapshot(): Promise<Record<string, string>> {
  const settings = await readSettingsMap()
  return extractDesktopSettingsValues(settings)
}

export async function restoreDesktopSettingsValues(snapshot: Record<string, string>): Promise<void> {
  await saveSettingsMap(snapshot)
}

export async function getLocalOnlySettingsSnapshot(): Promise<Record<string, string>> {
  const settings = await readSettingsMap()
  const snapshot: Record<string, string> = {}
  for (const [key, value] of Object.entries(settings)) {
    if (isLocalOnlySettingKey(key)) {
      snapshot[key] = value
    }
  }
  return snapshot
}

export async function restoreLocalOnlySettings(snapshot: Record<string, string>): Promise<void> {
  const settings = await readSettingsMap()
  const nextSettings = { ...settings }
  for (const key of Object.keys(nextSettings)) {
    if (isLocalOnlySettingKey(key)) delete nextSettings[key]
  }
  Object.assign(nextSettings, snapshot)
  await replaceSettingsMap(nextSettings)
}

async function ensureWebDavCollection(url: string, auth: string): Promise<void> {
  const response = await window.electronAPI.webdav.request({
    url,
    method: 'MKCOL',
    headers: { Authorization: `Basic ${auth}` },
  })

  if (response.error) throw new Error(response.error)
  if (response.status && ![200, 201, 301, 302, 405].includes(response.status)) {
    throw new Error(`MKCOL ${url} 失败 (HTTP ${response.status})`)
  }
}

async function getWebDavContext(requireEnabledSync = false): Promise<{
  auth: string
  baseUrl: string
  desktopSettingsDir: string
}> {
  const settings = useSettings()
  const {
    webdavUrl,
    webdavDir,
    webdavUser,
    webdavPass,
    webdavSync,
    webdavDesktopSettingsDir,
  } = settings

  if (requireEnabledSync && !webdavSync.value) {
    throw new Error('WebDAV 同步未启用')
  }
  if (!webdavUrl.value.trim()) {
    throw new Error('请先配置 WebDAV 地址')
  }

  const desktopSettingsDir = sanitizeWebdavDirectorySegment(
    webdavDesktopSettingsDir.value || DEFAULT_DESKTOP_SETTINGS_DIR
  )

  return {
    auth: buildBasicAuth(webdavUser.value, webdavPass.value),
    baseUrl: buildPacilReadBaseUrl(webdavUrl.value, webdavDir.value),
    desktopSettingsDir,
  }
}

async function ensurePacilReadStructure(options: {
  includeReadingStats?: boolean
  includeDesktopSettings?: boolean
  includeDesktopSettingsBackgrounds?: boolean
  includeBooks?: boolean
  includeCovers?: boolean
  includeLegacyBackgrounds?: boolean
}): Promise<{
  auth: string
  pacilReadBaseUrl: string
  desktopSettingsBaseUrl: string
}> {
  const { auth, baseUrl, desktopSettingsDir } = await getWebDavContext()
  await ensureWebDavCollection(baseUrl, auth)

  if (options.includeBooks) await ensureWebDavCollection(`${baseUrl}books/`, auth)
  if (options.includeCovers) await ensureWebDavCollection(`${baseUrl}covers/`, auth)
  if (options.includeLegacyBackgrounds) await ensureWebDavCollection(`${baseUrl}backgrounds/`, auth)
  if (options.includeReadingStats) await ensureWebDavCollection(`${baseUrl}${READING_STATS_REMOTE_DIR}/`, auth)

  const desktopSettingsBaseUrl = `${baseUrl}${desktopSettingsDir}/`
  if (options.includeDesktopSettings || options.includeDesktopSettingsBackgrounds) {
    await ensureWebDavCollection(desktopSettingsBaseUrl, auth)
  }
  if (options.includeDesktopSettingsBackgrounds) {
    await ensureWebDavCollection(`${desktopSettingsBaseUrl}backgrounds/`, auth)
  }
  return {
    auth,
    pacilReadBaseUrl: baseUrl,
    desktopSettingsBaseUrl,
  }
}

async function listRemoteFiles(dirUrl: string, auth: string): Promise<string[]> {
  const response = await window.electronAPI.webdav.request({
    url: dirUrl,
    method: 'PROPFIND',
    headers: {
      Authorization: `Basic ${auth}`,
      Depth: '1',
    },
  })

  if (response.error) throw new Error(response.error)
  if (response.status === 404) return []
  if (!response.status || response.status < 200 || response.status >= 300) {
    throw new Error(`列出云端目录失败 (HTTP ${response.status})`)
  }

  const files = extractHrefValues(response.data || '')
    .map((href) => {
      try {
        return new URL(href, dirUrl).toString()
      } catch (_) {
        return ''
      }
    })
    .filter(Boolean)
    .filter((url) => url !== dirUrl && !url.endsWith('/'))

  return Array.from(new Set(files))
}

export async function ensureReadingStatsDeviceId(): Promise<string> {
  const settings = useSettings()
  if (!settings.readingStatsDeviceId.value) {
    settings.readingStatsDeviceId.value = crypto.randomUUID()
    await saveSetting('readingStatsDeviceId', settings.readingStatsDeviceId.value)
    await saveSetting('reading_stats_device_id', settings.readingStatsDeviceId.value)
  }
  return settings.readingStatsDeviceId.value
}

export async function appendReadingStatsDuration(row: ReadingStatsRowPayload): Promise<void> {
  await upsertReadingStatsRow(row, 'append')
}

async function overwriteReadingStatsRow(row: ReadingStatsRowPayload): Promise<void> {
  await upsertReadingStatsRow(row, 'overwrite')
}

async function upsertReadingStatsRow(row: ReadingStatsRowPayload, mode: 'append' | 'overwrite'): Promise<void> {
  const rows = await readReadingStatsRows()
  const existing = rows.find(
    item => item.sourceDeviceId === row.sourceDeviceId
      && item.date === row.date
      && item.bookIdentity === row.bookIdentity
  )
  const now = Date.now()
  if (existing) {
    if (mode === 'append') {
      existing.durationSeconds = Number(existing.durationSeconds || 0) + row.durationSeconds
      existing.charCount = Number(existing.charCount || 0) + row.charCount
    } else {
      existing.durationSeconds = row.durationSeconds
      existing.charCount = row.charCount
    }
    existing.bookTitle = row.bookTitle
    existing.bookAuthor = row.bookAuthor
    existing.updatedAt = Math.max(Number(existing.updatedAt || 0), row.updatedAt || now)
  } else {
    rows.push({ ...row, updatedAt: row.updatedAt || now })
  }
  await writeReadingStatsRows(rows)
}

async function readReadingStatsRows(): Promise<ReadingStatsRowPayload[]> {
  const rows = await window.electronAPI.data.readEntity('readingStats')
  return Array.isArray(rows) ? rows as ReadingStatsRowPayload[] : []
}

async function writeReadingStatsRows(rows: ReadingStatsRowPayload[]): Promise<void> {
  const store = useDataStore()
  if (store.dataLoaded.value) {
    store.readingStats.value = rows as any
  }
  await window.electronAPI.data.writeEntity('readingStats', rows)
}

export async function getAllLocalReadingStatsRows(): Promise<ReadingStatsRowPayload[]> {
  const rows = await readReadingStatsRows()
  return rows
    .map(row => ({
      date: row.date,
      sourceDeviceId: row.sourceDeviceId,
      bookIdentity: row.bookIdentity,
      bookTitle: row.bookTitle,
      bookAuthor: row.bookAuthor || '',
      durationSeconds: row.durationSeconds,
      charCount: row.charCount,
      updatedAt: row.updatedAt,
    }))
    .sort((a, b) => (
      a.updatedAt - b.updatedAt ||
      a.sourceDeviceId.localeCompare(b.sourceDeviceId) ||
      a.date.localeCompare(b.date) ||
      a.bookIdentity.localeCompare(b.bookIdentity)
    ))
}

export async function restoreReadingStatsRows(rows: ReadingStatsRowPayload[]): Promise<void> {
  for (const row of rows) {
    await overwriteReadingStatsRow(row)
  }
}

export async function createReadingStatsSnapshot(): Promise<{
  schemaVersion: number
  deviceId: string
  generatedAt: number
  rows: ReadingStatsRowPayload[]
}> {
  const deviceId = await ensureReadingStatsDeviceId()
  const rows = useDataStore().getReadingStatsRows(deviceId)

  return {
    schemaVersion: READING_STATS_SCHEMA_VERSION,
    deviceId,
    generatedAt: Date.now(),
    rows: rows as ReadingStatsRowPayload[],
  }
}

export async function uploadReadingStatsSnapshot(): Promise<void> {
  const settings = useSettings()
  if (!settings.webdavSync.value || !settings.webdavUrl.value) return
  if (!settings.webdavSyncReadingStats.value) return

  const { auth, pacilReadBaseUrl } = await ensurePacilReadStructure({
    includeReadingStats: true,
  })
  const snapshot = await createReadingStatsSnapshot()
  const remoteUrl = `${pacilReadBaseUrl}${READING_STATS_REMOTE_DIR}/${buildRemoteReadingStatsFileName(snapshot.deviceId)}`
  const response = await window.electronAPI.webdav.request({
    url: remoteUrl,
    method: 'PUT',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(snapshot, null, 2),
  })

  if (response.error) throw new Error(response.error)
  if (!response.status || response.status < 200 || response.status >= 300) {
    throw new Error(`上传阅读统计失败 (HTTP ${response.status})`)
  }
}

export async function mergeRemoteReadingStats(): Promise<number> {
  const settings = useSettings()
  if (!settings.webdavUrl.value) return 0
  if (!settings.webdavSyncReadingStats.value) return 0

  const { auth, baseUrl } = await getWebDavContext()
  const dirUrl = `${baseUrl}${READING_STATS_REMOTE_DIR}/`
  const files = await listRemoteFiles(dirUrl, auth)
  let mergedCount = 0

  for (const fileUrl of files) {
    const response = await window.electronAPI.webdav.request({
      url: fileUrl,
      method: 'GET',
      headers: { Authorization: `Basic ${auth}` },
    })

    if (response.error || response.status !== 200 || !response.data) continue

    try {
      const payload = JSON.parse(response.data) as {
        rows?: ReadingStatsRowPayload[]
      }
      const rows = Array.isArray(payload.rows) ? payload.rows : []
      const store = useDataStore()
      for (const row of rows) {
        if (!row?.date || !row?.sourceDeviceId || !row?.bookIdentity) continue
        const merged = await store.mergeRemoteReadingStatRow({
          date: row.date,
          sourceDeviceId: row.sourceDeviceId,
          bookIdentity: row.bookIdentity,
          bookTitle: row.bookTitle || '',
          bookAuthor: row.bookAuthor || '',
          durationSeconds: Number(row.durationSeconds) || 0,
          charCount: Number(row.charCount) || 0,
          updatedAt: Number(row.updatedAt) || 0,
        })
        if (merged) mergedCount += 1
      }
      await store.flushRemoteReadingStatsMerge()
    } catch (_) {}
  }

  return mergedCount
}

export async function clearLocalReadingStats(): Promise<void> {
  await useDataStore().clearReadingStats()
}

export async function deleteRemoteReadingStatsFiles(): Promise<void> {
  const { auth, baseUrl } = await getWebDavContext()
  const dirUrl = `${baseUrl}${READING_STATS_REMOTE_DIR}/`
  const files = await listRemoteFiles(dirUrl, auth)
  for (const fileUrl of files) {
    const response = await window.electronAPI.webdav.request({
      url: fileUrl,
      method: 'DELETE',
      headers: { Authorization: `Basic ${auth}` },
    })
    if (response.error) throw new Error(response.error)
    if (response.status && ![200, 202, 204, 404].includes(response.status)) {
      throw new Error(`删除远端阅读统计失败 (HTTP ${response.status})`)
    }
  }
}

async function getBookIdentityById(bookId: number): Promise<string | null> {
  const store = useDataStore()
  if (!store.dataLoaded.value) await store.loadAllData()
  const book = store.getBook(bookId)
  return book?.readingStatsKey ?? null
}

async function queryReadingStatsTotal(start: string, end: string, bookIdentity?: string | null): Promise<number> {
  const store = useDataStore()
  if (!store.dataLoaded.value) await store.loadAllData()
  const allRows = store.getReadingStatsRows()
  let total = 0
  for (const row of allRows) {
    if (row.date < start || row.date > end) continue
    if (bookIdentity && row.bookIdentity !== bookIdentity) continue
    total += row.durationSeconds
  }
  return total
}

export async function fetchReadingStatsOverview(bookId?: number | null): Promise<ReadingStatsOverview> {
  const bookIdentity = typeof bookId === 'number' ? await getBookIdentityById(bookId) : null
  const todayRange = getPeriodRange('today')
  const weekRange = getPeriodRange('week')
  const last7DaysRange = getPeriodRange('week', { weekMode: 'last7Days' })
  const monthRange = getPeriodRange('month')
  const last30DaysRange = getPeriodRange('month', { monthMode: 'last30Days' })
  const yearRange = getPeriodRange('year')
  const last365DaysRange = getPeriodRange('year', { yearMode: 'last365Days' })

  return {
    today: await queryReadingStatsTotal(todayRange.start, todayRange.end, bookIdentity),
    week: await queryReadingStatsTotal(weekRange.start, weekRange.end, bookIdentity),
    last7Days: await queryReadingStatsTotal(last7DaysRange.start, last7DaysRange.end, bookIdentity),
    month: await queryReadingStatsTotal(monthRange.start, monthRange.end, bookIdentity),
    last30Days: await queryReadingStatsTotal(last30DaysRange.start, last30DaysRange.end, bookIdentity),
    year: await queryReadingStatsTotal(yearRange.start, yearRange.end, bookIdentity),
    last365Days: await queryReadingStatsTotal(last365DaysRange.start, last365DaysRange.end, bookIdentity),
  }
}

export async function fetchReadingStatsBookRank(
  period: ReadingStatsPeriod,
  options: {
    weekMode?: ReadingStatsWeekMode
    monthMode?: ReadingStatsMonthMode
    yearMode?: ReadingStatsYearMode
    anchorDate?: string
  } = {},
): Promise<ReadingStatsBookRankItem[]> {
  const range = getPeriodRange(period, options)
  const store = useDataStore()
  if (!store.dataLoaded.value) await store.loadAllData()
  const allStats = store.getReadingStatsRows()
  const allBooks = store.books.value

  // Group by bookIdentity, filter by date range
  const groups = new Map<string, { totalSeconds: number; totalChars: number; bookTitle: string; bookAuthor: string; lastUpdatedAt: number }>()
  for (const row of allStats) {
    if (row.date < range.start || row.date > range.end) continue
    const g = groups.get(row.bookIdentity)
    if (g) {
      g.totalSeconds += row.durationSeconds
      g.totalChars += row.charCount || 0
      g.lastUpdatedAt = Math.max(g.lastUpdatedAt, row.updatedAt)
    } else {
      groups.set(row.bookIdentity, {
        totalSeconds: row.durationSeconds,
        totalChars: row.charCount || 0,
        bookTitle: row.bookTitle,
        bookAuthor: row.bookAuthor,
        lastUpdatedAt: row.updatedAt,
      })
    }
  }

  // Join with books to get localBookId and coverPath
  const result: ReadingStatsBookRankItem[] = []
  for (const [identity, g] of groups) {
    const matchingBook = allBooks.find(b => b.readingStatsKey === identity)
    result.push({
      bookIdentity: identity,
      bookTitle: g.bookTitle,
      bookAuthor: g.bookAuthor,
      totalSeconds: g.totalSeconds,
      totalChars: g.totalChars,
      lastUpdatedAt: g.lastUpdatedAt,
      localBookId: matchingBook?.id ?? null,
      coverPath: matchingBook?.coverFile ?? null,
    })
  }

  result.sort((a, b) => b.totalSeconds - a.totalSeconds || b.lastUpdatedAt - a.lastUpdatedAt)
  return result
}

export async function fetchReadingStatsBookDetail(bookId: number): Promise<ReadingStatsBookDetail | null> {
  const store = useDataStore()
  if (!store.dataLoaded.value) await store.loadAllData()
  const b = store.getBook(bookId)
  if (!b) return null
  const rows = store.getReadingStatsRows() as any[]
  const bookRows = rows.filter(r => r.bookIdentity === b.readingStatsKey)
  const totalBookSeconds = bookRows.reduce((s, r) => s + Number(r.durationSeconds || 0), 0)
  const totalBookChars = bookRows.reduce((s, r) => s + Number(r.charCount || 0), 0)
  const totalReadingDays = new Set(bookRows.filter(r => Number(r.durationSeconds || 0) > 0).map(r => r.date)).size
  const charProgress = estimateBookProgressChars(b, store.chapters.value)
  const progressPercent = b.readingStatus === 'finished'
    ? 100
    : charProgress.totalChars > 0
      ? Math.min(100, Math.round((charProgress.readChars / charProgress.totalChars) * 100))
      : b.chapterCount > 0
        ? Math.min(100, Math.round(((b.progressIndex + 1) / b.chapterCount) * 100))
        : 0

  return {
    id: b.id,
    title: b.title,
    author: b.author || '',
    coverPath: b.coverFile,
    lastRead: b.lastReadAt ? new Date(b.lastReadAt).toISOString() : '',
    progressIndex: b.progressIndex,
    chapterCount: b.chapterCount,
    progressPercent,
    readingStatus: b.readingStatus || 'reading',
    readingStatsKey: b.readingStatsKey,
    totalBookSeconds,
    totalBookChars,
    totalReadingDays,
    speed: calculateReadingSpeed(rows, { bookIdentity: b.readingStatsKey }),
    estimate: estimateFinishTime({
      book: b,
      chapters: store.chapters.value,
      rows,
    }),
  }
}

export async function fetchReadingCalendar(
  bookId?: number | null,
  options: { anchorDate?: string; days?: number } = {},
): Promise<ReadingCalendarSummary> {
  const store = useDataStore()
  if (!store.dataLoaded.value) await store.loadAllData()
  const bookIdentity = typeof bookId === 'number' ? store.getBook(bookId)?.readingStatsKey : null
  const allRows = store.getReadingStatsRows() as any[]
  const days = options.days
    ? buildReadingCalendarRecentDays(allRows, {
        endDate: options.anchorDate,
        days: options.days,
        bookIdentity,
      })
    : buildReadingCalendar(allRows, {
        year: options.anchorDate ? Number(options.anchorDate.slice(0, 4)) : new Date().getFullYear(),
        bookIdentity,
      })
  return {
    days,
    longestStreak: calculateLongestStreak(days),
  }
}

export async function fetchReadingHabitInsights(options: {
  period: ReadingReportPeriod
  weekMode?: ReadingStatsWeekMode
  monthMode?: ReadingStatsMonthMode
  yearMode?: ReadingStatsYearMode
  anchorDate?: string
  bookId?: number | null
}): Promise<ReadingHabitInsights> {
  const store = useDataStore()
  if (!store.dataLoaded.value) await store.loadAllData()
  const bookIdentity = typeof options.bookId === 'number'
    ? store.getBook(options.bookId)?.readingStatsKey ?? null
    : null
  const range = buildReadingReportRange(options.period, {
    weekMode: options.weekMode,
    monthMode: options.monthMode,
    yearMode: options.yearMode,
    anchorDate: options.anchorDate,
  })
  return buildReadingHabitInsights(store.getReadingStatsRows() as any[], range, { bookIdentity })
}

function toRecordView(
  row: ReadingStatsRowPayload,
  localDeviceId: string,
  booksByIdentity: Map<string, { id: number; coverFile: string | null }>,
): ReadingStatRecordView {
  const match = booksByIdentity.get(row.bookIdentity)
  const devId = row.sourceDeviceId || 'unknown'
  return {
    date: row.date,
    sourceDeviceId: devId,
    shortDeviceId: devId.slice(0, 6),
    isLocalDevice: Boolean(localDeviceId && devId === localDeviceId),
    bookIdentity: row.bookIdentity,
    bookTitle: row.bookTitle || '未命名书籍',
    bookAuthor: row.bookAuthor || '未知作者',
    localBookId: match?.id ?? null,
    coverPath: match?.coverFile ?? null,
    durationSeconds: Number(row.durationSeconds || 0),
    charCount: Number(row.charCount || 0),
    updatedAt: Number(row.updatedAt || 0),
    isAnomalous: Number(row.durationSeconds || 0) >= ANOMALOUS_READING_SECONDS_THRESHOLD,
  }
}

export async function fetchReadingDayRecords(
  date: string,
  bookId?: number | null,
): Promise<ReadingStatRecordView[]> {
  const store = useDataStore()
  if (!store.dataLoaded.value) await store.loadAllData()
  const localDeviceId = useSettings().readingStatsDeviceId.value || ''
  const targetIdentity = typeof bookId === 'number' ? store.getBook(bookId)?.readingStatsKey ?? null : null
  const booksByIdentity = new Map(store.books.value.map(b => [b.readingStatsKey, { id: b.id, coverFile: b.coverFile }]))
  return store.getReadingStatsRows()
    .filter(r => r.date === date && (!targetIdentity || r.bookIdentity === targetIdentity))
    .map(r => toRecordView(r as ReadingStatsRowPayload, localDeviceId, booksByIdentity))
    .sort((a, b) => b.durationSeconds - a.durationSeconds || b.updatedAt - a.updatedAt)
}

export async function fetchAllReadingStatRecords(
  bookId?: number | null,
  range?: { start: string; end: string },
): Promise<ReadingStatRecordView[]> {
  const store = useDataStore()
  if (!store.dataLoaded.value) await store.loadAllData()
  const localDeviceId = useSettings().readingStatsDeviceId.value || ''
  const targetIdentity = typeof bookId === 'number' ? store.getBook(bookId)?.readingStatsKey ?? null : null
  const booksByIdentity = new Map(store.books.value.map(b => [b.readingStatsKey, { id: b.id, coverFile: b.coverFile }]))
  return store.getReadingStatsRows()
    .filter(r => {
      if (targetIdentity && r.bookIdentity !== targetIdentity) return false
      if (range && (r.date < range.start || r.date > range.end)) return false
      return true
    })
    .map(r => toRecordView(r as ReadingStatsRowPayload, localDeviceId, booksByIdentity))
    .sort((a, b) => b.date.localeCompare(a.date) || b.durationSeconds - a.durationSeconds)
}

export async function updateReadingStatRecord(
  key: { date: string; sourceDeviceId: string; bookIdentity: string },
  patch: { durationSeconds: number; charCount: number },
): Promise<boolean> {
  return useDataStore().updateReadingStatRow(key, patch)
}

export async function deleteReadingStatRecord(
  key: { date: string; sourceDeviceId: string; bookIdentity: string },
): Promise<boolean> {
  return useDataStore().deleteReadingStatRow(key)
}

export async function getReadingStatsSyncSummary(): Promise<ReadingStatsSyncSummary> {
  const store = useDataStore()
  if (!store.dataLoaded.value) await store.loadAllData()
  const settings = useSettings()
  const deviceId = settings.readingStatsDeviceId.value || ''
  const rows = store.getReadingStatsRows()
  const devices = new Set(rows.map(r => r.sourceDeviceId).filter(Boolean))
  let latestUpdatedAt = 0
  let anomalousCount = 0
  let localRecordCount = 0
  for (const r of rows) {
    if (r.sourceDeviceId === deviceId && deviceId) localRecordCount++
    if (Number(r.durationSeconds || 0) >= ANOMALOUS_READING_SECONDS_THRESHOLD) anomalousCount++
    if (Number(r.updatedAt || 0) > latestUpdatedAt) latestUpdatedAt = Number(r.updatedAt || 0)
  }
  return {
    deviceId,
    shortDeviceId: deviceId ? deviceId.slice(0, 6) : '未分配',
    webdavEnabled: Boolean(settings.webdavUrl.value.trim()),
    webdavStatsEnabled: Boolean(settings.webdavUrl.value.trim() && settings.webdavSyncReadingStats.value),
    localRecordCount,
    totalRecordCount: rows.length,
    deviceCount: devices.size,
    anomalousCount,
    latestUpdatedAt,
  }
}

export async function createAnnualReadingReport(
  year = new Date().getFullYear(),
  options: { bookId?: number | null } = {},
): Promise<AnnualReadingReport> {
  const store = useDataStore()
  if (!store.dataLoaded.value) await store.loadAllData()
  const bookIdentity = typeof options.bookId === 'number'
    ? store.getBook(options.bookId)?.readingStatsKey
    : null
  if (typeof options.bookId === 'number' && !bookIdentity) {
    throw new Error('未找到这本书的阅读统计')
  }
  return buildAnnualReadingReport(store.getReadingStatsRows() as any[], store.books.value as any[], year, {
    bookIdentity,
  })
}

export async function createReadingPeriodReport(options: {
  period: ReadingReportPeriod
  weekMode?: ReadingStatsWeekMode
  monthMode?: ReadingStatsMonthMode
  yearMode?: ReadingStatsYearMode
  anchorDate?: string
  bookId?: number | null
}): Promise<ReadingPeriodReport> {
  const store = useDataStore()
  if (!store.dataLoaded.value) await store.loadAllData()
  const bookIdentity = typeof options.bookId === 'number'
    ? store.getBook(options.bookId)?.readingStatsKey
    : null
  if (typeof options.bookId === 'number' && !bookIdentity) {
    throw new Error('未找到这本书的阅读统计')
  }
  const range = buildReadingReportRange(options.period, {
    weekMode: options.weekMode,
    monthMode: options.monthMode,
    yearMode: options.yearMode,
    anchorDate: options.anchorDate,
  })
  return buildReadingPeriodReport(store.getReadingStatsRows() as any[], store.books.value as any[], range, {
    bookIdentity,
  })
}

export async function exportAnnualReadingReport(
  format: 'html' | 'json',
  options: { year?: number; bookId?: number | null; template?: AnnualReportImageTemplate; theme?: AnnualReportImageTheme } = {},
): Promise<void> {
  const report = await createAnnualReadingReport(options.year, { bookId: options.bookId })
  const content = format === 'json'
    ? JSON.stringify(report, null, 2)
    : buildAnnualReportHtml(report, { template: options.template, theme: options.theme })
  await window.electronAPI.dialog.saveTextFile({
    defaultPath: `PacilRead-${report.year}-年度报告.${format}`,
    content,
    filters: format === 'json'
      ? [{ name: 'JSON', extensions: ['json'] }]
      : [{ name: 'HTML', extensions: ['html'] }],
  })
}

export async function exportReadingPeriodReport(
  format: 'html' | 'json',
  options: {
    period: ReadingReportPeriod
    weekMode?: ReadingStatsWeekMode
    monthMode?: ReadingStatsMonthMode
    yearMode?: ReadingStatsYearMode
    anchorDate?: string
    bookId?: number | null
    template?: AnnualReportImageTemplate
    theme?: AnnualReportImageTheme
  },
): Promise<void> {
  const report = await createReadingPeriodReport(options)
  const content = format === 'json'
    ? JSON.stringify(report, null, 2)
    : buildReadingPeriodReportHtml(report, { template: options.template, theme: options.theme })
  const bookSegment = report.scope === 'book' && report.bookTitle
    ? `-${sanitizeRemoteFileName(report.bookTitle)}`
    : ''
  await window.electronAPI.dialog.saveTextFile({
    defaultPath: `PacilRead${bookSegment}-${report.fileLabel}.${format}`,
    content,
    filters: format === 'json'
      ? [{ name: 'JSON', extensions: ['json'] }]
      : [{ name: 'HTML', extensions: ['html'] }],
  })
}

async function waitForReportImageRender(): Promise<void> {
  await nextTick()
  try {
    await document.fonts?.ready
  } catch (_) {}
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
  })
}

async function renderReportImageCardDataUrl(options: {
  report: AnnualReadingReport | ReadingPeriodReport
  template: AnnualReportImageTemplate
  theme: AnnualReportImageTheme
  aspect?: ReportImageAspect
  summaryMetrics?: AnnualReportMetricKey[]
}): Promise<string> {
  if (typeof document === 'undefined') {
    throw new Error('当前环境不支持图片导出')
  }

  const aspect: ReportImageAspect = options.aspect ?? 'landscape'
  const dims = REPORT_IMAGE_DIMENSIONS[aspect]

  const stage = document.createElement('div')
  stage.className = 'report-export-stage'
  Object.assign(stage.style, {
    position: 'fixed',
    left: '-99999px',
    top: '0',
    width: `${dims.width}px`,
    height: `${dims.height}px`,
    overflow: 'hidden',
    pointerEvents: 'none',
    zIndex: '-1',
  })
  document.body.appendChild(stage)

  const [{ toPng }, { default: AnnualReportImageCard }] = await Promise.all([
    import('html-to-image'),
    import('../components/reports/AnnualReportImageCard.vue'),
  ])

  const app = createApp({
    render: () => h(AnnualReportImageCard, {
      report: options.report,
      template: options.template,
      theme: options.theme,
      aspect,
      summaryMetrics: options.summaryMetrics,
    }),
  })

  try {
    app.mount(stage)
    await waitForReportImageRender()
    const node = stage.querySelector<HTMLElement>('[data-report-image-root]')
    if (!node) throw new Error('报告图片渲染失败')

    return await toPng(node, {
      width: dims.width,
      height: dims.height,
      pixelRatio: 1,
      cacheBust: true,
    })
  } finally {
    app.unmount()
    stage.remove()
  }
}

export async function copyReportImageToClipboard(dataUrl: string): Promise<void> {
  const res = await window.electronAPI.clipboard.writeImage(dataUrl)
  if (!res?.success) {
    throw new Error('复制到剪贴板失败')
  }
}

export async function renderAnnualReadingReportImageDataUrl(options: {
  template: AnnualReportImageTemplate
  theme: AnnualReportImageTheme
  aspect?: ReportImageAspect
  year?: number
  bookId?: number | null
  summaryMetrics?: AnnualReportMetricKey[]
}): Promise<{ report: AnnualReadingReport; dataUrl: string }> {
  const report = await createAnnualReadingReport(options.year, { bookId: options.bookId })
  if (report.totalSeconds <= 0 && report.totalChars <= 0) {
    throw new Error(report.scope === 'book' ? '这本书今年还没有足够的阅读统计' : '今年还没有足够的阅读统计')
  }
  const dataUrl = await renderReportImageCardDataUrl({
    report,
    template: options.template,
    theme: options.theme,
    aspect: options.aspect,
    summaryMetrics: options.summaryMetrics,
  })
  return { report, dataUrl }
}

export async function exportAnnualReadingReportImage(options: {
  template: AnnualReportImageTemplate
  theme: AnnualReportImageTheme
  aspect?: ReportImageAspect
  year?: number
  bookId?: number | null
  summaryMetrics?: AnnualReportMetricKey[]
}): Promise<void> {
  const { report, dataUrl } = await renderAnnualReadingReportImageDataUrl(options)
  const titleSegment = report.scope === 'book' && report.bookTitle
    ? `-${sanitizeRemoteFileName(report.bookTitle)}`
    : ''
  const aspectSegment = options.aspect === 'portrait' ? '-9x16' : '-16x9'
  const result = await window.electronAPI.dialog.saveBinaryFile({
    defaultPath: `PacilRead-${report.year}${titleSegment}-年度报告-${options.template}-${options.theme}${aspectSegment}.png`,
    dataUrl,
    filters: [{ name: 'PNG', extensions: ['png'] }],
  })
  if (!result.success && !result.canceled) {
    throw new Error('图片保存失败')
  }
}

function getReadingPeriodReportKindLabel(period: ReadingReportPeriod): string {
  if (period === 'day') return '每日报告'
  if (period === 'week') return '周报'
  if (period === 'month') return '月报'
  return '年度报告'
}

export async function renderReadingPeriodReportImageDataUrl(options: {
  period: ReadingReportPeriod
  weekMode?: ReadingStatsWeekMode
  monthMode?: ReadingStatsMonthMode
  yearMode?: ReadingStatsYearMode
  anchorDate?: string
  bookId?: number | null
  template: AnnualReportImageTemplate
  theme: AnnualReportImageTheme
  aspect?: ReportImageAspect
}): Promise<{ report: ReadingPeriodReport; dataUrl: string }> {
  const report = await createReadingPeriodReport({
    period: options.period,
    weekMode: options.weekMode,
    monthMode: options.monthMode,
    yearMode: options.yearMode,
    anchorDate: options.anchorDate,
    bookId: options.bookId,
  })
  if (report.totalSeconds <= 0 && report.totalChars <= 0) {
    const label = getReadingPeriodReportKindLabel(report.period)
    throw new Error(report.scope === 'book' ? `这本书当前范围还没有足够的阅读统计` : `当前范围还没有足够的阅读统计，暂不能生成${label}`)
  }
  const dataUrl = await renderReportImageCardDataUrl({
    report,
    template: options.template,
    theme: options.theme,
    aspect: options.aspect,
  })
  return { report, dataUrl }
}

export async function exportReadingPeriodReportImage(options: {
  period: ReadingReportPeriod
  weekMode?: ReadingStatsWeekMode
  monthMode?: ReadingStatsMonthMode
  yearMode?: ReadingStatsYearMode
  anchorDate?: string
  bookId?: number | null
  template: AnnualReportImageTemplate
  theme: AnnualReportImageTheme
  aspect?: ReportImageAspect
}): Promise<void> {
  const { report, dataUrl } = await renderReadingPeriodReportImageDataUrl(options)
  const bookSegment = report.scope === 'book' && report.bookTitle
    ? `-${sanitizeRemoteFileName(report.bookTitle)}`
    : ''
  const aspectSegment = options.aspect === 'portrait' ? '-9x16' : '-16x9'
  const result = await window.electronAPI.dialog.saveBinaryFile({
    defaultPath: `PacilRead${bookSegment}-${report.fileLabel}-${options.template}-${options.theme}${aspectSegment}.png`,
    dataUrl,
    filters: [{ name: 'PNG', extensions: ['png'] }],
  })
  if (!result.success && !result.canceled) {
    throw new Error('图片保存失败')
  }
}

function shouldIncludeSettingKey(
  key: string,
  options: { includeUi: boolean; includeThemes: boolean }
): boolean {
  if (isLocalOnlySettingKey(key)) return false
  if (options.includeUi && UI_SETTINGS_KEYS.includes(key)) return true
  if (options.includeThemes && THEME_SETTINGS_KEYS.includes(key)) return true
  return false
}

function createBackgroundPlaceholder(token: string): string {
  return `${REMOTE_BG_PLACEHOLDER_PREFIX}${token}`
}

function readBackgroundPlaceholder(value: string): string | null {
  if (!value.startsWith(REMOTE_BG_PLACEHOLDER_PREFIX)) return null
  return value.substring(REMOTE_BG_PLACEHOLDER_PREFIX.length)
}

function buildRemoteBackgroundFileName(token: string, localPath: string): string {
  const baseName = localPath.split(/[\\/]/).pop() || `bg-${Date.now()}`
  return `${sanitizeRemoteFileName(token)}-${sanitizeRemoteFileName(baseName)}`
}

function prepareDesktopSettingsSnapshot(
  settingsMap: Record<string, string>,
  options: { includeUi: boolean; includeThemes: boolean; includeBackgrounds: boolean }
): DesktopSettingsSnapshot {
  const filteredSettings: Record<string, string> = {}
  for (const [key, value] of Object.entries(settingsMap)) {
    if (shouldIncludeSettingKey(key, options)) {
      filteredSettings[key] = value
    }
  }

  const backgroundUploadsByPath = new Map<string, { token: string; remoteFileName: string }>()
  const backgroundFiles: DesktopSettingsBackgroundFile[] = []

  const registerBackground = (token: string, fileUrl: string): string | null => {
    const localPath = fileUrlToLocalPath(fileUrl)
    if (!localPath) return null

    if (backgroundUploadsByPath.has(localPath)) {
      return createBackgroundPlaceholder(backgroundUploadsByPath.get(localPath)!.token)
    }

    const remoteFileName = buildRemoteBackgroundFileName(token, localPath)
    backgroundUploadsByPath.set(localPath, { token, remoteFileName })
    backgroundFiles.push({ token, remoteFileName })
    return createBackgroundPlaceholder(token)
  }

  if (options.includeThemes && filteredSettings.bgImage) {
    if (isLocalFileUrl(filteredSettings.bgImage)) {
      if (options.includeBackgrounds) {
        const placeholder = registerBackground('bgImage', filteredSettings.bgImage)
        if (placeholder) filteredSettings.bgImage = placeholder
        else delete filteredSettings.bgImage
      } else {
        delete filteredSettings.bgImage
      }
    }
  }

  if (options.includeThemes && filteredSettings.custom_themes) {
    try {
      const themes = JSON.parse(filteredSettings.custom_themes)
      if (Array.isArray(themes)) {
        const nextThemes = themes.map((theme) => {
          if (!theme || typeof theme !== 'object') return theme
          const nextTheme = { ...theme }
          if (isLocalFileUrl(nextTheme.bgImage)) {
            if (options.includeBackgrounds) {
              const placeholder = registerBackground(`theme-${String(nextTheme.id || Date.now())}`, nextTheme.bgImage)
              nextTheme.bgImage = placeholder || ''
            } else {
              nextTheme.bgImage = ''
            }
          }
          return nextTheme
        })
        filteredSettings.custom_themes = JSON.stringify(nextThemes)
      }
    } catch (_) {}
  }

  const backgroundUploads = Array.from(backgroundUploadsByPath.entries()).map(([localPath, entry]) => ({
    localPath,
    remoteFileName: entry.remoteFileName,
  }))

  return {
    payload: {
      schemaVersion: DESKTOP_SETTINGS_SCHEMA_VERSION,
      platform: 'desktop',
      generatedAt: Date.now(),
      settings: filteredSettings,
      backgroundFiles,
    },
    backgroundUploads,
  }
}

function buildRuntimeSettingsMap(settingsMap: Record<string, string>, settings: ReturnType<typeof useSettings>): Record<string, string> {
  return {
    ...settingsMap,
    hideKeyHints: settings.showKeyHints.value ? 'false' : 'true',
    autoOpenLastRead: settings.autoOpenLastRead.value ? 'true' : 'false',
    silentUpdate: settings.silentUpdate.value ? 'true' : 'false',
    reader_nextKeys: JSON.stringify(settings.nextKeys.value),
    reader_prevKeys: JSON.stringify(settings.prevKeys.value),
    reader_autoPageSpeed: String(settings.autoPageSpeed.value),
    reader_ttsEngine: settings.ttsEngine.value,
    reader_ttsVoice: settings.ttsVoice.value,
    reader_ttsRate: String(settings.ttsRate.value),
    reader_highlightColor: settings.highlightColor.value,
    reader_ttsMiMoApiKey: settings.ttsMiMoApiKey.value,
    reader_ttsMiMoVoice: settings.ttsMiMoVoice.value,
    reader_alwaysOnTop: settings.isAlwaysOnTop.value ? 'true' : 'false',
    reader_sliderMode: settings.sliderMode.value,
    sidebarCollapsed: settings.sidebarCollapsed.value ? 'true' : 'false',
    viewMode: settings.viewMode.value,
    bookshelf_show_add_entry: settings.bookshelfShowAddEntry.value ? 'true' : 'false',
    bookshelf_progress_prefetch_limit: String(settings.bookshelfProgressPrefetchLimit.value),
    home_nav_auto_switch_enabled: settings.homeNavAutoSwitchEnabled.value ? 'true' : 'false',
    home_nav_manual_mode: settings.homeNavManualMode.value,
    home_bottom_nav_style: settings.homeBottomNavStyle.value,
    reader_modern_menu_layout: settings.readerModernMenuLayout.value,
    home_nav_portrait_mode: settings.homeNavPortraitMode.value,
    home_nav_landscape_mode: settings.homeNavLandscapeMode.value,
    home_sidebar_presentation: settings.homeSidebarPresentation.value,
    home_fixed_sidebar_style: settings.homeFixedSidebarStyle.value,
    app_theme_mode: settings.appThemeMode.value,
    app_light_style_variant: settings.appLightStyleVariant.value,
    app_dark_style_variant: settings.appDarkStyleVariant.value,
    glass_opacity_percent: String(settings.glassOpacityPercent.value),
    readingTimeTrackingEnabled: settings.readingTimeTrackingEnabled.value ? 'true' : 'false',
    reading_time_tracking_enabled: settings.readingTimeTrackingEnabled.value ? 'true' : 'false',
    readingTimeStatsHidden: settings.readingTimeStatsHidden.value ? 'true' : 'false',
    reader_fontSize: String(settings.fontSize.value),
    reader_lineHeight: String(settings.lineHeight.value),
    reader_letterSpacing: String(settings.letterSpacing.value),
    reader_fontWeight: String(settings.fontWeight.value),
    reader_marginX: String(settings.marginX.value),
    reader_marginY: String(settings.marginY.value),
    reader_marginTop: String(settings.marginTop.value),
    reader_marginBottom: String(settings.marginBottom.value),
    reader_fontFamily: settings.fontFamily.value,
    reader_fontColor: settings.fontColor.value,
    reader_coverColor: settings.coverColor.value,
    bgImage: settings.bgImage.value,
    reader_flipMode: settings.flipMode.value,
    reader_flipSpeed: settings.flipSpeed.value,
    reader_simulationDoublePageTurnMode: settings.simulationDoublePageTurnMode.value,
    reader_pageMode: settings.pageMode.value,
    reader_double_page_enabled: settings.pageMode.value === 'double' ? 'true' : 'false',
    reader_double_page_mode: settings.pageMode.value === 'double' ? 'force' : 'auto',
    reader_doublePageStep: String(settings.doublePageStep.value),
    reader_auto_night_enabled: settings.readerAutoNightEnabled.value ? 'true' : 'false',
    reader_auto_night_custom_policy: settings.readerAutoNightCustomPolicy.value,
    reader_blurAmount: String(settings.blurAmount.value),
    reader_textAlign: settings.textAlign.value,
    reader_alignBottom: settings.alignBottom.value ? 'true' : 'false',
    hud_tl: settings.hudTopLeft.value,
    hud_tc: settings.hudTopCenter.value,
    hud_tr: settings.hudTopRight.value,
    hud_bl: settings.hudBottomLeft.value,
    hud_bc: settings.hudBottomCenter.value,
    hud_br: settings.hudBottomRight.value,
    hud_follow_page: settings.hudFollowPage.value ? 'true' : 'false',
    hud_top_margin: String(settings.hudTopMargin.value),
    hud_bottom_margin: String(settings.hudBottomMargin.value),
    chapterTitleDisplay: settings.chapterTitleDisplay.value,
    reader_pIndent: String(settings.pIndent.value),
    reader_pSpacing: String(settings.pSpacing.value),
  }
}

export async function buildDesktopSettingsSnapshot(): Promise<DesktopSettingsSnapshot> {
  const settings = useSettings()
  const settingsMap = buildRuntimeSettingsMap(await readSettingsMap(), settings)
  return prepareDesktopSettingsSnapshot(settingsMap, {
    includeUi: settings.webdavSyncUISettings.value,
    includeThemes: settings.webdavSyncThemes.value,
    includeBackgrounds: settings.webdavSyncBackgrounds.value,
  })
}

export async function uploadDesktopSettingsSnapshot(): Promise<DesktopSettingsUploadResult> {
  const settings = useSettings()
  if (!settings.webdavUrl.value) {
    return {
      uploaded: false,
      skipped: true,
      message: '未配置 WebDAV 地址',
      settingsCount: 0,
      backgroundsUploaded: 0,
      backgroundsFailed: 0,
    }
  }
  if (
    !settings.webdavSyncUISettings.value &&
    !settings.webdavSyncThemes.value &&
    !settings.webdavSyncBackgrounds.value
  ) {
    return {
      uploaded: false,
      skipped: true,
      message: '未开启桌面设置同步',
      settingsCount: 0,
      backgroundsUploaded: 0,
      backgroundsFailed: 0,
    }
  }

  const snapshot = await buildDesktopSettingsSnapshot()
  const { auth, desktopSettingsBaseUrl } = await ensurePacilReadStructure({
    includeDesktopSettings: true,
    includeDesktopSettingsBackgrounds: settings.webdavSyncBackgrounds.value,
  })

  let backgroundsUploaded = 0
  let backgroundsFailed = 0
  for (const background of snapshot.backgroundUploads) {
    const upload = await window.electronAPI.webdav.uploadFile(
      background.localPath,
      `${desktopSettingsBaseUrl}backgrounds/${background.remoteFileName}`,
      auth
    )
    if (upload?.success) backgroundsUploaded += 1
    else backgroundsFailed += 1
  }

  const remoteUrl = `${desktopSettingsBaseUrl}${DESKTOP_SETTINGS_FILE_NAME}`
  const response = await window.electronAPI.webdav.request({
    url: remoteUrl,
    method: 'PUT',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(snapshot.payload, null, 2),
  })

  if (response.error) throw new Error(response.error)
  if (!response.status || response.status < 200 || response.status >= 300) {
    throw new Error(`上传桌面设置失败 (HTTP ${response.status})`)
  }

  const verify = await window.electronAPI.webdav.request({
    url: remoteUrl,
    method: 'GET',
    headers: { Authorization: `Basic ${auth}` },
  })
  if (verify.error) throw new Error(verify.error)
  if (verify.status !== 200) {
    throw new Error(`桌面设置上传后未能在云端确认 (HTTP ${verify.status})`)
  }

  return {
    uploaded: true,
    skipped: false,
    remoteUrl,
    settingsCount: Object.keys(snapshot.payload.settings).length,
    backgroundsUploaded,
    backgroundsFailed,
  }
}

function replaceBackgroundPlaceholders(
  settingsMap: Record<string, string>,
  tokenToLocalFileUrl: Record<string, string>
): Record<string, string> {
  const nextSettings = { ...settingsMap }

  if (nextSettings.bgImage) {
    const token = readBackgroundPlaceholder(nextSettings.bgImage)
    if (token) nextSettings.bgImage = tokenToLocalFileUrl[token] || ''
  }

  if (nextSettings.custom_themes) {
    try {
      const themes = JSON.parse(nextSettings.custom_themes)
      if (Array.isArray(themes)) {
        nextSettings.custom_themes = JSON.stringify(
          themes.map((theme) => {
            if (!theme || typeof theme !== 'object') return theme
            const nextTheme = { ...theme }
            if (typeof nextTheme.bgImage === 'string') {
              const token = readBackgroundPlaceholder(nextTheme.bgImage)
              if (token) nextTheme.bgImage = tokenToLocalFileUrl[token] || ''
            }
            return nextTheme
          })
        )
      }
    } catch (_) {}
  }

  return nextSettings
}

export async function restoreDesktopSettingsSnapshot(): Promise<{
  applied: boolean
  message?: string
  settingsCount: number
  backgroundsDownloaded: number
  backgroundsMissing: number
}> {
  const settings = useSettings()
  if (!settings.webdavUrl.value) {
    return {
      applied: false,
      message: '未配置 WebDAV 地址',
      settingsCount: 0,
      backgroundsDownloaded: 0,
      backgroundsMissing: 0,
    }
  }

  const { auth, baseUrl, desktopSettingsDir } = await getWebDavContext()
  const remoteUrl = `${baseUrl}${desktopSettingsDir}/${DESKTOP_SETTINGS_FILE_NAME}`
  const response = await window.electronAPI.webdav.request({
    url: remoteUrl,
    method: 'GET',
    headers: { Authorization: `Basic ${auth}` },
  })

  if (response.status === 404) {
    return {
      applied: false,
      message: '云端没有桌面设置文件，已保留当前设置',
      settingsCount: 0,
      backgroundsDownloaded: 0,
      backgroundsMissing: 0,
    }
  }
  if (response.error) throw new Error(response.error)
  if (response.status !== 200 || !response.data) {
    throw new Error(`读取桌面设置失败 (HTTP ${response.status})`)
  }

  const payload = JSON.parse(response.data) as DesktopSettingsPayload
  if (payload.platform !== 'desktop' || payload.schemaVersion !== DESKTOP_SETTINGS_SCHEMA_VERSION) {
    throw new Error('桌面设置文件格式不兼容')
  }

  const tokenToLocalFileUrl: Record<string, string> = {}
  let backgroundsDownloaded = 0
  let backgroundsMissing = 0
  if (settings.webdavSyncBackgrounds.value && Array.isArray(payload.backgroundFiles)) {
    const appDataPath = await window.electronAPI.app.getPath('userData')
    for (const file of payload.backgroundFiles) {
      const localPath = `${appDataPath}/desktop-bg-${file.remoteFileName}`
      const download = await window.electronAPI.webdav.downloadFile(
        `${baseUrl}${desktopSettingsDir}/backgrounds/${file.remoteFileName}`,
        localPath,
        auth
      )
      if (download.success) {
        tokenToLocalFileUrl[file.token] = localPathToFileUrl(localPath)
        backgroundsDownloaded += 1
      } else {
        backgroundsMissing += 1
      }
    }
  }

  const payloadSettings = payload.settings || {}
  const allowedSettings: Record<string, string> = {}
  for (const [key, value] of Object.entries(payloadSettings)) {
    if (shouldIncludeSettingKey(key, { includeUi: true, includeThemes: true })) {
      allowedSettings[key] = String(value)
    }
  }

  const nextSettings = replaceBackgroundPlaceholders(allowedSettings, tokenToLocalFileUrl)
  await saveSettingsMap(nextSettings)
  await settings.loadAllSettings()

  return {
    applied: true,
    settingsCount: Object.keys(nextSettings).length,
    backgroundsDownloaded,
    backgroundsMissing,
  }
}
