<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import {
  REPORT_IMAGE_DIMENSIONS,
  copyReportImageToClipboard,
  exportAnnualReadingReport,
  exportAnnualReadingReportImage,
  exportReadingPeriodReport,
  exportReadingPeriodReportImage,
  renderAnnualReadingReportImageDataUrl,
  renderReadingPeriodReportImageDataUrl,
  type AnnualReportImageTemplate,
  type AnnualReportImageTheme,
  type ReadingPeriodReport,
  type ReadingReportPeriod,
  type ReadingStatsMonthMode,
  type ReadingStatsWeekMode,
  type ReadingStatsYearMode,
  type ReportImageAspect,
} from '../../composables/useReadingStats'
import {
  getAnnualReportAvailableMetricDisplays,
  type AnnualReadingReport,
  type AnnualReportMetricKey,
} from '../../utils/readingInsights'
import { notifyError, notifySuccess } from '../../composables/useNotifications'
import AppIcon from '../common/AppIcon.vue'

const AnnualReportImageCard = defineAsyncComponent(() => import('../reports/AnnualReportImageCard.vue'))

const props = defineProps<{
  open: boolean
  isModern: boolean
  report: AnnualReadingReport | ReadingPeriodReport | null
  loading: boolean
  defaultTheme: AnnualReportImageTheme
  period: ReadingReportPeriod
  weekMode: ReadingStatsWeekMode
  monthMode: ReadingStatsMonthMode
  yearMode: ReadingStatsYearMode
  anchorDate: string
  bookId: number | null
  selectedMetrics: AnnualReportMetricKey[]
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'update:selectedMetrics', metrics: AnnualReportMetricKey[]): void
}>()

const aspect = ref<ReportImageAspect>('portrait')
const template = ref<AnnualReportImageTemplate>('magazine')
const theme = ref<AnnualReportImageTheme>('light')
const busyAction = ref<'' | 'png' | 'copy' | 'html' | 'json'>('')
const previewFrame = ref<HTMLElement | null>(null)
const previewScale = ref(0.32)
let resizeObserver: ResizeObserver | null = null

const isAnnualReport = computed(() => Boolean(props.report && !('period' in props.report)))
const annualReport = computed(() => (isAnnualReport.value ? props.report as AnnualReadingReport : null))
const dims = computed(() => REPORT_IMAGE_DIMENSIONS[aspect.value])

const templateOptions: Array<{ key: AnnualReportImageTemplate; label: string; hint: string }> = [
  { key: 'magazine', label: '刊物特辑', hint: '瑞士细线网格 · 杂志内页版式' },
  { key: 'paper', label: '图书借阅卡', hint: '温润棉纸 · 复古表格与方印' },
  { key: 'wrapped', label: '色块海报', hint: '双色分割 · 展板级大字构图' },
]

const metricOptions = computed(() => (
  annualReport.value ? getAnnualReportAvailableMetricDisplays(annualReport.value) : []
))

const selectedMetricSet = computed(() => new Set(props.selectedMetrics))

const dialogTitle = computed(() => {
  if (!props.report) return '生成阅读报告'
  const scopePrefix = props.report.scope === 'book' ? '单书' : ''
  if ('period' in props.report) {
    const map: Record<ReadingReportPeriod, string> = {
      day: '每日报告',
      week: '周报',
      month: '月报',
      year: '年度报告',
    }
    return `生成${scopePrefix}${map[props.report.period]}`
  }
  return `生成${scopePrefix}年度报告`
})

const previewWrapStyle = computed(() => ({
  width: `${Math.round(dims.value.width * previewScale.value)}px`,
  height: `${Math.round(dims.value.height * previewScale.value)}px`,
}))

const previewCardStyle = computed(() => ({
  width: `${dims.value.width}px`,
  height: `${dims.value.height}px`,
  transform: `scale(${previewScale.value})`,
}))

const updatePreviewScale = () => {
  if (!previewFrame.value) return
  const rect = previewFrame.value.getBoundingClientRect()
  const availW = Math.max(120, rect.width - 32)
  const availH = Math.max(160, rect.height - 32)
  previewScale.value = Math.min(availW / dims.value.width, availH / dims.value.height)
}

watch(
  () => [props.open, aspect.value],
  async ([isOpen]) => {
    if (!isOpen) return
    await nextTick()
    updatePreviewScale()
  },
)

// Keep user's selected theme inside the Report Studio session

