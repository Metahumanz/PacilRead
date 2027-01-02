<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, ref, onMounted, onUnmounted, watch } from 'vue'
import { useSettings } from './composables/useSettings'
import { useAppTheme } from './composables/useAppTheme'
import { hasReadingStatsHistory } from './utils/readingStatsAvailability'
import { isSwipeBackBlockedTarget, shouldTriggerSwipeBack } from './utils/touchNavigation'
import type { BookmarkTarget } from './composables/useBookmarks'
import type { HomeNavItem } from './types/shell'
import BookshelfView from './components/BookshelfView.vue'
import AppShellClassic from './components/shell/AppShellClassic.vue'
import AppShellModern from './components/shell/AppShellModern.vue'
import AsyncViewLoading from './components/common/AsyncViewLoading.vue'
import AppToastHost from './components/common/AppToastHost.vue'
import AppConfirmDialog from './components/common/AppConfirmDialog.vue'
import ModernUiUpgradeBanner from './components/common/ModernUiUpgradeBanner.vue'
import LiquidGlassFilters from './components/common/LiquidGlassFilters.vue'

const ReaderView = defineAsyncComponent({ loader: () => import('./components/ReaderView.vue'), loadingComponent: AsyncViewLoading, delay: 120 })
const SettingsView = defineAsyncComponent({ loader: () => import('./components/SettingsView.vue'), loadingComponent: AsyncViewLoading, delay: 120 })
const ReadingStatsView = defineAsyncComponent({ loader: () => import('./components/ReadingStatsView.vue'), loadingComponent: AsyncViewLoading, delay: 120 })
const BookmarksView = defineAsyncComponent({ loader: () => import('./components/BookmarksView.vue'), loadingComponent: AsyncViewLoading, delay: 120 })

type View = 'bookshelf' | 'reader' | 'settings' | 'stats' | 'bookmarks'
type NonStatsView = Exclude<View, 'stats'>

const settings = useSettings()
const {
  sidebarCollapsed,
  autoOpenLastRead,
  readingTimeTrackingEnabled,
  readingTimeStatsHidden,
  homeNavAutoSwitchEnabled,
  homeNavManualMode,
  homeBottomNavStyle,
  homeNavPortraitMode,
  homeNavLandscapeMode,
  homeFixedSidebarStyle,
  loadAllSettings,
  saveSetting
} = settings
const { appThemeStyle, appUiMode } = useAppTheme()

const initialBootReady = ref(false)

const currentView = ref<View>('bookshelf')
const selectedBookId = ref<number | null>(null)
const selectedBookmarkTarget = ref<BookmarkTarget | null>(null)
const statsBookId = ref<number | null>(null)
const statsReturnView = ref<NonStatsView>('settings')
const statsCanReturnToGlobal = ref(false)
const showStatsNav = ref(false)
const isImmersive = ref(false)
const showQuitConfirm = ref(false)
const isWindowMaximized = ref(false)
const isMacOS = ref(false)
const windowWidth = ref(typeof window === 'undefined' ? 1200 : window.innerWidth)
const windowHeight = ref(typeof window === 'undefined' ? 800 : window.innerHeight)
const bookshelfViewRef = ref<InstanceType<typeof BookshelfView> | null>(null)
let offWindowMaximized: (() => void) | null = null
let offWindowFullScreen: (() => void) | null = null
let offMenuAction: (() => void) | null = null

const updateWindowSize = () => {
  windowWidth.value = window.innerWidth
  windowHeight.value = window.innerHeight
}

const normalizeHomeNavMode = (mode: string) => {
  if (mode === 'bottom' || mode === 'sidebar' || mode === 'drawer') return mode
  return 'sidebar'
}

