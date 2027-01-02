<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import {
  buildReadingReportRange,
  createAnnualReadingReport,
  createReadingPeriodReport,
  fetchAllReadingStatRecords,
  fetchReadingCalendar,
  fetchReadingDayRecords,
  fetchReadingHabitInsights,
  fetchReadingStatsBookDetail,
  fetchReadingStatsBookRank,
  formatDuration,
  getReadingStatsSyncSummary,
  isAtLatestReadingPeriod,
  mergeRemoteReadingStats,
  shiftReadingAnchorDate,
  type ReadingCalendarSummary,
  type ReadingHabitInsights,
  type ReadingPeriodReport,
  type ReadingReportPeriod,
  type ReadingStatRecordView,
  type ReadingStatsBookDetail,
  type ReadingStatsBookRankItem,
  type ReadingStatsMonthMode,
  type ReadingStatsPeriod,
  type ReadingStatsSyncSummary,
  type ReadingStatsWeekMode,
  type ReadingStatsYearMode,
} from '../composables/useReadingStats'
import { useAppTheme } from '../composables/useAppTheme'
import { useSettings } from '../composables/useSettings'
import { notifyError } from '../composables/useNotifications'
import {
  isAnnualReportMetricKey,
  sanitizeAnnualReportMetrics,
  toDateString,
  type AnnualReadingReport,
  type AnnualReportMetricKey,
} from '../utils/readingInsights'
import AppIcon from './common/AppIcon.vue'
import BookCover from './common/BookCover.vue'
import ReadingTrendChart from './stats/ReadingTrendChart.vue'
import ReadingDayDetailPanel from './stats/ReadingDayDetailPanel.vue'
import ReportStudioModal from './stats/ReportStudioModal.vue'
import ReadingRecordsModal from './stats/ReadingRecordsModal.vue'

const annualReportMetricStorageKey = (scope: 'global' | 'book') => (
  `pacilread.annual_report.${scope}_metrics`
)

const props = defineProps<{
  bookId: number | null
}>()

const emit = defineEmits<{
  (e: 'back'): void
  (e: 'open-book-stats', bookId: number): void
}>()

const loading = ref(true)
const syncing = ref(false)
const syncStatusText = ref('')
const selectedPeriod = ref<ReadingStatsPeriod>('week')
const selectedWeekMode = ref<ReadingStatsWeekMode>('calendarWeek')
const selectedMonthMode = ref<ReadingStatsMonthMode>('calendarMonth')
const selectedYearMode = ref<ReadingStatsYearMode>('calendarYear')
const anchorDate = ref<string>(toDateString(new Date()))

const bookDetail = ref<ReadingStatsBookDetail | null>(null)
const ranking = ref<ReadingStatsBookRankItem[]>([])
const bookPeriodRecords = ref<ReadingStatRecordView[]>([])
const calendar = ref<ReadingCalendarSummary>({ days: [], longestStreak: 0 })
const habits = ref<ReadingHabitInsights | null>(null)
const currentPeriodReport = ref<ReadingPeriodReport | null>(null)
const syncSummary = ref<ReadingStatsSyncSummary | null>(null)

// Interactive day selection (from trend chart or heatmap)
const selectedDayDate = ref('')
const dayRecords = ref<ReadingStatRecordView[]>([])
const dayRecordsLoading = ref(false)

// Modals
const showReportStudio = ref(false)
const reportStudioLoading = ref(false)
const studioReport = ref<AnnualReadingReport | ReadingPeriodReport | null>(null)
const selectedAnnualMetrics = ref<AnnualReportMetricKey[]>([])
const showRecordsModal = ref(false)

const { resolvedBucket, appUiMode } = useAppTheme()
const isModern = computed(() => appUiMode.value === 'modern')
const { webdavUrl, webdavSyncReadingStats } = useSettings()

const periodOptions: Array<{ value: ReadingStatsPeriod; label: string }> = [
  { value: 'today', label: '本日' },
  { value: 'week', label: '本周' },
  { value: 'month', label: '本月' },
  { value: 'year', label: '本年' },
]

const weekModeOptions: Array<{ value: ReadingStatsWeekMode; label: string }> = [
  { value: 'calendarWeek', label: '自然周' },
  { value: 'last7Days', label: '近 7 天' },
]

const monthModeOptions: Array<{ value: ReadingStatsMonthMode; label: string }> = [
  { value: 'calendarMonth', label: '自然月' },
  { value: 'last30Days', label: '近 30 天' },
]

const yearModeOptions: Array<{ value: ReadingStatsYearMode; label: string }> = [
  { value: 'calendarYear', label: '自然年' },
  { value: 'last365Days', label: '近 365 天' },
]

let syncRunId = 0
let syncStatusTimer: number | null = null

const headerTitle = computed(() => (props.bookId ? '单书阅读统计' : '阅读统计'))
const headerDescription = computed(() => (
  props.bookId
    ? '追踪本书阅读节奏、预计读完进度与每日明细'
    : '按周期回溯阅读轨迹，发现习惯洞察并生成分享报告'
))

const canSyncReadingStats = computed(() => (
  Boolean(webdavUrl.value.trim()) && webdavSyncReadingStats.value
))

const reportPeriodKey = computed<ReadingReportPeriod>(() => (
  selectedPeriod.value === 'today' ? 'day' : selectedPeriod.value
))