watch(() => props.open, async (isOpen) => {
  if (isOpen) {
    await nextTick()
    if (previewFrame.value && typeof ResizeObserver !== 'undefined') {
      resizeObserver?.disconnect()
      resizeObserver = new ResizeObserver(updatePreviewScale)
      resizeObserver.observe(previewFrame.value)
    }
    updatePreviewScale()
  } else {
    resizeObserver?.disconnect()
    resizeObserver = null
  }
})

const toggleMetric = (key: AnnualReportMetricKey) => {
  if (selectedMetricSet.value.has(key)) {
    if (props.selectedMetrics.length <= 1) return
    emit('update:selectedMetrics', props.selectedMetrics.filter(m => m !== key))
    return
  }
  const next = [...props.selectedMetrics, key].slice(-3)
  emit('update:selectedMetrics', next)
}

const renderCurrentDataUrl = async () => {
  if (isAnnualReport.value && annualReport.value) {
    return renderAnnualReadingReportImageDataUrl({
      template: template.value,
      theme: theme.value,
      aspect: aspect.value,
      year: annualReport.value.year,
      bookId: props.bookId,
      summaryMetrics: props.selectedMetrics,
    })
  }
  return renderReadingPeriodReportImageDataUrl({
    period: props.period,
    weekMode: props.weekMode,
    monthMode: props.monthMode,
    yearMode: props.yearMode,
    anchorDate: props.anchorDate,
    bookId: props.bookId,
    template: template.value,
    theme: theme.value,
    aspect: aspect.value,
  })
}

const handleSavePng = async () => {
  if (busyAction.value || !props.report) return
  busyAction.value = 'png'
  try {
    if (isAnnualReport.value && annualReport.value) {
      await exportAnnualReadingReportImage({
        template: template.value,
        theme: theme.value,
        aspect: aspect.value,
        year: annualReport.value.year,
        bookId: props.bookId,
        summaryMetrics: props.selectedMetrics,
      })
    } else {
      await exportReadingPeriodReportImage({
        period: props.period,
        weekMode: props.weekMode,
        monthMode: props.monthMode,
        yearMode: props.yearMode,
        anchorDate: props.anchorDate,
        bookId: props.bookId,
        template: template.value,
        theme: theme.value,
        aspect: aspect.value,
      })
    }
    notifySuccess('已保存报告图片')
  } catch (err) {
    notifyError(err instanceof Error ? err.message : '图片导出失败')
  } finally {
    busyAction.value = ''
  }
}

const handleCopyImage = async () => {
  if (busyAction.value || !props.report) return
  busyAction.value = 'copy'
  try {
    const { dataUrl } = await renderCurrentDataUrl()
    await copyReportImageToClipboard(dataUrl)
    notifySuccess('已复制报告图片到剪贴板')
  } catch (err) {
    notifyError(err instanceof Error ? err.message : '复制图片失败')
  } finally {
    busyAction.value = ''
  }
}

const handleExportHtml = async () => {
  if (busyAction.value || !props.report) return
  busyAction.value = 'html'
  try {
    if (isAnnualReport.value && annualReport.value) {
      await exportAnnualReadingReport('html', {
        year: annualReport.value.year,
        bookId: props.bookId,
        template: template.value,
        theme: theme.value,
      })
    } else {
      await exportReadingPeriodReport('html', {
        period: props.period,
        weekMode: props.weekMode,
        monthMode: props.monthMode,
        yearMode: props.yearMode,
        anchorDate: props.anchorDate,
        bookId: props.bookId,
        template: template.value,
        theme: theme.value,
      })
    }
    notifySuccess('已导出同风格 HTML 报告')
  } catch (err) {
    notifyError(err instanceof Error ? err.message : 'HTML 导出失败')
  } finally {
    busyAction.value = ''
  }
}

const handleExportJson = async () => {
  if (busyAction.value || !props.report) return
  busyAction.value = 'json'
  try {
    if (isAnnualReport.value && annualReport.value) {
      await exportAnnualReadingReport('json', {
        year: annualReport.value.year,
        bookId: props.bookId,
      })
    } else {
      await exportReadingPeriodReport('json', {
        period: props.period,
        weekMode: props.weekMode,
        monthMode: props.monthMode,
        yearMode: props.yearMode,
        anchorDate: props.anchorDate,
        bookId: props.bookId,
      })
    }
    notifySuccess('已导出 JSON 报告数据')
  } catch (err) {
    notifyError(err instanceof Error ? err.message : 'JSON 导出失败')
  } finally {
    busyAction.value = ''
  }
}

const handleKeydown = (e: KeyboardEvent) => {
  if (props.open && e.key === 'Escape' && !busyAction.value) {
    emit('close')
  }
}

