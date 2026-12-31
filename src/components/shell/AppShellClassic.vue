<script setup lang="ts">
import type { HomeNavItem } from '../../types/shell'

defineProps<{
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
</script>

<template>
  <!-- PowerToys Style App Layout -->
  <div class="flex h-screen w-full min-w-0 overflow-hidden relative">
    <!-- Sidebar -->
    <aside
      v-if="!useBottomNav"
      :class="[
        'app-sidebar flex flex-col shrink-0 z-10 transition-all duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)]',
        isMacOS ? 'pt-[52px]' : 'pt-6',
        effectiveSidebarCollapsed ? 'w-[68px]' : 'w-[260px]'
      ]"
    >
      <div class="px-4 mb-6 flex items-center window-drag relative min-h-[32px]">
        <button @click="onToggleSidebar" class="app-icon-button absolute left-4 w-9 h-9 flex items-center justify-center text-lg active:scale-95 no-drag cursor-pointer z-50" title="折叠导航栏">
          ☰
        </button>
        <div class="flex items-center gap-3 ml-12 transition-opacity duration-300 pointer-events-none" :class="effectiveSidebarCollapsed ? 'opacity-0' : 'opacity-100'">
          <div class="app-logo w-8 h-8 flex items-center justify-center font-bold text-lg italic">P</div>
          <h1 class="app-brand text-[15px] font-semibold">PacilRead</h1>
        </div>
      </div>

      <nav class="flex-1 px-3 space-y-1">
        <button
          v-for="item in homeNavItems.filter(item => item.key !== 'settings')"
          :key="item.key"
          @click="item.select"
          :class="item.active ? 'is-active relative' : ''"
          class="app-nav-button flex items-center group"
        >
          <div v-if="item.active" class="app-nav-indicator absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4"></div>
          <div class="w-8 flex justify-center shrink-0">
            <span class="text-[18px] opacity-80 group-hover:opacity-100 group-hover:scale-110 transition-transform">{{ item.icon }}</span>
          </div>
          <span class="text-[13px] font-medium opacity-90 whitespace-nowrap overflow-hidden transition-all duration-300 ml-2" :class="effectiveSidebarCollapsed ? 'w-0 opacity-0' : 'w-full'">{{ item.label }}</span>
        </button>
      </nav>

      <div class="px-3 pb-6">
        <button
          v-for="item in homeNavItems.filter(item => item.key === 'settings')"
          :key="item.key"
          @click="item.select"
          :class="item.active ? 'is-active relative' : ''"
          class="app-nav-button flex items-center group"
        >
          <div v-if="item.active" class="app-nav-indicator absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-4"></div>
          <div class="w-8 flex justify-center shrink-0">
            <span class="text-[18px] opacity-80 group-hover:opacity-100 group-hover:scale-110 transition-transform">{{ item.icon }}</span>
          </div>
          <span class="text-[13px] font-medium opacity-90 whitespace-nowrap overflow-hidden transition-all duration-300 ml-2" :class="effectiveSidebarCollapsed ? 'w-0 opacity-0' : 'w-full'">{{ item.label }}</span>
        </button>
      </div>
    </aside>

    <!-- Content Pane -->
    <main
      :class="[
        isWindowMaximized || useBottomNav ? 'rounded-none mt-0' : 'rounded-tl-lg mt-1',
        useBottomNav ? 'home-main-bottom' : ''
      ]"
      class="flex-1 min-w-0 bg-transparent relative z-0 flex flex-col maximize-ease"
    >
      <!-- Draggable Top Bar Area with Controls -->
      <div class="h-10 max-h-10 w-full window-drag shrink-0 rounded-tl-lg flex justify-end items-center relative">
        <div v-if="!isMacOS" class="flex items-center h-10 no-drag">
          <button @click="onMinimize" class="app-window-button w-12 h-10 flex items-center justify-center group cursor-pointer">
            <span class="text-[14px] opacity-70 group-hover:opacity-100">⎯</span>
          </button>
          <button @click="onToggleMaximize" class="app-window-button w-12 h-10 flex items-center justify-center group cursor-pointer">
            <Transition name="icon-fade" mode="out-in">
              <span v-if="!isWindowMaximized" key="max" class="text-[12px] opacity-70 group-hover:opacity-100">⬜</span>
              <span v-else key="restore" class="text-[12px] opacity-70 group-hover:opacity-100">❐</span>
            </Transition>
          </button>
          <button @click="onClose" class="app-window-button app-window-close w-12 h-10 flex items-center justify-center group cursor-pointer">
            <span class="text-[16px] opacity-70 group-hover:opacity-100">✕</span>
          </button>
        </div>
      </div>

      <div
        :class="[
          'flex-1 min-w-0 min-h-0',
          lockMainScroll
            ? 'flex flex-col overflow-hidden'
            : 'overflow-y-auto overflow-x-hidden custom-scrollbar',
          lockMainScroll
            ? (useBottomNav ? 'px-4 sm:px-6' : 'px-10')
            : (useBottomNav ? 'px-4 sm:px-6 pb-28' : 'px-10 pb-10')
        ]"
      >
        <slot name="banner" />
        <slot />
      </div>
    </main>

    <nav v-if="useBottomNav" class="app-bottom-nav no-drag" :class="`is-${homeBottomNavStyle}`" aria-label="首页导航">
      <button
        v-for="item in homeNavItems"
        :key="item.key"
        @click="item.select"
        class="app-bottom-nav-button"
        :class="{ 'is-active': item.active }"
        type="button"
      >
        <span class="app-bottom-nav-icon">{{ item.icon }}</span>
        <span class="app-bottom-nav-label">{{ item.label }}</span>
      </button>
    </nav>
  </div>
</template>