const resolvedHomeNavMode = computed(() => {
  if (!homeNavAutoSwitchEnabled.value) {
    return homeNavManualMode.value === 'bottom' ? 'bottom' : 'sidebar'
  }

  const isNarrow = windowWidth.value < 768
  const isPortrait = windowHeight.value > windowWidth.value
  const triggerCompact = appUiMode.value === 'modern' ? isNarrow : (isNarrow || isPortrait)
  const preferredMode = normalizeHomeNavMode(
    triggerCompact ? homeNavPortraitMode.value : homeNavLandscapeMode.value
  )

  if (preferredMode === 'drawer') return isNarrow ? 'bottom' : 'sidebar'
  return preferredMode
})

const useBottomNav = computed(() => resolvedHomeNavMode.value === 'bottom')
const effectiveSidebarCollapsed = computed(() => (
  sidebarCollapsed.value || homeFixedSidebarStyle.value === 'compact'
))

const homeNavItems = computed<HomeNavItem[]>(() => [
  {
    key: 'bookshelf' as const,
    label: '书架',
    icon: '📚',
    iconName: 'bookshelf' as const,
    visible: true,
    active: currentView.value === 'bookshelf',
    select: () => { currentView.value = 'bookshelf' }
  },
  {
    key: 'stats' as const,
    label: '统计',
    icon: '⏱️',
    iconName: 'stats' as const,
    visible: showStatsNav.value,
    active: currentView.value === 'stats',
    select: () => { openGlobalStats() }
  },
  {
    key: 'bookmarks' as const,
    label: '书签',
    icon: '🔖',
    iconName: 'bookmarks' as const,
    visible: true,
    active: currentView.value === 'bookmarks',
    select: () => { currentView.value = 'bookmarks' }
  },
  {
    key: 'settings' as const,
    label: '设置',
    icon: '⚙️',
    iconName: 'settings' as const,
    visible: true,
    active: currentView.value === 'settings',
    select: () => { currentView.value = 'settings' }
  }
].filter(item => item.visible))

const activeShellComponent = computed(() => (
  appUiMode.value === 'modern' ? AppShellModern : AppShellClassic
))

const toggleSidebar = () => {
  sidebarCollapsed.value = !sidebarCollapsed.value
  saveSetting('sidebarCollapsed', sidebarCollapsed.value ? 'true' : 'false')
}

const refreshHomeAvailability = async () => {
  try {
    const hasHistory = await hasReadingStatsHistory()
    showStatsNav.value = readingTimeTrackingEnabled.value || (!readingTimeStatsHidden.value && hasHistory)
  } catch (_) {
    showStatsNav.value = readingTimeTrackingEnabled.value
  }
}

const openBook = (bookId: number, target?: BookmarkTarget | null) => {
  selectedBookId.value = bookId
  selectedBookmarkTarget.value = target || null
  currentView.value = 'reader'
}

const goBack = () => {
  currentView.value = 'bookshelf'
  selectedBookId.value = null
  selectedBookmarkTarget.value = null
  isImmersive.value = false
  window.electronAPI.win.setFullScreen(false)
  window.electronAPI.win.setControlsVisible(true)
  refreshHomeAvailability()
}

const exitReaderShellForStats = async () => {
  isImmersive.value = false
  await window.electronAPI.win.setFullScreen(false)
  await window.electronAPI.win.setControlsVisible(true)
}

const openGlobalStats = async () => {
  if (currentView.value === 'reader') {
    statsReturnView.value = 'reader'
    await exitReaderShellForStats()
  } else {
    statsReturnView.value = currentView.value as NonStatsView
  }
  statsBookId.value = null
  statsCanReturnToGlobal.value = false
  currentView.value = 'stats'
}

const openBookStatsFromReader = async (bookId: number) => {
  statsReturnView.value = 'reader'
  statsBookId.value = bookId
  statsCanReturnToGlobal.value = false
  await exitReaderShellForStats()
  currentView.value = 'stats'
}

const openStatsBook = (bookId: number) => {
  statsBookId.value = bookId
  statsCanReturnToGlobal.value = true
}