onMounted(() => window.addEventListener('keydown', handleKeydown))
onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown)
  resizeObserver?.disconnect()
})
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div
        v-if="open"
        class="fixed inset-0 app-modal-backdrop z-[1000] flex items-center justify-center p-3 sm:p-6"
        @click.self="!busyAction && emit('close')"
      >
        <div
          class="studio-dialog w-full max-w-[1160px] max-h-[calc(100dvh-28px)] flex flex-col overflow-hidden text-[var(--app-text)]"
          :class="isModern ? 'modern-dialog-card' : 'app-card app-card-strong'"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-studio-title"
        >
          <!-- Header -->
          <div class="flex items-center justify-between gap-4 px-5 py-4 border-b border-[var(--app-border)] shrink-0">
            <div class="min-w-0">
              <h3 id="report-studio-title" class="app-title text-[17px] font-semibold truncate">{{ dialogTitle }}</h3>
              <p class="app-muted text-[12px] mt-0.5">
                {{ aspect === 'portrait' ? '手机竖版 1080 × 1920（9:16）' : '桌面横版 1920 × 1080（16:9）' }} · 图片与 HTML 视觉同步
              </p>
            </div>
            <button
              type="button"
              :class="isModern ? 'modern-dialog-close' : 'app-icon-button w-9 h-9 flex items-center justify-center'"
              :disabled="Boolean(busyAction)"
              aria-label="关闭报告工作台"
              @click="emit('close')"
            >
              <AppIcon name="x" :size="15" />
            </button>
          </div>

          <!-- Body -->
          <div class="studio-body flex-1 min-h-0 overflow-y-auto custom-scrollbar p-4 sm:p-5">
            <!-- Preview Stage -->
            <div ref="previewFrame" class="studio-stage">
              <Transition name="studio-swap" mode="out-in">
                <div v-if="loading || !report" key="studio-loading" class="text-[13px] app-muted flex items-center gap-2">
                  <AppIcon name="loader" :size="15" class="animate-spin" />
                  <span>正在准备报告预览...</span>
                </div>
                <div
                  v-else
                  :key="`${aspect}-${template}-${theme}`"
                  class="studio-scaled-wrap"
                  :style="previewWrapStyle"
                >
                  <div class="studio-scaled-inner" :style="previewCardStyle">
                    <AnnualReportImageCard
                      :report="report"
                      :template="template"
                      :theme="theme"
                      :aspect="aspect"
                      :summary-metrics="selectedMetrics"
                    />
                  </div>
                </div>
              </Transition>
            </div>

            <!-- Controls Sidebar -->
            <div class="studio-controls">
              <section>
                <div class="app-section-label text-[11.5px] mb-2">画幅比例</div>
                <div class="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    class="app-button px-3 py-2 text-[12.5px] inline-flex items-center justify-center gap-1.5"
                    :class="{ 'app-button-primary': aspect === 'portrait' }"
                    @click="aspect = 'portrait'"
                  >
                    <AppIcon name="smartphone" :size="14" />
                    <span>竖版 9:16</span>
                  </button>
                  <button
                    type="button"
                    class="app-button px-3 py-2 text-[12.5px] inline-flex items-center justify-center gap-1.5"
                    :class="{ 'app-button-primary': aspect === 'landscape' }"
                    @click="aspect = 'landscape'"
                  >
                    <AppIcon name="monitor" :size="14" />
                    <span>横版 16:9</span>
                  </button>
                </div>
              </section>

              <section>
                <div class="app-section-label text-[11.5px] mb-2">视觉风格</div>
                <div class="grid grid-cols-1 gap-2">
                  <button
                    v-for="opt in templateOptions"
                    :key="opt.key"
                    type="button"
                    class="app-button px-3.5 py-2.5 text-left"
                    :class="{ 'app-button-primary': template === opt.key }"
                    @click="template = opt.key"
                  >
                    <span class="block text-[13px] font-semibold">{{ opt.label }}</span>
                    <span class="block text-[11px] opacity-75 mt-0.5">{{ opt.hint }}</span>
                  </button>
                </div>
              </section>

              <section>
                <div class="app-section-label text-[11.5px] mb-2">配色主题</div>
                <div class="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    class="app-button px-3 py-2 text-[12.5px] inline-flex items-center justify-center gap-1.5"
                    :class="{ 'app-button-primary': theme === 'light' }"
                    @click="theme = 'light'"
                  >
                    <AppIcon name="sun" :size="14" />
                    <span>浅色</span>
                  </button>
                  <button
                    type="button"
                    class="app-button px-3 py-2 text-[12.5px] inline-flex items-center justify-center gap-1.5"
                    :class="{ 'app-button-primary': theme === 'dark' }"
                    @click="theme = 'dark'"
                  >
                    <AppIcon name="moon" :size="14" />
                    <span>深色</span>
                  </button>
                </div>
              </section>

              <section v-if="metricOptions.length > 0">
                <div class="app-section-label text-[11.5px] mb-1">年度摘要指标（选 3 项）</div>
                <div class="grid grid-cols-1 gap-1.5 max-h-[180px] overflow-y-auto custom-scrollbar pr-1">
                  <button
                    v-for="m in metricOptions"
                    :key="m.key"
                    type="button"
                    class="app-button px-3 py-1.5 flex items-center justify-between gap-2 text-[12px]"
                    :class="{ 'app-button-primary': selectedMetricSet.has(m.key) }"
                    @click="toggleMetric(m.key)"
                  >
                    <span class="truncate">{{ m.label }}</span>
                    <strong class="font-mono text-[11.5px] shrink-0">{{ m.fullValue }}</strong>
                  </button>
                </div>
              </section>
            </div>
          </div>

          <!-- Footer Actions -->
          <div class="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-t border-[var(--app-border)] shrink-0">
            <div class="flex flex-wrap items-center gap-2">
              <button
                type="button"
                class="app-button modern-ctrl-md px-3 text-[12.5px] inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-45"
                :disabled="Boolean(busyAction) || !report"
                @click="handleExportHtml"
              >
                <AppIcon :name="busyAction === 'html' ? 'loader' : 'file-text'" :size="14" :class="{ 'animate-spin': busyAction === 'html' }" />
                <span>{{ busyAction === 'html' ? '导出中...' : '导出 HTML' }}</span>
              </button>
              <button
                type="button"
                class="app-button modern-ctrl-md px-3 text-[12.5px] inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-45"
                :disabled="Boolean(busyAction) || !report"
                @click="handleExportJson"
              >
                <AppIcon :name="busyAction === 'json' ? 'loader' : 'download'" :size="14" :class="{ 'animate-spin': busyAction === 'json' }" />
                <span>{{ busyAction === 'json' ? '导出中...' : '导出 JSON' }}</span>
              </button>
            </div>

            <div class="flex flex-wrap items-center gap-2 ml-auto">
              <button
                type="button"
                class="app-button modern-ctrl-md px-3.5 text-[12.5px] inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-45"
                :disabled="Boolean(busyAction) || !report"
                @click="handleCopyImage"
              >
                <AppIcon :name="busyAction === 'copy' ? 'loader' : 'copy'" :size="14" :class="{ 'animate-spin': busyAction === 'copy' }" />
                <span>{{ busyAction === 'copy' ? '复制中...' : '复制图片' }}</span>
              </button>
              <button
                type="button"
                class="app-button app-button-primary modern-ctrl-md px-4 text-[12.5px] inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-45"
                :disabled="Boolean(busyAction) || !report"
                @click="handleSavePng"
              >
                <AppIcon :name="busyAction === 'png' ? 'loader' : 'image'" :size="14" :class="{ 'animate-spin': busyAction === 'png' }" />
                <span>{{ busyAction === 'png' ? '保存中...' : '保存 PNG' }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.studio-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 268px;
  gap: 20px;
  align-items: start;
}

