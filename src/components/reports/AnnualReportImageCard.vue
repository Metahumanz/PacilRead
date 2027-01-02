<script setup lang="ts">
import { computed } from 'vue'
import {
  buildAnnualReportMetricDisplays,
  type AnnualReadingReport,
  type AnnualReportMetricKey,
  type ReadingPeriodReport,
  type ReportColorTheme,
  type ReportTemplateStyle,
} from '../../utils/readingInsights'

const props = withDefaults(defineProps<{
  report: AnnualReadingReport | ReadingPeriodReport
  template: ReportTemplateStyle
  theme: ReportColorTheme
  aspect?: 'portrait' | 'landscape'
  summaryMetrics?: AnnualReportMetricKey[]
}>(), {
  aspect: 'landscape',
})

const isPortrait = computed(() => props.aspect === 'portrait')
const periodReport = computed(() => ('period' in props.report ? props.report : null))
const annualReport = computed(() => ('period' in props.report ? null : props.report))
const isBookScope = computed(() => props.report.scope === 'book')

const formatHoursNumber = (seconds: number) => {
  const hours = Math.max(0, seconds) / 3600
  if (hours >= 100) return Math.round(hours).toLocaleString('zh-CN')
  return hours.toFixed(1)
}

const formatCharsNumber = (chars: number) => {
  const safeChars = Math.max(0, Math.round(chars))
  if (safeChars >= 10000) {
    const value = safeChars / 10000
    return `${value >= 100 ? Math.round(value) : value.toFixed(1)}万`
  }
  return safeChars.toLocaleString('zh-CN')
}

const formatDurationNatural = (seconds: number) => {
  const safe = Math.max(0, Math.round(seconds))
  if (safe >= 3600) return `${formatHoursNumber(safe)} 小时`
  if (safe >= 60) return `${Math.max(1, Math.round(safe / 60))} 分钟`
  return `${safe} 秒`
}

const formatBookTime = (seconds: number) => {
  const hours = Math.max(0, seconds) / 3600
  if (hours >= 10) return `${Math.round(hours)} 小时`
  if (hours >= 1) return `${hours.toFixed(1)} 小时`
  const minutes = Math.max(1, Math.round(seconds / 60))
  return `${minutes} 分钟`
}

const shortenTitle = (text: string, maxLen = 18) => {
  const trimmed = (text || '').trim()
  if (trimmed.length <= maxLen) return trimmed
  return `${trimmed.slice(0, maxLen - 1)}…`
}

const formatDotDate = (value: string) => value.replace(/-/g, '.')

const periodZhLabel = computed(() => {
  const p = periodReport.value
  const prefix = isBookScope.value ? '单书 · ' : ''
  if (!p) return `${prefix}年度阅读`
  if (p.period === 'day') return `${prefix}每日阅读`
  if (p.period === 'week') return `${prefix}阅读周记`
  if (p.period === 'month') return `${prefix}阅读月志`
  return `${prefix}年度阅读`
})

const issueLabel = computed(() => {
  const p = periodReport.value
  if (!p) return `${annualReport.value?.year || new Date().getFullYear()} 年刊`
  if (p.period === 'day') return formatDotDate(p.endDate)
  if (p.period === 'week') return `${formatDotDate(p.startDate).slice(0, 7)} 周记`
  if (p.period === 'month') {
    if (p.monthMode === 'last30Days') return '近 30 日'
    return `${p.startDate.slice(0, 4)} 年 ${Number(p.startDate.slice(5, 7))} 月`
  }
  if (p.yearMode === 'last365Days') return '近 365 日'
  return `${p.startDate.slice(0, 4)} 年刊`
})

const sealChars = computed<[string, string]>(() => {
  const p = periodReport.value
  if (!p) return ['年', '记']
  if (p.period === 'day') return ['日', '记']
  if (p.period === 'week') return ['周', '记']
  if (p.period === 'month') return ['月', '志']
  return ['年', '记']
})

const reportTitle = computed(() => {
  const p = periodReport.value
  if (p) {
    if (isBookScope.value) return p.bookTitle || '未命名书籍'
    return p.title
  }
  const year = annualReport.value?.year || new Date().getFullYear()
  return isBookScope.value
    ? (props.report.bookTitle || `${year} 单书阅读记录`)
    : `${year} 年度阅读报告`
})

const formattedDateRange = computed(() => {
  const p = periodReport.value
  if (p) {
    if (p.startDate === p.endDate) return formatDotDate(p.startDate)
    return `${formatDotDate(p.startDate)} — ${formatDotDate(p.endDate)}`
  }
  const year = annualReport.value?.year || new Date().getFullYear()
  return `${year}.01.01 — ${year}.12.31`
})

const headerSubLine = computed(() => {
  if (isBookScope.value) {
    const author = props.report.bookAuthor || '未知作者'
    return `${author} · ${formattedDateRange.value}`
  }
  return formattedDateRange.value
})

const footerDateText = computed(() => {
  const p = periodReport.value
  if (p) return formatDotDate(p.endDate)
  return `${annualReport.value?.year || new Date().getFullYear()}.12.31`
})

const editorialNote = computed(() => {
  const hasData = props.report.totalSeconds > 0 || props.report.totalChars > 0 || props.report.readingDays > 0
  if (!hasData) {
    return isBookScope.value
      ? '这一时期暂未记录这本书的阅读足迹。'
      : '这一时期暂未留下阅读记录。'
  }

  const durationText = formatDurationNatural(props.report.totalSeconds)
  const charsText = formatCharsNumber(props.report.totalChars)
  const days = props.report.readingDays

  if (isBookScope.value) {
    const speed = props.report.readingSpeedCharsPerMinute
    const speedText = speed > 0 ? `，平均每分钟约 ${speed.toLocaleString('zh-CN')} 字` : ''
    return `共翻阅 ${days} 天，累计 ${durationText}，约 ${charsText} 字${speedText}。`
  }

  const p = periodReport.value
  let lead = ''
  if (!p || p.period === 'year') {
    lead = p?.yearMode === 'last365Days'
      ? `过去一年里，共有 ${days} 天在读书，累计 ${durationText}，约 ${charsText} 字。`
      : `这一年里，共有 ${days} 天在读书，累计 ${durationText}，约 ${charsText} 字。`
  } else if (p.period === 'month') {
    lead = p.monthMode === 'last30Days'
      ? `这 30 天里，有 ${days} 天翻开了书页，共读 ${durationText}，约 ${charsText} 字。`
      : `这个月里，有 ${days} 天翻开了书页，共读 ${durationText}，约 ${charsText} 字。`
  } else if (p.period === 'week') {
    lead = p.weekMode === 'last7Days'
      ? `过去 7 天里，有 ${days} 天翻开了书页，共读 ${durationText}，约 ${charsText} 字。`
      : `这一周里，有 ${days} 天翻开了书页，共读 ${durationText}，约 ${charsText} 字。`
  } else {
    lead = `这一天共读 ${durationText}，约 ${charsText} 字。`
  }

  const topBook = props.report.topBooks[0]
  if (topBook && topBook.totalSeconds > 0 && (!p || p.period !== 'day')) {
    return `${lead}时间大多留给了《${shortenTitle(topBook.title)}》，占去 ${formatDurationNatural(topBook.totalSeconds)}。`
  }
  return lead
})

