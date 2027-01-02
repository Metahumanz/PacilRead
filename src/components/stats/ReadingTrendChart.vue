<script setup lang="ts">
import { computed, ref } from 'vue'
import { formatDuration } from '../../composables/useReadingStats'

const props = defineProps<{
  title: string
  subtitle: string
  items: Array<{
    key: string
    label: string
    fullLabel: string
    durationSeconds: number
    charCount: number
    selectable: boolean
  }>
  selectedDate: string
}>()

const emit = defineEmits<{
  (e: 'select-date', date: string): void
}>()

const hoveredKey = ref<string | null>(null)

const maxSeconds = computed(() => Math.max(...props.items.map(i => i.durationSeconds), 0))
const effectiveMax = computed(() => Math.max(maxSeconds.value, 60))

const labelStride = computed(() => {
  const len = props.items.length
  if (len <= 10) return 1
  if (len <= 18) return 2
  return Math.ceil(len / 8)
})

const activeItem = computed(() => {
  if (hoveredKey.value) return props.items.find(i => i.key === hoveredKey.value) || null
  if (props.selectedDate) return props.items.find(i => i.key === props.selectedDate) || null
  return null
})

const barHeightPct = (seconds: number) => {
  if (seconds <= 0) return 0
  return Math.max(6, Math.round((seconds / effectiveMax.value) * 100))
}

const handleClick = (item: { key: string; selectable: boolean }) => {
  if (!item.selectable) return
  emit('select-date', item.key)
}
</script>

<template>
  <div class="app-card p-5">
    <div class="flex flex-wrap items-start justify-between gap-3 mb-4">
      <div class="min-w-0">
        <div class="text-[15px] font-semibold app-title">{{ title }}</div>
        <div class="text-[12px] app-muted mt-0.5">{{ subtitle }}</div>
      </div>

      <Transition name="chart-tip" mode="out-in">
        <div
          v-if="activeItem"
          :key="activeItem.key"
          class="app-badge px-2.5 py-1 text-[11.5px] font-medium flex items-center gap-1.5 shrink-0"
        >
          <span class="app-muted">{{ activeItem.fullLabel }}</span>
          <span class="app-accent-text font-semibold">{{ formatDuration(activeItem.durationSeconds) }}</span>
        </div>
        <div v-else key="hint" class="text-[11px] app-muted shrink-0">
          点击柱条可查看当日明细
        </div>
      </Transition>
    </div>

    <div class="trend-bars-stage" role="list" :aria-label="title">
      <button
        v-for="(item, idx) in items"
        :key="item.key"
        type="button"
        role="listitem"
        class="trend-col"
        :class="{
          'is-selectable': item.selectable,
          'is-selected': item.selectable && selectedDate === item.key,
          'is-active': item.durationSeconds > 0,
        }"
        :disabled="!item.selectable"
        :title="`${item.fullLabel} · ${formatDuration(item.durationSeconds)}`"
        @mouseenter="hoveredKey = item.key"
        @mouseleave="hoveredKey = null"
        @click="handleClick(item)"
      >
        <div class="trend-track">
          <div
            class="trend-fill"
            :style="{ height: item.durationSeconds > 0 ? `${barHeightPct(item.durationSeconds)}%` : '3px' }"
          ></div>
        </div>
        <span class="trend-label">
          {{ idx % labelStride === 0 || idx === items.length - 1 ? item.label : '' }}
        </span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.trend-bars-stage {
  height: 152px;
  display: flex;
  align-items: stretch;
  gap: 5px;
  padding-top: 8px;
}

.trend-col {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  background: transparent;
  border: 0;
  padding: 0;
  cursor: default;
}

.trend-col.is-selectable {
  cursor: pointer;
}

.trend-track {
  width: 100%;
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  border-radius: 6px;
  transition: background-color 160ms ease;
}

.trend-col.is-selectable:hover .trend-track {
  background: color-mix(in srgb, var(--app-accent) 8%, transparent);
}

.trend-col.is-selected .trend-track {
  background: color-mix(in srgb, var(--app-accent) 13%, transparent);
}

.trend-fill {
  width: min(100%, 28px);
  border-radius: 6px 6px 3px 3px;
  background: color-mix(in srgb, var(--app-text-muted) 18%, transparent);
  transition: height 320ms cubic-bezier(0.22, 1, 0.36, 1), background-color 180ms ease, transform 160ms ease;
}

.trend-col.is-active .trend-fill {
  background: color-mix(in srgb, var(--app-accent) 72%, transparent);
}

.trend-col.is-selectable:hover .trend-fill {
  background: var(--app-accent);
  transform: scaleX(1.06);
}

.trend-col.is-selected .trend-fill {
  background: var(--app-accent);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--app-accent) 32%, transparent);
}

.trend-label {
  height: 16px;
  font-size: 10.5px;
  line-height: 16px;
  color: var(--app-text-muted);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.trend-col.is-selected .trend-label {
  color: var(--app-accent);
  font-weight: 600;
}

.chart-tip-enter-active,
.chart-tip-leave-active {
  transition: opacity 150ms ease, transform 160ms cubic-bezier(0.22, 1, 0.36, 1);
}

.chart-tip-enter-from,
.chart-tip-leave-to {
  opacity: 0;
  transform: translateY(3px);
}

@media (prefers-reduced-motion: reduce) {
  .trend-fill,
  .chart-tip-enter-active,
  .chart-tip-leave-active {
    transition-duration: 60ms;
  }
}
</style>