const currentRange = computed(() => buildReadingReportRange(reportPeriodKey.value, {
  weekMode: selectedWeekMode.value,
  monthMode: selectedMonthMode.value,
  yearMode: selectedYearMode.value,
  anchorDate: anchorDate.value,
}))

const isAtLatest = computed(() => isAtLatestReadingPeriod(reportPeriodKey.value, anchorDate.value, {
  weekMode: selectedWeekMode.value,
  monthMode: selectedMonthMode.value,
  yearMode: selectedYearMode.value,
}))

const periodNavLabel = computed(() => {
  const r = currentRange.value
  if (r.period === 'day') return r.startDate
  if (r.period === 'year' && r.yearMode === 'calendarYear') return `${r.startDate.slice(0, 4)} 年`
  if (r.period === 'month' && r.monthMode === 'calendarMonth') {
    const [y, m] = r.startDate.split('-')
    return `${y} 年 ${Number(m)} 月`
  }
  return `${r.startDate.slice(5)} ~ ${r.endDate.slice(5)}`
})

const periodTransitionKey = computed(() => (
  `${selectedPeriod.value}:${selectedWeekMode.value}:${selectedMonthMode.value}:${selectedYearMode.value}:${anchorDate.value}:${props.bookId ?? 'global'}`
))

const currentReportHasData = computed(() => {
  const r = currentPeriodReport.value
  return Boolean(r && (r.totalSeconds > 0 || r.totalChars > 0 || r.readingDays > 0))
})

const trendChartTitle = computed(() => {
  if (selectedPeriod.value === 'year') return '月度阅读趋势'
  if (selectedPeriod.value === 'today') return '近 7 天阅读节律'
  return '周期阅读趋势'
})

const trendChartItems = computed(() => {
  const r = currentPeriodReport.value
  if (!r) return []
  if (r.period === 'year') {
    return r.monthly.map(m => ({
      key: m.month,
      label: `${Number(m.month.slice(5))}月`,
      fullLabel: m.month,
      durationSeconds: m.totalSeconds,
      charCount: m.charCount,
      selectable: false,
    }))
  }
  const src = r.rhythmDaily.length > 0 ? r.rhythmDaily : r.daily
  return src.map(d => ({
    key: d.date,
    label: d.date.slice(5),
    fullLabel: d.date,
    durationSeconds: d.durationSeconds,
    charCount: d.charCount,
    selectable: true,
  }))
})

const formatCompactNumber = (value: number) => {
  const safe = Math.max(0, Math.round(value))
  if (safe >= 10000) {
    const wan = safe / 10000
    return `${wan >= 100 ? Math.round(wan) : wan.toFixed(1)}万`
  }
  return safe.toLocaleString('zh-CN')
}

const formatSpeed = (value: number) => `${Math.round(value)} 字/分钟`

const formatEstimate = (seconds: number | null) => {
  if (seconds === null) return '数据不足'
  if (seconds <= 0) {
    if (bookDetail.value && bookDetail.value.readingStatus !== 'finished') {
      return '待计算'
    }
    return '已读完'
  }
  return formatDuration(seconds)
}

const bookStatusLabel = (status: string) => {
  if (status === 'finished') return '已读完'
  if (status === 'unread') return '未开始'
  return '阅读中'
}

const rankSharePercent = (seconds: number) => {
  const total = Math.max(currentPeriodReport.value?.totalSeconds || 0, 1)
  return Math.max(4, Math.round((seconds / total) * 100))
}

const deltaText = computed(() => {
  const delta = habits.value?.deltaPercent
  if (delta === null || delta === undefined) return ''
  if (delta === 0) return '与上期持平'
  return delta > 0 ? `较上期 +${delta}%` : `较上期 ${delta}%`
})

const habitSummaryLine = computed(() => {
  const h = habits.value
  if (!h || h.activeDays === 0) return '当前周期还没有阅读记录，开启一本书就能看到习惯分析。'
  const parts: string[] = [`活跃率 ${h.activeRatePercent}%`]
  if (h.favoriteWeekdayLabel) parts.push(`最常在${h.favoriteWeekdayLabel}阅读`)
  if (h.peakDay) parts.push(`峰值 ${h.peakDay.date.slice(5)}`)
  return parts.join(' · ')
})

const calendarCells = computed(() => calendar.value.days)

const calendarIntensity = (seconds: number) => {
  if (seconds <= 0) return 0
  if (seconds < 10 * 60) return 1
  if (seconds < 30 * 60) return 2
  if (seconds < 60 * 60) return 3
  return 4
}

const setSyncStatus = (message: string, autoClear = false) => {
  syncStatusText.value = message
  if (syncStatusTimer !== null) {
    window.clearTimeout(syncStatusTimer)
    syncStatusTimer = null
  }
  if (autoClear && message) {
    syncStatusTimer = window.setTimeout(() => {
      syncStatusText.value = ''
      syncStatusTimer = null
    }, 3500)
  }
}

const loadDayDetail = async (date: string) => {
  if (!date) {
    dayRecords.value = []
    return
  }
  dayRecordsLoading.value = true
  try {
    dayRecords.value = await fetchReadingDayRecords(date, props.bookId)
  } finally {
    dayRecordsLoading.value = false
  }
}