const summaryCards = computed(() => {
  if (annualReport.value) {
    return buildAnnualReportMetricDisplays(annualReport.value, props.summaryMetrics || []).slice(0, 3)
  }
  const p = periodReport.value!
  if (isBookScope.value) {
    return [
      { key: 'days', label: '阅读天数', value: String(p.readingDays), unit: '天', kind: 'number' },
      { key: 'streak', label: '最长连续', value: String(p.longestStreak), unit: '天', kind: 'number' },
      {
        key: 'speed',
        label: '平均速度',
        value: p.readingSpeedCharsPerMinute > 0 ? p.readingSpeedCharsPerMinute.toLocaleString('zh-CN') : (p.statusText || '阅读中'),
        unit: p.readingSpeedCharsPerMinute > 0 ? '字/分' : '',
        kind: p.readingSpeedCharsPerMinute > 0 ? 'number' : 'text',
      },
    ]
  }
  return [
    { key: 'days', label: '阅读天数', value: String(p.readingDays), unit: '天', kind: 'number' },
    { key: 'streak', label: '最长连续', value: String(p.longestStreak), unit: '天', kind: 'number' },
    {
      key: 'books',
      label: p.period === 'year' ? '读完书籍' : '涉猎书籍',
      value: String(p.period === 'year' ? p.finishedBooks : p.activeBooks),
      unit: '本',
      kind: 'number',
    },
  ]
})

const rhythmItems = computed(() => {
  const p = periodReport.value
  if (p && p.period !== 'year') {
    const src = p.rhythmDaily.length > 0 ? p.rhythmDaily : p.daily
    const maxSec = Math.max(...src.map(d => d.durationSeconds), 0)
    const denom = Math.max(maxSec, 1)
    const stride = src.length > 16 ? Math.ceil(src.length / 6) : src.length > 9 ? 2 : 1
    let peakAssigned = false
    return src.map((d, idx) => {
      const isPeak = maxSec > 0 && d.durationSeconds === maxSec && !peakAssigned
      if (isPeak) peakAssigned = true
      return {
        key: d.date,
        label: idx % stride === 0 || idx === src.length - 1 ? d.date.slice(5) : '',
        fullLabel: d.date.slice(5),
        seconds: d.durationSeconds,
        pct: d.durationSeconds > 0 ? Math.max(7, Math.round((d.durationSeconds / denom) * 100)) : 2,
        active: d.durationSeconds > 0,
        isPeak,
      }
    })
  }
  const months = props.report.monthly
  const maxSec = Math.max(...months.map(m => m.totalSeconds), 0)
  const denom = Math.max(maxSec, 1)
  let peakAssigned = false
  return months.map(m => {
    const isPeak = maxSec > 0 && m.totalSeconds === maxSec && !peakAssigned
    if (isPeak) peakAssigned = true
    const mLabel = `${Number(m.month.slice(5))}月`
    return {
      key: m.month,
      label: mLabel,
      fullLabel: mLabel,
      seconds: m.totalSeconds,
      pct: m.totalSeconds > 0 ? Math.max(7, Math.round((m.totalSeconds / denom) * 100)) : 2,
      active: m.totalSeconds > 0,
      isPeak,
    }
  })
})

const rhythmTitle = computed(() => {
  const p = periodReport.value
  if (p && p.period === 'day') return '近七日阅读时长'
  if (p && p.period !== 'year') return '每日阅读分布'
  return '月度阅读分布'
})

const peakMetaText = computed(() => {
  const peak = rhythmItems.value.find(item => item.isPeak)
  if (!peak) return '暂无记录'
  return `最高 ${peak.fullLabel} · ${formatBookTime(peak.seconds)}`
})

const topBooks = computed(() => {
  const maxItems = isPortrait.value ? 4 : 3
  const total = Math.max(props.report.totalSeconds, 1)
  return props.report.topBooks.slice(0, maxItems).map((b, idx) => ({
    rank: String(idx + 1).padStart(2, '0'),
    rankPlain: String(idx + 1),
    title: b.title || '未命名书籍',
    author: b.author || '未知作者',
    timeText: formatBookTime(b.totalSeconds),
    charsText: `${formatCharsNumber(b.charCount)} 字`,
    pct: b.totalSeconds > 0 ? Math.max(4, Math.round((b.totalSeconds / total) * 100)) : 0,
  }))
})

const booksHeading = computed(() => (isBookScope.value ? '本书记录' : '常读书目'))
const booksMeta = computed(() => {
  if (isBookScope.value) return props.report.statusText || '阅读中'
  return topBooks.value.length > 0 ? `前 ${topBooks.value.length} 本` : ''
})

const keywordsLine = computed(() => {
  const result: string[] = []
  for (const tag of props.report.topTags.slice(0, 3)) {
    const clean = tag.name.trim()
    if (clean && !result.includes(clean)) result.push(clean)
  }
  for (const series of props.report.topSeries.slice(0, 2)) {
    const clean = series.name.trim()
    if (clean && !result.includes(clean)) result.push(clean)
  }
  for (const author of props.report.topAuthors.slice(0, 2)) {
    const clean = author.name.trim()
    if (clean && !result.includes(clean)) result.push(clean)
  }
  return result.slice(0, 5).join(' / ')
})

const heroHours = computed(() => formatHoursNumber(props.report.totalSeconds))
const heroChars = computed(() => formatCharsNumber(props.report.totalChars))
</script>