.studio-stage {
  min-height: 440px;
  height: min(62vh, 560px);
  border-radius: 16px;
  border: 1px solid var(--app-border);
  background: color-mix(in srgb, var(--app-surface-secondary) 72%, transparent);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  padding: 16px;
}

.studio-scaled-wrap {
  position: relative;
  border-radius: 10px;
  overflow: hidden;
  box-shadow: 0 20px 52px rgba(0, 0, 0, 0.28);
  transition: width 260ms cubic-bezier(0.22, 1, 0.36, 1), height 260ms cubic-bezier(0.22, 1, 0.36, 1);
}

.studio-scaled-inner {
  position: absolute;
  left: 0;
  top: 0;
  transform-origin: top left;
  pointer-events: none;
}

.studio-controls {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.studio-swap-enter-active {
  transition: opacity 200ms cubic-bezier(0.22, 1, 0.36, 1), transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

.studio-swap-leave-active {
  transition: opacity 120ms ease;
}

.studio-swap-enter-from {
  opacity: 0;
  transform: scale(0.97);
}

.studio-swap-leave-to {
  opacity: 0;
}

@media (max-width: 860px) {
  .studio-body {
    grid-template-columns: 1fr;
  }

  .studio-stage {
    height: 360px;
    min-height: 300px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .studio-scaled-wrap,
  .studio-swap-enter-active,
  .studio-swap-leave-active {
    transition-duration: 60ms;
  }
}
</style>