const selectDate = (date: string) => {
  if (selectedDayDate.value === date) {
    selectedDayDate.value = ''
    dayRecords.value = []
    return
  }
  selectedDayDate.value = date
  void loadDayDetail(date)
}

const loadData = async (options: { showLoading?: boolean } = {}) => {
  const showLoading = options.showLoading ?? true
  if (showLoading) loading.value = true
  try {
    const r = currentRange.value
    const [cal, habitRes, reportRes, sumRes] = await Promise.all([
      fetchReadingCalendar(props.bookId, { days: 90 }),
      fetchReadingHabitInsights({
        period: reportPeriodKey.value,
        weekMode: selectedWeekMode.value,
        monthMode: selectedMonthMode.value,
        yearMode: selectedYearMode.value,
        anchorDate: anchorDate.value,
        bookId: props.bookId,
      }),
      createReadingPeriodReport({
        period: reportPeriodKey.value,
        weekMode: selectedWeekMode.value,
        monthMode: selectedMonthMode.value,
        yearMode: selectedYearMode.value,
        anchorDate: anchorDate.value,
        bookId: props.bookId,
      }),
      getReadingStatsSyncSummary(),
    ])
    calendar.value = cal
    habits.value = habitRes
    currentPeriodReport.value = reportRes
    syncSummary.value = sumRes

    if (props.bookId) {
      const [detail, recs] = await Promise.all([
        fetchReadingStatsBookDetail(props.bookId),
        fetchAllReadingStatRecords(props.bookId, { start: r.startDate, end: r.endDate }),
      ])
      bookDetail.value = detail
      bookPeriodRecords.value = recs
      ranking.value = []
    } else {
      bookDetail.value = null
      bookPeriodRecords.value = []
      ranking.value = await fetchReadingStatsBookRank(selectedPeriod.value, {
        weekMode: selectedWeekMode.value,
        monthMode: selectedMonthMode.value,
        yearMode: selectedYearMode.value,
        anchorDate: anchorDate.value,
      })
    }

    if (selectedDayDate.value) {
      await loadDayDetail(selectedDayDate.value)
    }
  } finally {
    if (showLoading) loading.value = false
  }
}

const syncAndReload = async (source: 'auto' | 'manual' = 'manual') => {
  const runId = ++syncRunId
  if (!canSyncReadingStats.value) {
    if (source === 'manual') setSyncStatus('未启用云端统计同步，当前展示本地数据', true)
    return
  }
  syncing.value = true
  setSyncStatus('正在同步云端统计...')
  try {
    const mergedCount = await mergeRemoteReadingStats()
    if (runId !== syncRunId) return
    await loadData({ showLoading: false })
    setSyncStatus(mergedCount > 0 ? '已合并云端统计，数据已刷新' : '已是最新云端统计', true)
  } catch (error) {
    if (runId !== syncRunId) return
    console.error('Reading stats sync failed:', error)
    setSyncStatus('云端同步失败，已展示本地数据', true)
  } finally {
    if (runId === syncRunId) syncing.value = false
  }
}

const shiftPeriod = (delta: number) => {
  if (delta > 0 && isAtLatest.value) return
  anchorDate.value = shiftReadingAnchorDate(reportPeriodKey.value, anchorDate.value, delta, {
    weekMode: selectedWeekMode.value,
    monthMode: selectedMonthMode.value,
    yearMode: selectedYearMode.value,
  })
}

const jumpToToday = () => {
  anchorDate.value = toDateString(new Date())
}

const readStoredAnnualMetrics = (scope: 'global' | 'book'): AnnualReportMetricKey[] => {
  try {
    const raw = window.localStorage.getItem(annualReportMetricStorageKey(scope))
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item): item is AnnualReportMetricKey => typeof item === 'string' && isAnnualReportMetricKey(item))
  } catch {
    return []
  }
}

const handleUpdateAnnualMetrics = (metrics: AnnualReportMetricKey[]) => {
  selectedAnnualMetrics.value = metrics
  try {
    const scope = props.bookId ? 'book' : 'global'
    window.localStorage.setItem(annualReportMetricStorageKey(scope), JSON.stringify(metrics))
  } catch {}
}

const openReportStudio = async () => {
  showReportStudio.value = true
  reportStudioLoading.value = true
  try {
    if (selectedPeriod.value === 'year' && selectedYearMode.value === 'calendarYear') {
      const year = Number(currentRange.value.startDate.slice(0, 4))
      const report = await createAnnualReadingReport(year, { bookId: props.bookId })
      studioReport.value = report
      const stored = readStoredAnnualMetrics(report.scope)
      selectedAnnualMetrics.value = sanitizeAnnualReportMetrics(report, stored)
    } else {
      studioReport.value = await createReadingPeriodReport({
        period: reportPeriodKey.value,
        weekMode: selectedWeekMode.value,
        monthMode: selectedMonthMode.value,
        yearMode: selectedYearMode.value,
        anchorDate: anchorDate.value,
        bookId: props.bookId,
      })
      selectedAnnualMetrics.value = []
    }
  } catch (err) {
    notifyError(err instanceof Error ? err.message : '准备报告预览失败')
    showReportStudio.value = false
  } finally {
    reportStudioLoading.value = false
  }
}

watch(
  [selectedPeriod, selectedWeekMode, selectedMonthMode, selectedYearMode, anchorDate, () => props.bookId],
  () => {
    void loadData({ showLoading: false })
  },
)

