<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import AppIcon from '../common/AppIcon.vue'
import type { HomeNavItem } from '../../types/shell'

const props = defineProps<{
  isMacOS: boolean
  useBottomNav: boolean
  homeBottomNavStyle: string
  effectiveSidebarCollapsed: boolean
  isWindowMaximized: boolean
  lockMainScroll?: boolean
  homeNavItems: HomeNavItem[]
  onToggleSidebar: () => void
  onMinimize: () => void
  onToggleMaximize: () => void
  onClose: () => void
}>()

const sidebarRef = ref<HTMLElement | null>(null)
let sidebarObserver: ResizeObserver | null = null
let transitionSyncFrame: number | null = null
let lastSentFrameKey = ''

const activeBottomIndex = computed(() => props.homeNavItems.findIndex(item => item.active))

const bottomIndicatorStyle = computed(() => {
  const count = props.homeNavItems.length
  const index = activeBottomIndex.value
  if (count === 0 || index < 0) {
    return { opacity: '0' }
  }
  const gapPx = 4
  const padPx = 5
  const totalInnerGap = (count - 1) * gapPx
  const widthExpr = `calc((100% - ${padPx * 2 + totalInnerGap}px) / ${count})`
  const translateXExpr = `translate3d(calc(${index * 100}% + ${index * gapPx}px), 0, 0)`
  return {
    opacity: '1',
    width: widthExpr,
    transform: translateXExpr,
  }
})

const stopTransitionSync = () => {
  if (transitionSyncFrame !== null) {
    cancelAnimationFrame(transitionSyncFrame)
    transitionSyncFrame = null
  }
}

const syncSidebarGlassFrame = (force = false) => {
  if (!props.isMacOS) return
  if (props.useBottomNav || !sidebarRef.value) {
    if (lastSentFrameKey !== 'null' || force) {
      lastSentFrameKey = 'null'
      void window.electronAPI?.win?.setNativeGlassFrame?.(null)?.catch(() => {})
    }
    return
  }
  const rect = sidebarRef.value.getBoundingClientRect()
  if (rect.width < 1 || rect.height < 1) {
    if (lastSentFrameKey !== 'null' || force) {
      lastSentFrameKey = 'null'
      void window.electronAPI?.win?.setNativeGlassFrame?.(null)?.catch(() => {})
    }
    return
  }
  const payload = {
    x: Math.round(rect.left),
    y: Math.round(rect.top),
    width: Math.round(rect.width),
    height: Math.round(rect.height),
    cornerRadius: 0,
  }
  const key = `${payload.x}:${payload.y}:${payload.width}:${payload.height}:${payload.cornerRadius}`
  if (!force && key === lastSentFrameKey) return
  lastSentFrameKey = key
  void window.electronAPI?.win?.setNativeGlassFrame?.(payload)?.catch(() => {})
}

const startTransitionSync = () => {
  if (!props.isMacOS || props.useBottomNav) return
  stopTransitionSync()
  const startedAt = performance.now()
  const tick = () => {
    syncSidebarGlassFrame()
    if (performance.now() - startedAt < 260) {
      transitionSyncFrame = requestAnimationFrame(tick)
    } else {
      transitionSyncFrame = null
      syncSidebarGlassFrame(true)
    }
  }
  transitionSyncFrame = requestAnimationFrame(tick)
}

const handleWindowResize = () => {
  syncSidebarGlassFrame()
}

const attachSidebarObserver = () => {
  sidebarObserver?.disconnect()
  sidebarObserver = null
  if (!props.isMacOS || props.useBottomNav || !sidebarRef.value) return
  if (typeof ResizeObserver !== 'undefined') {
    sidebarObserver = new ResizeObserver(() => syncSidebarGlassFrame())
    sidebarObserver.observe(sidebarRef.value)
  }
  syncSidebarGlassFrame(true)
}

watch(
  () => [props.isMacOS, props.useBottomNav] as const,
  async () => {
    await nextTick()
    if (!props.isMacOS || props.useBottomNav) {
      sidebarObserver?.disconnect()
      sidebarObserver = null
      syncSidebarGlassFrame(true)
    } else {
      attachSidebarObserver()
    }
  },
  { immediate: true },
)