<template>
  <div
    data-report-image-root
    class="report-canvas"
    :class="[
      `tpl-${template}`,
      `theme-${theme}`,
      isPortrait ? 'is-portrait' : 'is-landscape',
    ]"
  >
    <!-- ============================================================
         TEMPLATE A: MAGAZINE (刊物特辑 · 瑞士细线网格排版)
         ============================================================ -->
    <div v-if="template === 'magazine'" class="mag-root">
      <div class="mag-masthead">
        <div class="mag-masthead-rule"></div>
        <div class="mag-masthead-row">
          <span class="mag-meta">{{ periodZhLabel }}</span>
          <span class="mag-meta mag-meta-right">{{ issueLabel }}</span>
        </div>
        <div class="mag-masthead-rule thin"></div>
      </div>

      <div class="mag-layout">
        <!-- Left / Top Primary Editorial Column -->
        <section class="mag-col-primary">
          <header class="mag-header">
            <h1 class="mag-title">{{ reportTitle }}</h1>
            <div class="mag-range">{{ headerSubLine }}</div>
          </header>

          <div class="mag-rule"></div>

          <div class="mag-hero-band">
            <div class="mag-hero-main">
              <div class="mag-hero-figure">{{ heroHours }}<span class="mag-hero-unit">小时</span></div>
              <div class="mag-hero-label">累计阅读时长</div>
            </div>
            <div class="mag-hero-aside">
              <div class="mag-kv">
                <span class="mag-kv-label">阅读字数</span>
                <span class="mag-kv-val">{{ heroChars }}<small>字</small></span>
              </div>
              <div v-for="card in summaryCards" :key="card.key" class="mag-kv">
                <span class="mag-kv-label">{{ card.label }}</span>
                <span class="mag-kv-val" :class="{ 'is-text': card.kind === 'text' }">
                  {{ card.value }}<small v-if="card.unit">{{ card.unit }}</small>
                </span>
              </div>
            </div>
          </div>

          <div class="mag-rule"></div>

          <div class="mag-editorial">
            <span class="mag-editorial-kicker">摘要</span>
            <p class="mag-editorial-text">{{ editorialNote }}</p>
          </div>

          <div v-if="!isPortrait && keywordsLine" class="mag-keywords">
            <span class="mag-keywords-label">索引</span>
            <span class="mag-keywords-text">{{ keywordsLine }}</span>
          </div>
        </section>

        <div v-if="!isPortrait" class="mag-col-divider"></div>

        <!-- Right / Bottom Data & Catalogue Column -->
        <section class="mag-col-secondary">
          <div class="mag-section mag-rhythm">
            <div class="mag-sec-head">
              <h2>{{ rhythmTitle }}</h2>
              <span>{{ peakMetaText }}</span>
            </div>
            <div class="mag-chart">
              <div class="mag-gridlines" aria-hidden="true">
                <i></i><i></i><i></i>
              </div>
              <div class="mag-bars">
                <div v-for="bar in rhythmItems" :key="bar.key" class="mag-bar-col">
                  <div class="mag-bar-track">
                    <div
                      class="mag-bar-fill"
                      :class="{ 'is-active': bar.active, 'is-peak': bar.isPeak }"
                      :style="{ height: `${bar.pct}%` }"
                    ></div>
                  </div>
                  <span class="mag-bar-label">{{ bar.label }}</span>
                </div>
              </div>
            </div>
          </div>

          <div class="mag-rule"></div>

          <div class="mag-section mag-books">
            <div class="mag-sec-head">
              <h2>{{ booksHeading }}</h2>
              <span>{{ booksMeta }}</span>
            </div>
            <div v-if="topBooks.length > 0" class="mag-book-list">
              <div v-for="book in topBooks" :key="`${book.rank}-${book.title}`" class="mag-book-row">
                <span class="mag-book-num">{{ book.rank }}</span>
                <div class="mag-book-body">
                  <div class="mag-book-top">
                    <strong class="mag-book-title">{{ book.title }}</strong>
                    <span class="mag-book-time">{{ book.timeText }}</span>
                  </div>
                  <div class="mag-book-meta">{{ book.author }} · {{ book.charsText }}</div>
                  <div class="mag-book-meter"><i :style="{ width: `${book.pct}%` }"></i></div>
                </div>
              </div>
            </div>
            <div v-else class="mag-empty">该周期暂无书籍阅读记录</div>
          </div>

          <div v-if="isPortrait && keywordsLine" class="mag-keywords is-portrait-kw">
            <span class="mag-keywords-label">索引</span>
            <span class="mag-keywords-text">{{ keywordsLine }}</span>
          </div>
        </section>
      </div>

      <footer class="mag-foot">
        <span class="mag-foot-brand">PacilRead</span>
        <span class="mag-foot-date">{{ footerDateText }}</span>
      </footer>
    </div>

    <!-- ============================================================
         TEMPLATE B: PAPER (图书借阅卡 · 温润棉纸与方印表格)
         ============================================================ -->
    <div v-else-if="template === 'paper'" class="pap-outer">
      <div class="pap-frame">
        <div class="pap-inner">
          <div class="pap-layout">
            <!-- Primary Column -->
            <section class="pap-col-primary">
              <header class="pap-head">
                <div class="pap-head-text">
                  <div class="pap-kicker">{{ periodZhLabel }} · {{ issueLabel }}</div>
                  <h1 class="pap-title">{{ reportTitle }}</h1>
                  <div class="pap-sub">{{ headerSubLine }}</div>
                </div>
                <div class="pap-seal" aria-hidden="true">
                  <span>{{ sealChars[0] }}</span>
                  <span>{{ sealChars[1] }}</span>
                </div>
              </header>

              <!-- Physical Library Card Ledger Table -->
              <div class="pap-ledger">
                <div class="pap-ledger-row is-top">
                  <div class="pap-cell">
                    <span class="pap-cell-label">累计阅读时长</span>
                    <div class="pap-cell-val is-lg">{{ heroHours }}<small>小时</small></div>
                  </div>
                  <div class="pap-cell">
                    <span class="pap-cell-label">累计阅读字数</span>
                    <div class="pap-cell-val is-lg">{{ heroChars }}<small>字</small></div>
                  </div>
                </div>
                <div class="pap-ledger-row is-bottom">
                  <div v-for="card in summaryCards" :key="card.key" class="pap-cell">
                    <span class="pap-cell-label">{{ card.label }}</span>
                    <div class="pap-cell-val" :class="{ 'is-text': card.kind === 'text' }">
                      {{ card.value }}<small v-if="card.unit">{{ card.unit }}</small>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Ruled Manuscript Note -->
              <div class="pap-note">
                <div class="pap-note-label">读后记要</div>
                <p class="pap-note-text">{{ editorialNote }}</p>
              </div>

              <div v-if="!isPortrait && keywordsLine" class="pap-kw">
                <span>关键词：</span>{{ keywordsLine }}
              </div>
            </section>

            <div v-if="!isPortrait" class="pap-col-divider"></div>

            <!-- Secondary Column -->
            <section class="pap-col-secondary">
              <div class="pap-rhythm">
                <div class="pap-sec-head">
                  <h2>{{ rhythmTitle }}</h2>
                  <span>{{ peakMetaText }}</span>
                </div>
                <div class="pap-chart">
                  <div class="pap-chart-lines" aria-hidden="true">
                    <i></i><i></i>
                  </div>
                  <div class="pap-stems">
                    <div v-for="bar in rhythmItems" :key="bar.key" class="pap-stem-col">
                      <div class="pap-stem-track">
                        <div
                          class="pap-stem-fill"
                          :class="{ 'is-active': bar.active, 'is-peak': bar.isPeak }"
                          :style="{ height: `${bar.pct}%` }"
                        >
                          <span v-if="bar.isPeak" class="pap-stem-dot"></span>
                        </div>
                      </div>
                      <span class="pap-stem-label">{{ bar.label }}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div class="pap-table-wrap">
                <div class="pap-sec-head">
                  <h2>{{ booksHeading }}</h2>
                  <span>{{ booksMeta }}</span>
                </div>
                <div v-if="topBooks.length > 0" class="pap-table">
                  <div class="pap-t-head">
                    <span class="col-idx">序号</span>
                    <span class="col-book">书目</span>
                    <span class="col-time">时长</span>
                  </div>
                  <div v-for="book in topBooks" :key="`${book.rank}-${book.title}`" class="pap-t-row">
                    <span class="col-idx">{{ book.rank }}</span>
                    <div class="col-book">
                      <strong>{{ book.title }}</strong>
                      <small>{{ book.author }} · {{ book.charsText }}</small>
                    </div>
                    <span class="col-time">{{ book.timeText }}</span>
                  </div>
                </div>
                <div v-else class="pap-empty">该周期暂无书籍阅读记录</div>
              </div>

              <div v-if="isPortrait && keywordsLine" class="pap-kw is-portrait-kw">
                <span>关键词：</span>{{ keywordsLine }}
              </div>
            </section>
          </div>

          <footer class="pap-foot">
            <span class="pap-foot-brand">PacilRead 阅历</span>
            <span class="pap-foot-date">{{ formattedDateRange }}</span>
          </footer>
        </div>
      </div>
    </div>

    <!-- ============================================================
         TEMPLATE C: WRAPPED (色块海报 · 书店展板双色分割构图)
         ============================================================ -->
    <div v-else class="pos-root">
      <!-- Solid Color Hero Zone -->
      <section class="pos-hero">
        <div class="pos-hero-top">
          <span class="pos-kicker">{{ periodZhLabel }}</span>
          <span class="pos-issue">{{ issueLabel }}</span>
        </div>

        <div class="pos-hero-main">
          <h1 class="pos-title">{{ reportTitle }}</h1>
          <div class="pos-hero-stats">
            <div class="pos-big-num">{{ heroHours }}<span class="pos-big-unit">小时</span></div>
            <div class="pos-sub-num">
              <strong>{{ heroChars }} 字</strong>
              <span>累计阅读</span>
            </div>
          </div>
          <p class="pos-note">{{ editorialNote }}</p>
        </div>

        <div class="pos-hero-bottom">
          <div class="pos-metrics">
            <div v-for="card in summaryCards" :key="card.key" class="pos-metric">
              <span class="pos-metric-label">{{ card.label }}</span>
              <strong class="pos-metric-val" :class="{ 'is-text': card.kind === 'text' }">
                {{ card.value }}<small v-if="card.unit">{{ card.unit }}</small>
              </strong>
            </div>
          </div>
          <div v-if="!isPortrait" class="pos-hero-brand">PacilRead</div>
        </div>
      </section>

      <!-- Contrasting Solid Info Zone -->
      <section class="pos-info">
        <div class="pos-rhythm">
          <div class="pos-sec-head">
            <h2>{{ rhythmTitle }}</h2>
            <span>{{ peakMetaText }}</span>
          </div>
          <div class="pos-bars">
            <div v-for="bar in rhythmItems" :key="bar.key" class="pos-bar-col">
              <div class="pos-bar-track">
                <div
                  class="pos-bar-fill"
                  :class="{ 'is-active': bar.active, 'is-peak': bar.isPeak }"
                  :style="{ height: `${bar.pct}%` }"
                ></div>
              </div>
              <span class="pos-bar-label">{{ bar.label }}</span>
            </div>
          </div>
        </div>

        <div class="pos-info-rule"></div>

        <div class="pos-books">
          <div class="pos-sec-head">
            <h2>{{ booksHeading }}</h2>
            <span>{{ booksMeta }}</span>
          </div>
          <div v-if="topBooks.length > 0" class="pos-book-list">
            <div v-for="book in topBooks" :key="`${book.rank}-${book.title}`" class="pos-book-item">
              <span class="pos-book-rank">{{ book.rankPlain }}</span>
              <div class="pos-book-body">
                <div class="pos-book-top">
                  <strong class="pos-book-title">{{ book.title }}</strong>
                  <span class="pos-book-time">{{ book.timeText }}</span>
                </div>
                <div class="pos-book-meta">{{ book.author }} · {{ book.charsText }}</div>
              </div>
            </div>
          </div>
          <div v-else class="pos-empty">该周期暂无书籍阅读记录</div>
        </div>

        <footer class="pos-foot">
          <span class="pos-foot-left">{{ keywordsLine || headerSubLine }}</span>
          <span class="pos-foot-right">{{ isPortrait ? `PacilRead · ${footerDateText}` : formattedDateRange }}</span>
        </footer>
      </section>
    </div>
  </div>