const closeStats = () => {
  if (statsBookId.value !== null && statsCanReturnToGlobal.value) {
    statsBookId.value = null
    statsCanReturnToGlobal.value = false
    return
  }
  statsBookId.value = null
  statsCanReturnToGlobal.value = false
  currentView.value = statsReturnView.value
  refreshHomeAvailability()
}

const toggleImmersive = async (val: boolean) => {
  isImmersive.value = val
  await window.electronAPI.win.setFullScreen(val)
}

const minimizeWindow = () => window.electronAPI.win.minimize()
const toggleMaximize = () => window.electronAPI.win.toggleMaximize()
const closeWindow = () => {
  window.electronAPI.app.quit()
}

const handleMenuAction = async (action: string) => {
  if (action === 'open-settings') {
    if (currentView.value === 'reader') {
      await exitReaderShellForStats()
    }
    currentView.value = 'settings'
  } else if (action === 'toggle-sidebar') {
    toggleSidebar()
  } else if (action === 'import-book') {
    if (currentView.value === 'reader') return
    currentView.value = 'bookshelf'
    await nextTick()
    void bookshelfViewRef.value?.triggerImport()
  } else if (action === 'import-folder') {
    if (currentView.value === 'reader') return
    currentView.value = 'bookshelf'
    await nextTick()
    void bookshelfViewRef.value?.triggerFolderImport()
  } else if (action === 'focus-search') {
    if (currentView.value === 'reader') return
    currentView.value = 'bookshelf'
    await nextTick()
    bookshelfViewRef.value?.focusSearch()
  }
}

const handleGlobalKeydown = (e: KeyboardEvent) => {
  const target = e.target as HTMLElement | null
  const isEditable = Boolean(
    target
    && (
      target.tagName === 'INPUT'
      || target.tagName === 'TEXTAREA'
      || target.tagName === 'SELECT'
      || target.isContentEditable
    ),
  )

  if (!isMacOS.value && e.ctrlKey && !e.altKey && !e.metaKey && !isEditable) {
    if (e.key === ',') {
      e.preventDefault()
      void handleMenuAction('open-settings')
      return
    }
    if (e.key === '\\' || e.code === 'Backslash') {
      e.preventDefault()
      void handleMenuAction('toggle-sidebar')
      return
    }
    if (e.key.toLowerCase() === 'o') {
      e.preventDefault()
      void handleMenuAction(e.shiftKey ? 'import-folder' : 'import-book')
      return
    }
  }

  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f' && currentView.value === 'bookshelf') {
    e.preventDefault()
    bookshelfViewRef.value?.focusSearch()
    return
  }

  if (e.key === 'Escape') {
    if (showQuitConfirm.value) {
      window.electronAPI.app.quit()
      return
    }
    if (e.defaultPrevented || document.querySelector('[role="menu"], [role="dialog"][aria-modal="true"]')) {
      return
    }
    if (currentView.value === 'settings') {
      goBack()
      return
    }
    if (currentView.value === 'bookmarks') {
      goBack()
      return
    }
    if (currentView.value === 'stats') {
      closeStats()
      return
    }
    if (currentView.value === 'bookshelf') {
      showQuitConfirm.value = true
      return
    }
    if (currentView.value === 'reader') {
      goBack()
      return
    }
  } else if (e.key === 'Enter' && showQuitConfirm.value) {
    window.electronAPI.app.quit()
  }
}

const cancelQuit = () => { showQuitConfirm.value = false }
const confirmQuit = () => { window.electronAPI.app.quit() }

let touchStartClientX = 0
let touchStartX = 0
let touchStartY = 0
let touchStartTime = 0
let touchMulti = false
let touchBlocked = false
let touchCancelled = false