onMounted(async () => {
  await loadData()
  void syncAndReload('auto')
})

onUnmounted(() => {
  syncRunId += 1
  if (syncStatusTimer !== null) {
    window.clearTimeout(syncStatusTimer)
    syncStatusTimer = null
  }
})
</script>

<template>
  <div class="pt-6" :class="isModern ? 'stats-modern pb-4' : 'pb-20'">
    <!-- Top Header -->
    <div class="flex flex-wrap items-start justify-between gap-4 mb-6">
      <div class="min-w-0">
        <div class="flex items-center gap-3 mb-1.5">
          <button
            v-if="props.bookId !== null"
            data-testid="stats-back-button"
            type="button"
            class="app-button px-3 text-[13px] inline-flex items-center gap-1.5"
            :class="isModern ? 'modern-ctrl-md' : 'py-1.5'"
            @click="emit('back')"
          >
            <AppIcon v-if="isModern" name="arrow-left" :size="15" />
            <span>返回</span>
          </button>
          <h2 class="app-title text-[22px] font-semibold">{{ headerTitle }}</h2>
        </div>
        <p class="app-muted text-[13px]">{{ headerDescription }}</p>
        <p v-if="syncStatusText" class="text-[12px] app-accent-text mt-1.5 flex items-center gap-1.5">
          <AppIcon v-if="syncing" name="loader" :size="12" class="animate-spin" />
          <span>{{ syncStatusText }}</span>
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          data-testid="stats-records-button"
          class="app-button px-3.5 text-[12.5px] inline-flex items-center gap-1.5 relative"
          :class="isModern ? 'modern-ctrl-md' : 'py-2'"
          @click="showRecordsModal = true"
        >
          <AppIcon :name="syncing ? 'loader' : 'cloud'" :size="14" :class="{ 'animate-spin': syncing }" />
          <span>同步与记录</span>
          <span
            v-if="syncSummary && syncSummary.anomalousCount > 0"
            class="ml-0.5 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-white text-[10px] font-bold leading-none inline-flex items-center justify-center"
            :title="`${syncSummary.anomalousCount} 条疑似异常记录`"
          >
            {{ syncSummary.anomalousCount }}
          </span>
        </button>

        <button
          type="button"
          data-testid="stats-open-report-studio"
          class="app-button app-button-primary px-4 text-[12.5px] inline-flex items-center gap-1.5 disabled:opacity-45"
          :class="isModern ? 'modern-ctrl-md' : 'py-2'"
          :disabled="!currentReportHasData"
          @click="openReportStudio"
        >
          <AppIcon name="image" :size="14" />
          <span>生成报告</span>
        </button>
      </div>
    </div>

    <!-- Period Segmented Bar + History Navigation -->
    <div class="flex flex-wrap items-center justify-between gap-2.5 mb-5">
      <div class="flex flex-wrap items-center gap-2">
        <div class="period-toggle" aria-label="统计范围">
          <button
            v-for="option in periodOptions"
            :key="option.value"
            type="button"
            class="period-toggle-button"
            :class="{ 'is-active': selectedPeriod === option.value }"
            @click="selectedPeriod = option.value"
          >
            {{ option.label }}
          </button>
        </div>

        <Transition name="stats-chip" mode="out-in">
          <div v-if="selectedPeriod === 'week'" key="mode-week" class="week-mode-toggle" aria-label="周统计口径">
            <button
              v-for="opt in weekModeOptions"
              :key="opt.value"
              type="button"
              class="week-mode-button"
              :class="{ 'is-active': selectedWeekMode === opt.value }"
              @click="selectedWeekMode = opt.value"
            >
              {{ opt.label }}
            </button>
          </div>
          <div v-else-if="selectedPeriod === 'month'" key="mode-month" class="week-mode-toggle" aria-label="月统计口径">
            <button
              v-for="opt in monthModeOptions"
              :key="opt.value"
              type="button"
              class="week-mode-button"
              :class="{ 'is-active': selectedMonthMode === opt.value }"
              @click="selectedMonthMode = opt.value"
            >
              {{ opt.label }}
            </button>
          </div>
          <div v-else-if="selectedPeriod === 'year'" key="mode-year" class="week-mode-toggle" aria-label="年统计口径">
            <button
              v-for="opt in yearModeOptions"
              :key="opt.value"
              type="button"
              class="week-mode-button"
              :class="{ 'is-active': selectedYearMode === opt.value }"
              @click="selectedYearMode = opt.value"
            >
              {{ opt.label }}
            </button>
          </div>
        </Transition>
      </div>

      <!-- History Pager -->
      <div class="flex items-center gap-1.5 flex-wrap">
        <div class="history-pager" role="group" aria-label="历史周期翻页">
          <button
            type="button"
            data-testid="stats-prev-period"
            class="history-btn"
            title="上一周期"
            aria-label="上一周期"
            @click="shiftPeriod(-1)"
          >
            <AppIcon name="chevron-left" :size="15" />
          </button>
          <span class="history-label font-mono">{{ periodNavLabel }}</span>
          <button
            type="button"
            data-testid="stats-next-period"
            class="history-btn"
            title="下一周期"
            aria-label="下一周期"
            :disabled="isAtLatest"
            @click="shiftPeriod(1)"
          >
            <AppIcon name="chevron-right" :size="15" />
          </button>
        </div>

        <Transition name="stats-chip">
          <button
            v-if="!isAtLatest"
            type="button"
            data-testid="stats-jump-today"
            class="app-button px-2.5 h-[32px] text-[12px] !rounded-full"
            @click="jumpToToday"
          >
            回到今天
          </button>
        </Transition>
      </div>
    </div>

    <!-- Single-Book Hero Card -->
    <div v-if="bookDetail" class="app-card p-5 mb-5">
      <div class="flex flex-col sm:flex-row sm:items-center gap-4">
        <BookCover
          class="w-[72px] h-[100px] rounded-[12px] shrink-0 border border-[var(--app-border)]"
          :cover-path="bookDetail.coverPath"
          :title="bookDetail.title"
        />
        <div class="flex-1 min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <h3 class="text-[18px] font-semibold app-title truncate">{{ bookDetail.title }}</h3>
            <span class="app-badge is-active px-2 py-0.5 text-[10.5px]">{{ bookStatusLabel(bookDetail.readingStatus) }}</span>
          </div>
          <div class="text-[12.5px] app-muted mt-0.5">{{ bookDetail.author || '未知作者' }}</div>

          <div class="mt-3">
            <div class="flex items-center justify-between text-[11.5px] app-muted mb-1">
              <span>进度：第 {{ bookDetail.progressIndex + 1 }} / {{ Math.max(bookDetail.chapterCount, 1) }} 章</span>
              <span class="font-mono font-semibold app-title">{{ bookDetail.progressPercent }}%</span>
            </div>
            <div class="h-1.5 rounded-full bg-[var(--app-surface-secondary)] overflow-hidden">
              <div class="h-full rounded-full bg-[var(--app-accent)] transition-all duration-300" :style="{ width: `${bookDetail.progressPercent}%` }"></div>
            </div>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-3.5 text-[12px]">
            <div class="mini-kpi">
              <span>本书累计时长</span>
              <strong>{{ formatDuration(bookDetail.totalBookSeconds) }}</strong>
            </div>
            <div class="mini-kpi">
              <span>累计阅读天数</span>
              <strong>{{ bookDetail.totalReadingDays }} 天</strong>
            </div>
            <div class="mini-kpi">
              <span>近 7 日速度</span>
              <strong>{{ bookDetail.speed.hasEnoughData ? formatSpeed(bookDetail.speed.charsPerMinute) : '数据不足' }}</strong>
            </div>
            <div class="mini-kpi">
              <span>预计读完</span>
              <strong>{{ formatEstimate(bookDetail.estimate.remainingSeconds) }}</strong>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div v-if="loading" class="py-20 text-center app-muted flex flex-col items-center gap-3">
      <div class="app-progress-ring w-9 h-9 border-[3px] rounded-full animate-spin"></div>
      <span class="text-[13px]">正在整理阅读统计...</span>
    </div>

    <div v-else class="space-y-5">
      <!-- KPI Overview + Habit Insights 2-column Grid -->
      <div class="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-5">
        <!-- Primary KPI Card -->
        <div class="app-card p-5 flex flex-col justify-between">
          <Transition name="stats-swap" mode="out-in">
            <div :key="periodTransitionKey">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="text-[12.5px] app-muted">{{ currentRange.title }} · 阅读总时长</span>
                <span
                  v-if="deltaText"
                  class="px-2 py-0.5 rounded-full text-[11px] font-semibold"
                  :class="(habits?.deltaPercent ?? 0) > 0
                    ? 'bg-emerald-500/15 text-emerald-500'
                    : (habits?.deltaPercent ?? 0) < 0
                      ? 'bg-amber-500/15 text-amber-500'
                      : 'app-badge'"
                >
                  {{ deltaText }}
                </span>
              </div>

              <div class="text-[32px] sm:text-[36px] font-bold app-title tracking-tight mt-2 tabular-nums">
                {{ formatDuration(currentPeriodReport?.totalSeconds || 0) }}
              </div>

              <div class="grid grid-cols-3 gap-2.5 mt-5">
                <div class="mini-kpi">
                  <span>阅读字数</span>
                  <strong>{{ formatCompactNumber(currentPeriodReport?.totalChars || 0) }} 字</strong>
                </div>
                <div class="mini-kpi">
                  <span>活跃天数</span>
                  <strong>{{ currentPeriodReport?.readingDays || 0 }} 天</strong>
                </div>
                <div class="mini-kpi">
                  <span>最长连续</span>
                  <strong>{{ currentPeriodReport?.longestStreak || 0 }} 天</strong>
                </div>
              </div>
            </div>
          </Transition>
        </div>

        <!-- Habit Insights Card -->
        <div class="app-card p-5 flex flex-col justify-between gap-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <AppIcon name="flame" :size="16" class="text-[var(--app-accent)]" />
              <span class="text-[14.5px] font-semibold app-title">阅读习惯洞察</span>
            </div>
            <span class="text-[11px] app-muted">{{ habits?.favoriteWeekdayLabel ? `偏好 ${habits.favoriteWeekdayLabel}` : '暂无偏好' }}</span>
          </div>

          <div class="grid grid-cols-2 gap-2.5">
            <div class="mini-kpi">
              <span>活跃日均</span>
              <strong>{{ formatDuration(habits?.activeDayAvgSeconds || 0) }}</strong>
            </div>
            <button
              type="button"
              class="mini-kpi text-left transition-colors hover:border-[var(--app-accent)] disabled:opacity-60"
              :disabled="!habits?.peakDay"
              @click="habits?.peakDay && selectDate(habits.peakDay.date)"
            >
              <span>峰值阅读日</span>
              <strong>{{ habits?.peakDay ? `${habits.peakDay.date.slice(5)} · ${formatDuration(habits.peakDay.durationSeconds)}` : '暂无' }}</strong>
            </button>
          </div>

          <!-- Weekday Distribution Mini Bars -->
          <div class="weekday-bars" aria-label="星期阅读分布">
            <div v-for="w in (habits?.weekdayDistribution || [])" :key="w.weekday" class="weekday-col">
              <div class="weekday-track">
                <div
                  class="weekday-fill"
                  :class="{ 'is-top': habits?.favoriteWeekdayLabel === w.label && w.totalSeconds > 0 }"
                  :style="{ height: w.totalSeconds > 0 ? `${Math.max(12, Math.round(w.ratio * 100))}%` : '4px' }"
                ></div>
              </div>
              <span class="weekday-lbl" :class="{ 'is-top': habits?.favoriteWeekdayLabel === w.label && w.totalSeconds > 0 }">
                {{ w.label.replace('周', '') }}
              </span>
            </div>
          </div>

          <p class="text-[11.5px] app-muted leading-relaxed">{{ habitSummaryLine }}</p>
        </div>
      </div>

      <!-- Interactive Trend Bar Chart -->
      <ReadingTrendChart
        :title="trendChartTitle"
        :subtitle="currentRange.rangeTitle"
        :items="trendChartItems"
        :selected-date="selectedDayDate"
        @select-date="selectDate"
      />

      <!-- Interactive 90-Day Heatmap -->
      <div class="app-card p-5">
        <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <div class="text-[15px] font-semibold app-title">近 90 天阅读热力图</div>
            <div class="text-[12px] app-muted mt-0.5">
              最长连续 {{ calendar.longestStreak }} 天 · 点击任意日期查看当日书籍与记录
            </div>
          </div>
          <div class="flex items-center gap-1 text-[10px] app-muted" aria-hidden="true">
            <span>少</span>
            <span v-for="lvl in [0, 1, 2, 3, 4]" :key="lvl" class="calendar-legend-cell" :class="`is-${lvl}`"></span>
            <span>多</span>
          </div>
        </div>
        <div class="calendar-grid">
          <button
            v-for="day in calendarCells"
            :key="day.date"
            type="button"
            class="calendar-cell"
            :class="[`is-${calendarIntensity(day.durationSeconds)}`, { 'is-selected': selectedDayDate === day.date }]"
            :title="`${day.date} · ${formatDuration(day.durationSeconds)} · ${day.charCount} 字`"
            :aria-label="`${day.date} ${formatDuration(day.durationSeconds)}`"
            @click="selectDate(day.date)"
          ></button>
        </div>
      </div>

      <!-- Selected Day Detail Panel -->
      <Transition name="modern-section-swap">
        <ReadingDayDetailPanel
          v-if="selectedDayDate"
          :date="selectedDayDate"
          :records="dayRecords"
          :loading="dayRecordsLoading"
          :is-book-scope="Boolean(props.bookId)"
          @close="selectedDayDate = ''"
          @open-book="emit('open-book-stats', $event)"
          @changed="loadData({ showLoading: false })"
        />
      </Transition>

      <!-- Global Ranking OR Book Daily Records -->
      <template v-if="!props.bookId">
        <div v-if="ranking.length === 0" class="app-card p-10 text-center text-[13px] app-muted">
          当前周期还没有书籍阅读统计记录
        </div>
        <div v-else class="app-card overflow-hidden">
          <div class="px-5 py-4 border-b border-[var(--app-border)] flex flex-wrap items-center justify-between gap-2">
            <div>
              <div class="text-[15px] font-semibold app-title">按书阅读排行</div>
              <div class="text-[12px] app-muted mt-0.5">{{ currentRange.rangeTitle }} · 点击书籍查看单书统计</div>
            </div>
            <span class="app-badge px-2.5 py-0.5 text-[11px]">共 {{ ranking.length }} 本</span>
          </div>
          <TransitionGroup tag="div" name="stats-rank" class="app-divide-y relative">
            <button
              v-for="(item, idx) in ranking"
              :key="item.bookIdentity"
              type="button"
              class="app-row w-full flex items-center gap-3 sm:gap-4 px-4 sm:px-5 py-3.5 text-left transition-transform duration-150 active:scale-[0.995]"
              @click="item.localBookId && emit('open-book-stats', item.localBookId)"
            >
              <span
                class="w-7 h-7 rounded-full flex items-center justify-center text-[12px] font-bold shrink-0 tabular-nums"
                :class="idx < 3 ? 'bg-[var(--app-accent-soft)] text-[var(--app-accent)]' : 'bg-[var(--app-surface-secondary)] app-muted'"
              >
                {{ idx + 1 }}
              </span>
              <BookCover
                class="w-11 h-[60px] rounded-[9px] shrink-0 border border-[var(--app-border)]"
                :cover-path="item.coverPath"
                :title="item.bookTitle"
              />
              <div class="flex-1 min-w-0">
                <div class="flex items-baseline justify-between gap-2">
                  <div class="text-[14px] font-semibold app-title truncate">{{ item.bookTitle || '未命名书籍' }}</div>
                  <div class="text-[13px] font-semibold app-accent-text shrink-0 tabular-nums">{{ formatDuration(item.totalSeconds) }}</div>
                </div>
                <div class="flex items-center justify-between gap-2 text-[11.5px] app-muted mt-0.5">
                  <span class="truncate">{{ item.bookAuthor || '未知作者' }}</span>
                  <span class="shrink-0 tabular-nums">{{ formatCompactNumber(item.totalChars) }} 字 · {{ rankSharePercent(item.totalSeconds) }}%</span>
                </div>
                <div class="mt-2 h-1.5 rounded-full bg-[var(--app-surface-secondary)] overflow-hidden">
                  <div class="h-full rounded-full bg-[var(--app-accent)] transition-all duration-300" :style="{ width: `${rankSharePercent(item.totalSeconds)}%` }"></div>
                </div>
              </div>
            </button>
          </TransitionGroup>
        </div>
      </template>

      <template v-else>
        <div class="app-card overflow-hidden">
          <div class="px-5 py-4 border-b border-[var(--app-border)] flex flex-wrap items-center justify-between gap-2">
            <div>
              <div class="text-[15px] font-semibold app-title">本书周期阅读记录</div>
              <div class="text-[12px] app-muted mt-0.5">{{ currentRange.rangeTitle }} · 点击任意条目可修正时长</div>
            </div>
            <span class="app-badge px-2.5 py-0.5 text-[11px]">{{ bookPeriodRecords.length }} 条</span>
          </div>
          <div v-if="bookPeriodRecords.length === 0" class="p-8 text-center text-[13px] app-muted">
            当前周期还没有这本书的阅读记录
          </div>
          <div v-else class="app-divide-y">
            <button
              v-for="rec in bookPeriodRecords"
              :key="`${rec.date}-${rec.sourceDeviceId}`"
              type="button"
              class="app-row w-full px-5 py-3 flex items-center justify-between gap-3 text-left"
              @click="selectDate(rec.date)"
            >
              <div class="flex flex-wrap items-center gap-2 min-w-0">
                <span class="font-mono text-[12px] font-semibold app-accent-text">{{ rec.date }}</span>
                <span class="app-badge px-1.5 py-0.5 text-[10px]">{{ rec.isLocalDevice ? '本机' : `设备 ${rec.shortDeviceId}` }}</span>
                <span v-if="rec.isAnomalous" class="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-500">≥8h</span>
              </div>
              <div class="text-right shrink-0">
                <span class="text-[13px] font-semibold app-title">{{ formatDuration(rec.durationSeconds) }}</span>
                <span class="text-[11.5px] app-muted ml-2">{{ formatCompactNumber(rec.charCount) }} 字</span>
              </div>
            </button>
          </div>
        </div>
      </template>
    </div>

    <!-- Report Studio Modal -->
    <ReportStudioModal
      :open="showReportStudio"
      :is-modern="isModern"
      :report="studioReport"
      :loading="reportStudioLoading"
      :default-theme="resolvedBucket === 'dark' ? 'dark' : 'light'"
      :period="reportPeriodKey"
      :week-mode="selectedWeekMode"
      :month-mode="selectedMonthMode"
      :year-mode="selectedYearMode"
      :anchor-date="anchorDate"
      :book-id="props.bookId"
      :selected-metrics="selectedAnnualMetrics"
      @close="showReportStudio = false"
      @update:selected-metrics="handleUpdateAnnualMetrics"
    />

    <!-- Records & Sync Modal -->
    <ReadingRecordsModal
      :open="showRecordsModal"
      :is-modern="isModern"
      :syncing="syncing"
      :book-id="props.bookId"
      @close="showRecordsModal = false"
      @sync-pull="syncAndReload('manual')"
      @changed="loadData({ showLoading: false })"
    />
  </div>