</template>

<style scoped>
.report-canvas {
  position: relative;
  overflow: hidden;
  box-sizing: border-box;
  --font-serif: "Noto Serif SC", "Source Han Serif SC", "Songti SC", "STZhongsong", "STSong", Georgia, "PingFang SC", "Microsoft YaHei", serif;
  --font-sans: "Segoe UI Variable Display", "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
  --font-mono: "Cascadia Mono", "SF Mono", "Consolas", ui-monospace, monospace;
}

.report-canvas.is-landscape {
  width: 1920px;
  height: 1080px;
}

.report-canvas.is-portrait {
  width: 1080px;
  height: 1920px;
}

/* ============================================================
   TEMPLATE A: MAGAZINE (刊物特辑)
   ============================================================ */
.tpl-magazine.theme-light {
  --m-bg: #f7f5f0;
  --m-text: #161615;
  --m-muted: #6b6860;
  --m-accent: #b83b2a;
  --m-rule: rgba(22, 22, 21, 0.16);
  --m-rule-strong: #161615;
  --m-bar: rgba(22, 22, 21, 0.56);
  --m-bar-idle: rgba(22, 22, 21, 0.12);
}

.tpl-magazine.theme-dark {
  --m-bg: #131312;
  --m-text: #f0ede6;
  --m-muted: #949087;
  --m-accent: #d97757;
  --m-rule: rgba(240, 237, 230, 0.15);
  --m-rule-strong: #f0ede6;
  --m-bar: rgba(240, 237, 230, 0.48);
  --m-bar-idle: rgba(240, 237, 230, 0.12);
}