const handleTouchStart = (e: TouchEvent) => {
  if (e.touches.length !== 1) {
    touchMulti = true
    return
  }
  const touch = e.touches[0]
  touchStartClientX = touch.clientX
  touchStartX = touch.screenX
  touchStartY = touch.screenY
  touchStartTime = performance.now()
  touchMulti = false
  touchCancelled = false
  touchBlocked = isSwipeBackBlockedTarget(e.target)
}

const handleTouchCancel = () => {
  touchCancelled = true
}

const handleTouchEnd = (e: TouchEvent) => {
  const touch = e.changedTouches[0]
  if (!touch) return
  if (
    currentView.value !== 'bookshelf'
    && currentView.value !== 'reader'
    && shouldTriggerSwipeBack({
      startClientX: touchStartClientX,
      startX: touchStartX,
      startY: touchStartY,
      endX: touch.screenX,
      endY: touch.screenY,
      durationMs: performance.now() - touchStartTime,
      multiTouch: touchMulti || e.touches.length > 0,
      cancelled: touchCancelled,
      blockedTarget: touchBlocked,
    })
  ) {
    if (currentView.value === 'stats') closeStats()
    else goBack()
  }
  touchMulti = false
  touchBlocked = false
  touchCancelled = false
}

onMounted(async () => {
  window.addEventListener('keydown', handleGlobalKeydown)
  window.addEventListener('resize', updateWindowSize)
  window.addEventListener('touchstart', handleTouchStart, { passive: true })
  window.addEventListener('touchcancel', handleTouchCancel, { passive: true })
  window.addEventListener('touchend', handleTouchEnd, { passive: true })
  updateWindowSize()
  try { isMacOS.value = (await window.electronAPI.app.getPlatform()) === 'darwin' } catch {}

  try {
    await loadAllSettings()
  } finally {
    initialBootReady.value = true
  }
  await refreshHomeAvailability()

  if (autoOpenLastRead.value) {
    try {
      const recentBook = await window.electronAPI.library.getMostRecentBook()
      if (recentBook) {
        selectedBookId.value = recentBook.id
        selectedBookmarkTarget.value = null
        currentView.value = 'reader'
      }
    } catch (e) {
      console.error('Auto open last read failed:', e)
    }
  }

  // Sync window maximized state & menu actions
  try {
    isWindowMaximized.value = await window.electronAPI.win.getIsMaximized()
    offWindowMaximized = window.electronAPI.win.onMaximized((val: boolean) => {
      isWindowMaximized.value = val
    })
    offWindowFullScreen = window.electronAPI.win.onFullScreen((val: boolean) => {
      isImmersive.value = val
    })
    offMenuAction = window.electronAPI.app.onMenuAction((action: string) => {
      void handleMenuAction(action)
    })
  } catch {}
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleGlobalKeydown)
  window.removeEventListener('resize', updateWindowSize)
  window.removeEventListener('touchstart', handleTouchStart)
  window.removeEventListener('touchcancel', handleTouchCancel)
  window.removeEventListener('touchend', handleTouchEnd)
  offWindowMaximized?.()
  offWindowFullScreen?.()
  offMenuAction?.()
  offWindowMaximized = null
  offWindowFullScreen = null
  offMenuAction = null
})

watch([readingTimeTrackingEnabled, readingTimeStatsHidden], () => {
  refreshHomeAvailability()
})

watch(
  [() => currentView.value === 'reader', appUiMode, useBottomNav],
  ([inReader, uiMode, bottomNav]) => {
    const showGlass = !inReader && uiMode === 'modern' && !bottomNav
    window.electronAPI?.win?.setNativeGlassVisible?.(showGlass)?.catch(() => {})
  },
  { immediate: true },
)
</script>