</template>

<style scoped>
.period-toggle,
.week-mode-toggle,
.history-pager {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  height: 32px;
  box-sizing: border-box;
  border: 1px solid var(--app-border);
  border-radius: 999px;
  background: var(--app-surface-secondary);
}

.period-toggle-button,
.week-mode-button {
  height: 26px;
  padding: 0 11px;
  border-radius: 999px;
  color: var(--app-text-muted);
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
  transition: background-color 200ms cubic-bezier(0.22, 1, 0.36, 1), color 180ms ease, transform 140ms cubic-bezier(0.22, 1, 0.36, 1);
}

.period-toggle-button:active,
.week-mode-button:active {
  transform: scale(0.95);
}

.period-toggle-button.is-active,
.week-mode-button.is-active {
  background: var(--app-accent);
  color: var(--app-text-on-primary);
}

.history-btn {
  width: 26px;
  height: 26px;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--app-text-secondary);
  transition: background-color 160ms ease, color 160ms ease, opacity 160ms ease;
}

.history-btn:hover:not(:disabled) {
  background: color-mix(in srgb, var(--app-text) 8%, transparent);
  color: var(--app-text);
}

.history-btn:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.history-label {
  padding: 0 6px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--app-text);
  white-space: nowrap;
}

.mini-kpi {
  min-width: 0;
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid var(--app-border);
  background: var(--app-surface-secondary);
}