.mag-root {
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  background: var(--m-bg);
  color: var(--m-text);
  font-family: var(--font-sans);
  display: flex;
  flex-direction: column;
}

.is-portrait .mag-root {
  padding: 58px 72px 50px;
}

.is-landscape .mag-root {
  padding: 50px 80px 42px;
}

.mag-masthead {
  flex-shrink: 0;
}

.mag-masthead-rule {
  height: 3px;
  background: var(--m-rule-strong);
}

.mag-masthead-rule.thin {
  height: 1px;
  background: var(--m-rule);
}

.mag-masthead-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 0 14px;
}

.mag-meta {
  font-size: 22px;
  font-weight: 600;
  letter-spacing: 0.14em;
  color: var(--m-text);
}

.mag-meta-right {
  font-family: var(--font-mono);
  color: var(--m-muted);
  font-size: 20px;
  letter-spacing: 0.08em;
}

.mag-layout {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.is-landscape .mag-layout {
  flex-direction: row;
  padding-top: 32px;
  padding-bottom: 22px;
  gap: 0;
}

.is-portrait .mag-layout {
  padding-top: 34px;
  padding-bottom: 22px;
}

.mag-col-primary {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.is-landscape .mag-col-primary {
  width: 47%;
  padding-right: 58px;
  justify-content: space-between;
}

.mag-col-divider {
  width: 1px;
  background: var(--m-rule);
  flex-shrink: 0;
}

.mag-col-secondary {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.is-landscape .mag-col-secondary {
  padding-left: 58px;
  justify-content: space-between;
}

.is-portrait .mag-col-secondary {
  margin-top: 26px;
  justify-content: space-between;
}

.mag-header {
  flex-shrink: 0;
}

.mag-title {
  margin: 0;
  font-family: var(--font-serif);
  font-weight: 700;
  line-height: 1.18;
  letter-spacing: -0.01em;
  color: var(--m-text);
}

.is-portrait .mag-title {
  font-size: 74px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.is-landscape .mag-title {
  font-size: 64px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.mag-range {
  margin-top: 18px;
  font-family: var(--font-mono);
  font-size: 22px;
  color: var(--m-muted);
  letter-spacing: 0.04em;
}

.mag-rule {
  height: 1px;
  background: var(--m-rule);
  flex-shrink: 0;
}

.is-portrait .mag-col-primary > .mag-rule {
  margin: 26px 0;
}

.is-portrait .mag-col-secondary > .mag-rule {
  margin: 24px 0;
}

.is-landscape .mag-col-primary > .mag-rule {
  margin: 24px 0;
}

.is-landscape .mag-col-secondary > .mag-rule {
  margin: 22px 0;
}

.mag-hero-band {
  display: flex;
  align-items: stretch;
  gap: 44px;
  flex-shrink: 0;
}

.is-landscape .mag-hero-band {
  flex-direction: column;
  gap: 32px;
}

.mag-hero-main {
  flex: 1.15;
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-width: 0;
}

.mag-hero-figure {
  font-family: var(--font-serif);
  font-weight: 700;
  line-height: 0.94;
  letter-spacing: -0.03em;
  font-variant-numeric: tabular-nums;
  color: var(--m-text);
  white-space: nowrap;
}

.is-portrait .mag-hero-figure {
  font-size: 132px;
}

.is-landscape .mag-hero-figure {
  font-size: 126px;
}

.mag-hero-unit {
  font-family: var(--font-sans);
  font-size: 28px;
  font-weight: 500;
  color: var(--m-muted);
  margin-left: 14px;
  letter-spacing: 0;
}

.mag-hero-label {
  margin-top: 16px;
  font-size: 22px;
  color: var(--m-muted);
  letter-spacing: 0.08em;
}

.mag-hero-aside {
  flex: 0.85;
  border-left: 1px solid var(--m-rule);
  padding-left: 40px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 18px;
  min-width: 0;
}

.is-landscape .mag-hero-aside {
  border-left: none;
  padding-left: 0;
  border-top: 1px solid var(--m-rule);
  padding-top: 24px;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px 34px;
}

.mag-kv {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  min-width: 0;
}

.mag-kv-label {
  font-size: 20px;
  color: var(--m-muted);
  white-space: nowrap;
}

.mag-kv-val {
  font-family: var(--font-serif);
  font-size: 30px;
  font-weight: 700;
  color: var(--m-text);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.mag-kv-val.is-text {
  font-size: 24px;
}

.mag-kv-val small {
  font-family: var(--font-sans);
  font-size: 18px;
  font-weight: 500;
  color: var(--m-muted);
  margin-left: 5px;
}

.mag-editorial {
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex-shrink: 0;
}

.mag-editorial-kicker {
  font-size: 19px;
  font-weight: 700;
  letter-spacing: 0.16em;
  color: var(--m-accent);
}

.mag-editorial-text {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 30px;
  line-height: 1.68;
  color: var(--m-text);
}

.is-landscape .mag-editorial-text {
  font-size: 27px;
  line-height: 1.62;
}

.mag-section {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.mag-rhythm {
  flex-shrink: 0;
}

.mag-books {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.mag-sec-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 18px;
  flex-shrink: 0;
}

.mag-sec-head h2 {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 28px;
  font-weight: 700;
  color: var(--m-text);
}

.mag-sec-head span {
  font-family: var(--font-mono);
  font-size: 19px;
  color: var(--m-muted);
  white-space: nowrap;
}

.mag-chart {
  position: relative;
  height: 205px;
  flex-shrink: 0;
}

.is-landscape .mag-chart {
  height: 210px;
}

.mag-gridlines {
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  bottom: 36px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  pointer-events: none;
}

.mag-gridlines i {
  display: block;
  border-top: 1px dashed var(--m-rule);
}

.mag-bars {
  position: relative;
  z-index: 1;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: flex-end;
  gap: 8px;
}

.mag-bar-col {
  flex: 1;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 0;
}

.mag-bar-track {
  flex: 1;
  width: 100%;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  border-bottom: 1px solid var(--m-rule-strong);
}

.mag-bar-fill {
  width: 72%;
  background: var(--m-bar-idle);
  border-radius: 0;
}

.mag-bar-fill.is-active {
  background: var(--m-bar);
}

.mag-bar-fill.is-peak {
  background: var(--m-accent);
}

.mag-bar-label {
  height: 34px;
  line-height: 34px;
  font-family: var(--font-mono);
  font-size: 16px;
  color: var(--m-muted);
  white-space: nowrap;
}

.mag-book-list {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.mag-book-row {
  display: flex;
  align-items: flex-start;
  gap: 24px;
  padding: 14px 0;
  border-bottom: 1px solid var(--m-rule);
}

.mag-book-row:first-child {
  padding-top: 2px;
}

.mag-book-row:last-child {
  border-bottom: none;
}

.is-landscape .mag-book-row {
  padding: 15px 0;
}

.mag-book-num {
  font-family: var(--font-mono);
  font-size: 22px;
  font-weight: 600;
  color: var(--m-accent);
  width: 36px;
  flex-shrink: 0;
  padding-top: 4px;
}

.mag-book-body {
  flex: 1;
  min-width: 0;
}

.mag-book-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 20px;
}

.mag-book-title {
  font-family: var(--font-serif);
  font-size: 27px;
  font-weight: 700;
  color: var(--m-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.is-landscape .mag-book-title {
  font-size: 27px;
}

.mag-book-time {
  font-family: var(--font-mono);
  font-size: 21px;
  color: var(--m-text);
  font-weight: 600;
  flex-shrink: 0;
}

.mag-book-meta {
  margin-top: 4px;
  font-size: 19px;
  color: var(--m-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mag-book-meter {
  margin-top: 9px;
  height: 2px;
  background: var(--m-rule);
}

.mag-book-meter i {
  display: block;
  height: 100%;
  background: var(--m-accent);
}

.mag-keywords {
  display: flex;
  align-items: baseline;
  gap: 18px;
  font-size: 20px;
  color: var(--m-muted);
  flex-shrink: 0;
}

.mag-keywords.is-portrait-kw {
  margin-top: 18px;
  padding-top: 16px;
  border-top: 1px solid var(--m-rule);
}

.mag-keywords-label {
  font-size: 18px;
  font-weight: 700;
  letter-spacing: 0.14em;
  color: var(--m-accent);
  flex-shrink: 0;
}

.mag-keywords-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mag-empty {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--font-serif);
  font-size: 25px;
  color: var(--m-muted);
}

.mag-foot {
  flex-shrink: 0;
  border-top: 1px solid var(--m-rule-strong);
  padding-top: 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.mag-foot-brand {
  font-family: var(--font-serif);
  font-size: 24px;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.mag-foot-date {
  font-family: var(--font-mono);
  font-size: 20px;
  color: var(--m-muted);
}

/* ============================================================
   TEMPLATE B: PAPER (图书借阅卡)
   ============================================================ */
.tpl-paper.theme-light {
  --p-bg: #f3ece0;
  --p-paper-dot: rgba(110, 86, 58, 0.06);
  --p-ink: #292018;
  --p-muted: #7a6b5c;
  --p-accent: #a63a2b;
  --p-rule: rgba(74, 55, 38, 0.28);
  --p-rule-soft: rgba(74, 55, 38, 0.15);
  --p-stem: rgba(41, 32, 24, 0.56);
  --p-stem-idle: rgba(41, 32, 24, 0.14);
  --p-table-head: rgba(110, 86, 58, 0.07);
}

.tpl-paper.theme-dark {
  --p-bg: #1a1612;
  --p-paper-dot: rgba(238, 229, 214, 0.035);
  --p-ink: #eee5d6;
  --p-muted: #a29482;
  --p-accent: #c88a56;
  --p-rule: rgba(238, 229, 214, 0.24);
  --p-rule-soft: rgba(238, 229, 214, 0.12);
  --p-stem: rgba(238, 229, 214, 0.52);
  --p-stem-idle: rgba(238, 229, 214, 0.14);
  --p-table-head: rgba(238, 229, 214, 0.06);
}

.pap-outer {
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  background-color: var(--p-bg);
  background-image: radial-gradient(var(--p-paper-dot) 1.2px, transparent 1.2px);
  background-size: 20px 20px;
  color: var(--p-ink);
  font-family: var(--font-serif);
}

.is-portrait .pap-outer {
  padding: 40px;
}

.is-landscape .pap-outer {
  padding: 44px 56px;
}

.pap-frame {
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  border: 2px solid var(--p-rule);
  padding: 10px;
}

.pap-inner {
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  border: 1px solid var(--p-rule);
  display: flex;
  flex-direction: column;
}

.is-portrait .pap-inner {
  padding: 50px 54px 38px;
}

.is-landscape .pap-inner {
  padding: 48px 60px 38px;
}

.pap-layout {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.is-landscape .pap-layout {
  flex-direction: row;
  padding-bottom: 24px;
}

.is-portrait .pap-layout {
  padding-bottom: 28px;
}

.pap-col-primary {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.is-landscape .pap-col-primary {
  width: 47%;
  padding-right: 48px;
  justify-content: space-between;
}

.pap-col-divider {
  width: 1px;
  background: var(--p-rule);
  flex-shrink: 0;
}

.pap-col-secondary {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.is-landscape .pap-col-secondary {
  padding-left: 48px;
}

.is-portrait .pap-col-secondary {
  margin-top: 30px;
}

.pap-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 28px;
  padding-bottom: 22px;
  border-bottom: 2px solid var(--p-rule);
  flex-shrink: 0;
}

.pap-head-text {
  min-width: 0;
  flex: 1;
}

.pap-kicker {
  font-family: var(--font-sans);
  font-size: 20px;
  letter-spacing: 0.12em;
  color: var(--p-muted);
}

.pap-title {
  margin: 14px 0 0;
  font-size: 58px;
  font-weight: 700;
  line-height: 1.2;
  color: var(--p-ink);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.is-landscape .pap-title {
  font-size: 52px;
}

.pap-sub {
  margin-top: 12px;
  font-family: var(--font-mono);
  font-size: 20px;
  color: var(--p-muted);
}

.pap-seal {
  flex-shrink: 0;
  width: 78px;
  height: 98px;
  border: 2.5px solid var(--p-accent);
  outline: 1px solid var(--p-accent);
  outline-offset: -6px;
  color: var(--p-accent);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  font-size: 32px;
  font-weight: 700;
  line-height: 1.1;
  letter-spacing: 0;
  border-radius: 2px;
}

.pap-ledger {
  margin-top: 26px;
  border-top: 1px solid var(--p-rule);
  border-left: 1px solid var(--p-rule);
  flex-shrink: 0;
}

.is-landscape .pap-ledger {
  margin-top: 26px;
}

.pap-ledger-row {
  display: grid;
}

.pap-ledger-row.is-top {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.pap-ledger-row.is-bottom {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.pap-cell {
  border-right: 1px solid var(--p-rule);
  border-bottom: 1px solid var(--p-rule);
  padding: 18px 22px;
  min-width: 0;
}

.is-landscape .pap-cell {
  padding: 20px 22px;
}

.pap-cell-label {
  display: block;
  font-family: var(--font-sans);
  font-size: 18px;
  color: var(--p-muted);
  letter-spacing: 0.06em;
}

.pap-cell-val {
  margin-top: 12px;
  font-size: 38px;
  font-weight: 700;
  line-height: 1.05;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.pap-cell-val.is-lg {
  font-size: 62px;
}

.is-landscape .pap-cell-val.is-lg {
  font-size: 56px;
}

.pap-cell-val.is-text {
  font-size: 26px;
}

.pap-cell-val small {
  font-family: var(--font-sans);
  font-size: 19px;
  font-weight: 500;
  color: var(--p-muted);
  margin-left: 6px;
}

.pap-note {
  margin-top: 26px;
  flex-shrink: 0;
}

.is-landscape .pap-note {
  margin-top: 24px;
}

.pap-note-label {
  font-family: var(--font-sans);
  font-size: 18px;
  letter-spacing: 0.14em;
  color: var(--p-accent);
  margin-bottom: 10px;
}

.pap-note-text {
  margin: 0;
  font-size: 28px;
  line-height: 54px;
  color: var(--p-ink);
  background-image: linear-gradient(to bottom, transparent 52px, var(--p-rule-soft) 52px, var(--p-rule-soft) 53.5px, transparent 53.5px);
  background-size: 100% 54px;
}

.is-landscape .pap-note-text {
  font-size: 25px;
  line-height: 48px;
  background-image: linear-gradient(to bottom, transparent 46px, var(--p-rule-soft) 46px, var(--p-rule-soft) 47.5px, transparent 47.5px);
  background-size: 100% 48px;
}

.pap-sec-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 18px;
  margin-bottom: 18px;
  flex-shrink: 0;
}

.pap-sec-head h2 {
  margin: 0;
  font-size: 27px;
  font-weight: 700;
}

.pap-sec-head span {
  font-family: var(--font-mono);
  font-size: 18px;
  color: var(--p-muted);
  white-space: nowrap;
}

.pap-rhythm {
  flex-shrink: 0;
}

.pap-chart {
  position: relative;
  height: 205px;
  border-top: 1px solid var(--p-rule-soft);
}

.is-landscape .pap-chart {
  height: 240px;
}

.pap-chart-lines {
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  bottom: 34px;
  display: flex;
  flex-direction: column;
  justify-content: space-evenly;
  pointer-events: none;
}

.pap-chart-lines i {
  display: block;
  border-top: 1px solid var(--p-rule-soft);
}

.pap-stems {
  position: relative;
  z-index: 1;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: flex-end;
  gap: 4px;
}

.pap-stem-col {
  flex: 1;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 0;
}

.pap-stem-track {
  flex: 1;
  width: 100%;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  border-bottom: 1.5px solid var(--p-rule);
}

.pap-stem-fill {
  position: relative;
  width: 8px;
  background: var(--p-stem-idle);
}

.pap-stem-fill.is-active {
  background: var(--p-stem);
}

.pap-stem-fill.is-peak {
  background: var(--p-accent);
  width: 10px;
}

.pap-stem-dot {
  position: absolute;
  top: -8px;
  left: 50%;
  transform: translateX(-50%);
  width: 14px;
  height: 14px;
  border-radius: 999px;
  background: var(--p-accent);
}

.pap-stem-label {
  height: 34px;
  line-height: 34px;
  font-family: var(--font-mono);
  font-size: 16px;
  color: var(--p-muted);
  white-space: nowrap;
}

.pap-table-wrap {
  flex: 1;
  min-height: 0;
  margin-top: 26px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.is-landscape .pap-table-wrap {
  margin-top: 28px;
}

.pap-table {
  border-top: 1.5px solid var(--p-rule);
  border-bottom: 1.5px solid var(--p-rule);
  overflow: hidden;
}

.pap-t-head,
.pap-t-row {
  display: grid;
  grid-template-columns: 74px minmax(0, 1fr) 140px;
  align-items: center;
  border-bottom: 1px solid var(--p-rule-soft);
}

.pap-t-head {
  background: var(--p-table-head);
  font-family: var(--font-sans);
  font-size: 18px;
  color: var(--p-muted);
  padding: 12px 10px;
}

.pap-t-row {
  padding: 14px 10px;
}

.is-landscape .pap-t-row {
  padding: 20px 10px;
}

.pap-t-row:last-child {
  border-bottom: none;
}

.col-idx {
  font-family: var(--font-mono);
  font-size: 20px;
  color: var(--p-accent);
  font-weight: 600;
}

.col-book {
  min-width: 0;
  padding-right: 16px;
}

.col-book strong {
  display: block;
  font-size: 28px;
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.col-book small {
  display: block;
  font-family: var(--font-sans);
  font-size: 19px;
  color: var(--p-muted);
  margin-top: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.col-time {
  text-align: right;
  font-family: var(--font-mono);
  font-size: 20px;
  font-weight: 600;
  color: var(--p-ink);
  white-space: nowrap;
}

.pap-kw {
  font-family: var(--font-sans);
  font-size: 19px;
  color: var(--p-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex-shrink: 0;
}

.pap-kw span {
  color: var(--p-accent);
  font-weight: 600;
}

.pap-kw.is-portrait-kw {
  margin-top: 18px;
}

.pap-empty {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
  color: var(--p-muted);
  border-top: 1px solid var(--p-rule-soft);
}

.pap-foot {
  flex-shrink: 0;
  border-top: 1px solid var(--p-rule);
  padding-top: 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.pap-foot-brand {
  font-size: 23px;
  font-weight: 700;
  letter-spacing: 0.08em;
}

.pap-foot-date {
  font-family: var(--font-mono);
  font-size: 19px;
  color: var(--p-muted);
}

/* ============================================================
   TEMPLATE C: WRAPPED (色块海报 · 书店展板双色分割)
   ============================================================ */
.tpl-wrapped.theme-light {
  --w-hero-bg: #1d3557;
  --w-hero-text: #f4f1ea;
  --w-hero-muted: rgba(244, 241, 234, 0.72);
  --w-hero-rule: rgba(244, 241, 234, 0.2);
  --w-info-bg: #eeece6;
  --w-info-text: #17191c;
  --w-info-muted: #5d6065;
  --w-info-rule: rgba(23, 25, 28, 0.14);
  --w-accent: #d95d39;
  --w-bar: #1d3557;
  --w-bar-idle: rgba(23, 25, 28, 0.12);
}

.tpl-wrapped.theme-dark {
  --w-hero-bg: #101215;
  --w-hero-text: #f3efe6;
  --w-hero-muted: rgba(243, 239, 230, 0.66);
  --w-hero-rule: rgba(243, 239, 230, 0.16);
  --w-info-bg: #1a1e25;
  --w-info-text: #eceae4;
  --w-info-muted: #989ea8;
  --w-info-rule: rgba(236, 234, 228, 0.14);
  --w-accent: #dfa243;
  --w-bar: rgba(236, 234, 228, 0.56);
  --w-bar-idle: rgba(236, 234, 228, 0.12);
}

.pos-root {
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  font-family: var(--font-sans);
  display: flex;
  flex-direction: column;
}

.is-landscape .pos-root {
  flex-direction: row;
}

.pos-hero {
  background: var(--w-hero-bg);
  color: var(--w-hero-text);
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-width: 0;
  min-height: 0;
}

.is-portrait .pos-hero {
  height: 43%;
  padding: 62px 68px 48px;
}

.is-landscape .pos-hero {
  width: 44%;
  height: 100%;
  padding: 64px 68px 56px;
}

.pos-hero-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--w-hero-rule);
  flex-shrink: 0;
}

.pos-kicker {
  font-size: 21px;
  font-weight: 700;
  letter-spacing: 0.14em;
  color: var(--w-accent);
}

.pos-issue {
  font-family: var(--font-mono);
  font-size: 20px;
  color: var(--w-hero-muted);
}

.pos-hero-main {
  display: flex;
  flex-direction: column;
  gap: 24px;
  margin: auto 0;
  padding: 20px 0;
}

.pos-title {
  margin: 0;
  font-weight: 800;
  line-height: 1.14;
  letter-spacing: -0.02em;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.is-portrait .pos-title {
  font-size: 62px;
}

.is-landscape .pos-title {
  font-size: 58px;
}

.pos-hero-stats {
  display: flex;
  align-items: flex-end;
  gap: 40px;
}

.is-landscape .pos-hero-stats {
  flex-direction: column;
  align-items: flex-start;
  gap: 16px;
}

.pos-big-num {
  font-size: 138px;
  font-weight: 800;
  line-height: 0.9;
  letter-spacing: -0.04em;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.is-portrait .pos-big-num {
  font-size: 128px;
}

.pos-big-unit {
  font-size: 30px;
  font-weight: 600;
  color: var(--w-hero-muted);
  margin-left: 10px;
  letter-spacing: 0;
}

.pos-sub-num {
  display: flex;
  flex-direction: column;
  padding-bottom: 10px;
}

.pos-sub-num strong {
  font-size: 36px;
  font-weight: 700;
  color: var(--w-accent);
  white-space: nowrap;
}

.pos-sub-num span {
  font-size: 19px;
  color: var(--w-hero-muted);
  margin-top: 4px;
}

.pos-note {
  margin: 0;
  font-size: 27px;
  line-height: 1.56;
  color: var(--w-hero-muted);
}

.is-landscape .pos-note {
  font-size: 25px;
  line-height: 1.58;
}

.pos-hero-bottom {
  border-top: 1px solid var(--w-hero-rule);
  padding-top: 24px;
  display: flex;
  flex-direction: column;
  gap: 24px;
  flex-shrink: 0;
}

.pos-metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}

.pos-metric-label {
  display: block;
  font-size: 18px;
  color: var(--w-hero-muted);
}

.pos-metric-val {
  display: block;
  margin-top: 8px;
  font-size: 38px;
  font-weight: 800;
  line-height: 1.05;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.pos-metric-val.is-text {
  font-size: 26px;
}

.pos-metric-val small {
  font-size: 18px;
  font-weight: 600;
  color: var(--w-hero-muted);
  margin-left: 5px;
}

.pos-hero-brand {
  font-size: 24px;
  font-weight: 800;
  letter-spacing: 0.04em;
  color: var(--w-hero-text);
}

.pos-info {
  flex: 1;
  background: var(--w-info-bg);
  color: var(--w-info-text);
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}

.is-portrait .pos-info {
  padding: 48px 68px 44px;
}

.is-landscape .pos-info {
  padding: 64px 72px 52px;
}

.pos-sec-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 18px;
  margin-bottom: 22px;
  flex-shrink: 0;
}

.pos-sec-head h2 {
  margin: 0;
  font-size: 26px;
  font-weight: 800;
  letter-spacing: 0.04em;
}

.pos-sec-head span {
  font-family: var(--font-mono);
  font-size: 19px;
  color: var(--w-info-muted);
  white-space: nowrap;
}

.pos-rhythm {
  flex-shrink: 0;
}

.pos-bars {
  height: 215px;
  display: flex;
  align-items: flex-end;
  gap: 8px;
}

.is-landscape .pos-bars {
  height: 280px;
}

.pos-bar-col {
  flex: 1;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 0;
}

.pos-bar-track {
  flex: 1;
  width: 100%;
  display: flex;
  align-items: flex-end;
  border-bottom: 2px solid var(--w-info-text);
}

.pos-bar-fill {
  width: 100%;
  background: var(--w-bar-idle);
  border-radius: 0;
}

.pos-bar-fill.is-active {
  background: var(--w-bar);
}

.pos-bar-fill.is-peak {
  background: var(--w-accent);
}

.pos-bar-label {
  height: 34px;
  line-height: 34px;
  font-family: var(--font-mono);
  font-size: 16px;
  color: var(--w-info-muted);
  white-space: nowrap;
}

.pos-info-rule {
  height: 1px;
  background: var(--w-info-rule);
  margin: 26px 0;
  flex-shrink: 0;
}

.pos-books {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.pos-book-list {
  display: flex;
  flex-direction: column;
  gap: 18px;
  overflow: hidden;
}

.is-landscape .pos-book-list {
  gap: 28px;
}

.pos-book-item {
  display: flex;
  align-items: flex-start;
  gap: 26px;
}

.pos-book-rank {
  font-size: 46px;
  font-weight: 800;
  line-height: 0.96;
  color: var(--w-accent);
  width: 38px;
  flex-shrink: 0;
  font-variant-numeric: tabular-nums;
}

.pos-book-body {
  flex: 1;
  min-width: 0;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--w-info-rule);
}

.pos-book-item:last-child .pos-book-body {
  border-bottom: none;
  padding-bottom: 0;
}

.pos-book-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 20px;
}

.pos-book-title {
  font-size: 30px;
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pos-book-time {
  font-family: var(--font-mono);
  font-size: 21px;
  font-weight: 700;
  color: var(--w-info-text);
  flex-shrink: 0;
}

.pos-book-meta {
  margin-top: 6px;
  font-size: 20px;
  color: var(--w-info-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pos-empty {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
  color: var(--w-info-muted);
}

.pos-foot {
  flex-shrink: 0;
  border-top: 1px solid var(--w-info-rule);
  padding-top: 18px;
  margin-top: 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  font-size: 19px;
  color: var(--w-info-muted);
}

.pos-foot-left {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pos-foot-right {
  font-family: var(--font-mono);
  flex-shrink: 0;
}
</style>