watch(
  () => props.effectiveSidebarCollapsed,
  () => {
    startTransitionSync()
  },
)

onMounted(() => {
  window.addEventListener('resize', handleWindowResize)
  attachSidebarObserver()
})

onUnmounted(() => {
  stopTransitionSync()
  sidebarObserver?.disconnect()
  sidebarObserver = null
  window.removeEventListener('resize', handleWindowResize)
  if (props.isMacOS) {
    void window.electronAPI?.win?.setNativeGlassFrame?.(null)?.catch(() => {})
  }
})
</script>

<template>
  <div class="flex h-screen w-full min-w-0 overflow-hidden relative">
    <!-- Modern Adaptive Sidebar (Flush Full-Height Rail) -->
    <aside
      v-if="!useBottomNav"
      ref="sidebarRef"
      :class="[
        'modern-sidebar flex flex-col shrink-0 z-10 transition-[width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]',
        isMacOS ? 'pt-[48px]' : 'pt-3',
        effectiveSidebarCollapsed
          ? (isMacOS ? 'w-[86px]' : 'w-[64px]')
          : 'w-[232px]'
      ]"
    >
      <div
        class="px-3 mb-4 flex items-center window-drag min-h-[36px]"
        :class="effectiveSidebarCollapsed ? 'justify-center' : 'justify-between'"
      >
        <div
          v-if="!effectiveSidebarCollapsed"
          class="flex items-center gap-2.5 pl-1 pointer-events-none select-none min-w-0"
        >
          <div class="app-logo w-7 h-7 flex items-center justify-center shrink-0">
            <AppIcon name="book-open" :size="15" :stroke-width="2" />
          </div>
          <span class="app-brand text-[14px] font-semibold tracking-tight truncate">PacilRead</span>
        </div>

        <button
          type="button"
          class="app-icon-button w-8 h-8 flex items-center justify-center no-drag cursor-pointer rounded-lg"
          :title="effectiveSidebarCollapsed ? '展开导航栏' : '折叠导航栏'"
          @click="onToggleSidebar"
        >
          <AppIcon name="sidebar-left" :size="16" />
        </button>
      </div>

      <nav class="flex-1 px-2.5 space-y-1" aria-label="主导航">
        <button
          v-for="item in homeNavItems.filter(i => i.key !== 'settings')"
          :key="item.key"
          type="button"
          :title="effectiveSidebarCollapsed ? item.label : undefined"
          :class="[
            'modern-nav-item',
            item.active ? 'is-active' : '',
            effectiveSidebarCollapsed ? '!w-11 mx-auto justify-center px-0' : ''
          ]"
          @click="item.select"
        >
          <span
            v-if="item.active && !isMacOS"
            class="modern-nav-indicator absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4 rounded-full bg-[var(--app-accent)]"
          ></span>
          <AppIcon :name="item.iconName" :size="17" />
          <span
            v-if="!effectiveSidebarCollapsed"
            class="whitespace-nowrap overflow-hidden text-ellipsis"
          >
            {{ item.label }}
          </span>
        </button>
      </nav>

      <div class="px-2.5 pb-4 pt-2 border-t border-[color-mix(in_srgb,var(--app-border)_45%,transparent)]">
        <button
          v-for="item in homeNavItems.filter(i => i.key === 'settings')"
          :key="item.key"
          type="button"
          :title="effectiveSidebarCollapsed ? item.label : undefined"
          :class="[
            'modern-nav-item',
            item.active ? 'is-active' : '',
            effectiveSidebarCollapsed ? '!w-11 mx-auto justify-center px-0' : ''
          ]"
          @click="item.select"
        >
          <span
            v-if="item.active && !isMacOS"
            class="modern-nav-indicator absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4 rounded-full bg-[var(--app-accent)]"
          ></span>
          <AppIcon :name="item.iconName" :size="17" />
          <span
            v-if="!effectiveSidebarCollapsed"
            class="whitespace-nowrap overflow-hidden text-ellipsis"
          >
            {{ item.label }}
          </span>
        </button>
      </div>
    </aside>

    <!-- Layered Main Surface -->
    <main
      :class="[
        'modern-main-surface flex-1 min-w-0 relative z-0 flex flex-col',
        isMacOS
          ? 'rounded-none mt-0'
          : isWindowMaximized || useBottomNav
            ? 'rounded-none mt-0'
            : 'rounded-tl-xl mt-0',
        isWindowMaximized ? 'is-maximized' : '',
        useBottomNav ? 'home-main-bottom is-bottom-nav' : ''
      ]"
    >
      <!-- Draggable Titlebar Region -->
      <div
        :class="[
          'h-10 max-h-10 w-full window-drag shrink-0 flex items-center justify-between relative',
          isMacOS && useBottomNav ? 'pl-[84px] pr-4' : isMacOS ? 'px-3' : 'pl-3 pr-0'
        ]"
      >
        <div v-if="isMacOS && useBottomNav" class="flex items-center gap-2 pointer-events-none select-none">
          <div class="app-logo w-6 h-6 flex items-center justify-center rounded-md">
            <AppIcon name="book-open" :size="13" :stroke-width="2" />
          </div>
          <span class="app-brand text-[13px] font-semibold">PacilRead</span>
        </div>
        <div v-else></div>

        <!-- Windows 11 Fluent Caption Controls -->
        <div v-if="!isMacOS" class="flex items-center h-10 no-drag shrink-0">
          <button
            type="button"
            class="app-window-button w-[46px] h-10 flex items-center justify-center cursor-pointer"
            title="最小化"
            @click="onMinimize"
          >
            <AppIcon name="win-minimize" :size="12" :stroke-width="1.2" />
          </button>
          <button
            type="button"
            class="app-window-button w-[46px] h-10 flex items-center justify-center cursor-pointer"
            :title="isWindowMaximized ? '还原' : '最大化'"
            @click="onToggleMaximize"
          >
            <AppIcon :name="isWindowMaximized ? 'win-restore' : 'win-maximize'" :size="11" :stroke-width="1.2" />
          </button>
          <button
            type="button"
            class="app-window-button app-window-close w-[46px] h-10 flex items-center justify-center cursor-pointer"
            title="关闭"
            @click="onClose"
          >
            <AppIcon name="win-close" :size="12" :stroke-width="1.2" />
          </button>
        </div>
      </div>

      <!-- Scrollable Content Area (extends edge-to-edge behind floating bottom pill) -->
      <div
        :class="[
          'flex-1 min-w-0 min-h-0',
          lockMainScroll
            ? 'flex flex-col overflow-hidden'
            : 'overflow-y-auto overflow-x-hidden custom-scrollbar',
          useBottomNav ? 'px-4 sm:px-6' : 'px-8 lg:px-10'
        ]"
      >
        <template v-if="lockMainScroll">
          <slot name="banner" />
          <slot />
        </template>
        <div v-else :class="useBottomNav ? 'pb-28' : 'pb-10'">
          <slot name="banner" />
          <slot />
        </div>
      </div>
    </main>

    <!-- Android-style soft bottom scrim behind floating pill nav -->
    <div
      v-if="useBottomNav"
      class="modern-bottom-nav-scrim pointer-events-none"
      aria-hidden="true"
    ></div>

    <!-- Floating Bottom Pill Nav for Narrow Windows -->
    <nav
      v-if="useBottomNav"
      class="app-bottom-nav modern-bottom-pill glass-floating-surface no-drag mx-auto"
      :class="`is-${homeBottomNavStyle}`"
      aria-label="首页导航"
    >
      <span
        class="modern-bottom-pill-indicator"
        :style="bottomIndicatorStyle"
        aria-hidden="true"
      ></span>
      <button
        v-for="item in homeNavItems"
        :key="item.key"
        type="button"
        class="app-bottom-nav-button !rounded-full"
        :class="{ 'is-active': item.active }"
        @click="item.select"
      >
        <AppIcon :name="item.iconName" :size="17" />
        <span class="app-bottom-nav-label">{{ item.label }}</span>
      </button>
    </nav>
  </div>
</template>