.mini-kpi span,
.mini-kpi strong {
  display: block;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mini-kpi span {
  font-size: 11px;
  color: var(--app-text-muted);
}

.mini-kpi strong {
  margin-top: 3px;
  font-size: 13px;
  font-weight: 700;
  color: var(--app-text);
  font-variant-numeric: tabular-nums;
}

.weekday-bars {
  height: 62px;
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 6px;
}

.weekday-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.weekday-track {
  width: 100%;
  flex: 1;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.weekday-fill {
  width: min(100%, 22px);
  border-radius: 5px 5px 2px 2px;
  background: color-mix(in srgb, var(--app-text-muted) 22%, transparent);
  transition: height 280ms cubic-bezier(0.22, 1, 0.36, 1), background-color 180ms ease;
}

.weekday-fill.is-top {
  background: var(--app-accent);
}

.weekday-lbl {
  font-size: 10px;
  color: var(--app-text-muted);
  line-height: 1;
}

.weekday-lbl.is-top {
  color: var(--app-accent);
  font-weight: 700;
}

.calendar-grid {
  display: grid;
  grid-template-columns: repeat(30, minmax(0, 1fr));
  gap: 4px;
}

.calendar-cell {
  aspect-ratio: 1;
  border-radius: 4px;
  padding: 0;
  background: color-mix(in srgb, var(--app-text-muted) 12%, transparent);
  border: 1px solid color-mix(in srgb, var(--app-border) 70%, transparent);
  transition: transform 150ms cubic-bezier(0.22, 1, 0.36, 1), background-color 200ms ease, border-color 160ms ease, box-shadow 160ms ease;
  cursor: pointer;
  position: relative;
}

.calendar-cell:hover {
  transform: scale(1.24);
  border-color: var(--app-accent);
  z-index: 2;
}

.calendar-cell.is-selected {
  border-color: var(--app-accent);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--app-accent) 45%, transparent);
  transform: scale(1.18);
  z-index: 3;
}