<template>
  <div
    :style="appThemeStyle"
    :class="currentView === 'reader'
      ? 'min-h-screen bg-transparent text-slate-800 dark:text-white selection:bg-blue-500/30 overflow-hidden font-sans'
      : 'app-shell'"
  >
    <LiquidGlassFilters />
    <AppToastHost />
    <AppConfirmDialog />

    <!-- Quit Confirmation Modal -->
    <Teleport to="body">
      <Transition name="fade">
        <div v-if="showQuitConfirm" class="fixed inset-0 app-modal-backdrop z-[245] flex items-center justify-center p-6" @click.self="cancelQuit">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="quit-confirm-title"
            :class="appUiMode === 'modern' ? 'modern-dialog-card p-6 max-w-sm w-full text-center text-[var(--app-text)]' : 'app-card app-card-strong p-6 max-w-sm w-full text-center'"
          >
            <h3 id="quit-confirm-title" class="text-[18px] font-semibold mb-2 app-title">退出阅读器</h3>
            <p class="text-[13px] app-muted mb-6">确定要退出 PacilRead 吗？</p>
            <div class="flex gap-3">
              <button @click="cancelQuit" class="app-button flex-1 text-[13px]" :class="appUiMode === 'modern' ? 'modern-ctrl-md justify-center' : 'py-2'">取消</button>
              <button
                @click="confirmQuit"
                class="app-button flex-1 text-[13px]"
                :class="appUiMode === 'modern' ? 'modern-danger-solid modern-ctrl-md justify-center' : 'app-button-danger py-2'"
              >
                退出 (ESC/Enter)
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <Transition name="fade" mode="out-in">
      <!-- Wait for initial settings resolution to avoid shell/theme flash on startup -->
      <div v-if="!initialBootReady" class="h-screen w-full"></div>

      <!-- Full Screen Reader -->
      <ReaderView
        v-else-if="currentView === 'reader' && selectedBookId"
        :book-id="selectedBookId"
        :initial-bookmark="selectedBookmarkTarget"
        :is-immersive="isImmersive"
        @toggle-immersive="toggleImmersive"
        @go-back="goBack"
        @open-book-stats="openBookStatsFromReader"
      />

      <!-- Adaptive App Shell (Modern / Classic) -->
      <div v-else key="home-shell" class="h-screen w-full min-w-0 overflow-hidden">
        <component
          :is="activeShellComponent"
          :is-mac-o-s="isMacOS"
          :use-bottom-nav="useBottomNav"
          :home-bottom-nav-style="homeBottomNavStyle"
          :effective-sidebar-collapsed="effectiveSidebarCollapsed"
          :is-window-maximized="isWindowMaximized"
          :lock-main-scroll="currentView === 'settings'"
          :home-nav-items="homeNavItems"
          :on-toggle-sidebar="toggleSidebar"
          :on-minimize="minimizeWindow"
          :on-toggle-maximize="toggleMaximize"
          :on-close="closeWindow"
        >
          <template #banner>
            <ModernUiUpgradeBanner v-if="appUiMode === 'classic'" />
          </template>

          <Transition :name="appUiMode === 'modern' ? 'app-page-switch' : 'fade'" mode="out-in">
            <BookshelfView
              v-if="currentView === 'bookshelf'"
              ref="bookshelfViewRef"
              @open-book="openBook"
              class="fade-element max-w-7xl mx-auto"
            />
            <SettingsView
              v-else-if="currentView === 'settings'"
              @back="currentView = 'bookshelf'"
              @open-reading-stats="openGlobalStats"
              @refresh-settings="() => {}"
              class="fade-element max-w-5xl w-full mx-auto flex-1 min-h-0"
            />
            <ReadingStatsView
              v-else-if="currentView === 'stats'"
              :book-id="statsBookId"
              @back="closeStats"
              @open-book-stats="openStatsBook"
              class="fade-element max-w-5xl mx-auto"
            />
            <BookmarksView
              v-else-if="currentView === 'bookmarks'"
              @open-book="openBook"
              class="fade-element max-w-5xl mx-auto"
            />
          </Transition>
        </component>
      </div>
    </Transition>
  </div>
</template>

<style>
</style>