.calendar-legend-cell {
  width: 10px;
  height: 10px;
  border-radius: 2px;
  background: color-mix(in srgb, var(--app-text-muted) 12%, transparent);
  border: 1px solid color-mix(in srgb, var(--app-border) 70%, transparent);
}

.calendar-cell.is-1,
.calendar-legend-cell.is-1 { background: color-mix(in srgb, var(--app-accent) 24%, transparent); }
.calendar-cell.is-2,
.calendar-legend-cell.is-2 { background: color-mix(in srgb, var(--app-accent) 42%, transparent); }
.calendar-cell.is-3,
.calendar-legend-cell.is-3 { background: color-mix(in srgb, var(--app-accent) 64%, transparent); }
.calendar-cell.is-4,
.calendar-legend-cell.is-4 { background: color-mix(in srgb, var(--app-accent) 88%, transparent); }

@media (max-width: 720px) {
  .calendar-grid {
    grid-template-columns: repeat(15, minmax(0, 1fr));
  }
}

.stats-chip-enter-active {
  transition: opacity 200ms cubic-bezier(0.22, 1, 0.36, 1), transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

.stats-chip-leave-active {
  transition: opacity 130ms cubic-bezier(0.4, 0, 1, 1), transform 130ms cubic-bezier(0.4, 0, 1, 1);
}

.stats-chip-enter-from {
  opacity: 0;
  transform: translateX(-6px) scale(0.96);
}

.stats-chip-leave-to {
  opacity: 0;
  transform: translateX(4px) scale(0.96);
}

.stats-swap-enter-active {
  transition: opacity 210ms cubic-bezier(0.22, 1, 0.36, 1), transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
}

.stats-swap-leave-active {
  transition: opacity 130ms cubic-bezier(0.4, 0, 1, 1), transform 130ms cubic-bezier(0.4, 0, 1, 1);
}

.stats-swap-enter-from {
  opacity: 0;
  transform: translateY(6px);
}

.stats-swap-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

.stats-rank-move {
  transition: transform 300ms cubic-bezier(0.22, 1, 0.36, 1);
}

.stats-rank-enter-active {
  transition: opacity 220ms cubic-bezier(0.22, 1, 0.36, 1), transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
}

.stats-rank-leave-active {
  transition: opacity 150ms cubic-bezier(0.4, 0, 1, 1), transform 150ms cubic-bezier(0.4, 0, 1, 1);
}

.stats-rank-enter-from,
.stats-rank-leave-to {
  opacity: 0;
  transform: translateY(6px);
}

@media (prefers-reduced-motion: reduce) {
  .stats-chip-enter-active,
  .stats-chip-leave-active,
  .stats-swap-enter-active,
  .stats-swap-leave-active,
  .stats-rank-move,
  .stats-rank-enter-active,
  .stats-rank-leave-active,
  .calendar-cell,
  .weekday-fill {
    transition-duration: 60ms;
  }

  .stats-chip-enter-from,
  .stats-chip-leave-to,
  .stats-swap-enter-from,
  .stats-swap-leave-to,
  .stats-rank-enter-from,
  .stats-rank-leave-to,
  .calendar-cell:hover,
  .calendar-cell.is-selected {
    transform: none;
  }
}
</style>
