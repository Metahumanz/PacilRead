<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import AppIcon, { type AppIconName } from './AppIcon.vue'

export interface AnchoredMenuItem {
  key: string
  label: string
  icon?: AppIconName
  shortcut?: string
  active?: boolean
  danger?: boolean
  disabled?: boolean
  dividerBefore?: boolean
  onSelect?: () => void
}

const props = withDefaults(defineProps<{
  open: boolean
  items: AnchoredMenuItem[]
  anchorEl?: HTMLElement | null
  anchorRect?: DOMRect | null
  point?: { x: number; y: number } | null
  align?: 'start' | 'end'
  minWidth?: number
}>(), {
  anchorEl: null,
  anchorRect: null,
  point: null,
  align: 'start',
  minWidth: 180,
})

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'select', item: AnchoredMenuItem): void
}>()

const menuRef = ref<HTMLElement | null>(null)
const position = ref({ top: 0, left: 0 })
const originY = ref<'top' | 'bottom'>('top')
let lastAnchorEl: HTMLElement | null = null

const menuStyle = computed(() => ({
  top: `${position.value.top}px`,
  left: `${position.value.left}px`,
  minWidth: `${props.minWidth}px`,
  transformOrigin: `${originY.value} ${props.align === 'end' ? 'right' : 'left'}`,
}))

const computeAndApplyPosition = (): boolean => {
  if (!props.open) return false
  const el = menuRef.value
  if (!el) return false

  const margin = 8
  const gap = 6
  const vw = window.innerWidth
  const vh = window.innerHeight
  const menuWidth = el.offsetWidth || el.getBoundingClientRect().width || props.minWidth
  const menuHeight = el.offsetHeight || el.getBoundingClientRect().height || 160

  let left = margin
  let top = margin
  let nextOriginY: 'top' | 'bottom' = 'top'

  if (props.point) {
    left = props.point.x
    top = props.point.y
    if (left + menuWidth > vw - margin) {
      left = Math.max(margin, props.point.x - menuWidth)
    }
    if (top + menuHeight > vh - margin) {
      top = Math.max(margin, props.point.y - menuHeight)
      nextOriginY = 'bottom'
    }
  } else {
    let rect: DOMRect | null = props.anchorRect
    if (!rect) {
      if (!props.anchorEl || !props.anchorEl.isConnected) {
        emit('close')
        return false
      }
      const candidate = props.anchorEl.getBoundingClientRect()
      if (candidate.width < 1 || candidate.height < 1) {
        emit('close')
        return false
      }
      rect = candidate
    }
    left = props.align === 'end' ? rect.right - menuWidth : rect.left
    top = rect.bottom + gap

    if (top + menuHeight > vh - margin) {
      const flippedTop = rect.top - gap - menuHeight
      if (flippedTop >= margin) {
        top = flippedTop
        nextOriginY = 'bottom'
      } else {
        top = Math.max(margin, vh - margin - menuHeight)
        nextOriginY = 'bottom'
      }
    }
    if (left + menuWidth > vw - margin) {
      left = Math.max(margin, vw - margin - menuWidth)
    }
    if (left < margin) left = margin
  }

  left = Math.min(Math.max(margin, left), Math.max(margin, vw - margin - menuWidth))
  top = Math.min(Math.max(margin, top), Math.max(margin, vh - margin - menuHeight))

  originY.value = nextOriginY
  position.value = { top: Math.round(top), left: Math.round(left) }
  el.style.top = `${position.value.top}px`
  el.style.left = `${position.value.left}px`
  el.style.transformOrigin = `${nextOriginY} ${props.align === 'end' ? 'right' : 'left'}`
  return true
}

const onBeforeEnter = () => {
  computeAndApplyPosition()
}

const onAfterEnter = () => {
  if (props.open && menuRef.value) {
    try { menuRef.value.focus({ preventScroll: true }) } catch {}
  }
}

const updatePosition = async () => {
  if (!props.open) return
  await nextTick()
  if (computeAndApplyPosition() && menuRef.value) {
    try { menuRef.value.focus({ preventScroll: true }) } catch {}
  }
}

const closeAndRestoreFocus = () => {
  const target = lastAnchorEl
  lastAnchorEl = null
  emit('close')
  if (target && target.isConnected) {
    nextTick(() => {
      try { target.focus({ preventScroll: true }) } catch {}
    })
  }
}

const getEnabledMenuItems = (): HTMLButtonElement[] => {
  if (!menuRef.value) return []
  return Array.from(menuRef.value.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)'))
}

const focusMenuItemAt = (index: number) => {
  const enabled = getEnabledMenuItems()
  if (enabled.length === 0) return
  const normalized = ((index % enabled.length) + enabled.length) % enabled.length
  enabled[normalized].focus({ preventScroll: true })
}

const handleSelect = (item: AnchoredMenuItem) => {
  if (item.disabled) return
  item.onSelect?.()
  emit('select', item)
  closeAndRestoreFocus()
}

const handleKeydown = (event: KeyboardEvent) => {
  if (!props.open) return
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopImmediatePropagation()
    event.stopPropagation()
    closeAndRestoreFocus()
    return
  }

  const enabled = getEnabledMenuItems()
  if (enabled.length === 0) return
  const activeEl = document.activeElement instanceof HTMLButtonElement ? document.activeElement : null
  const currentIndex = activeEl ? enabled.indexOf(activeEl) : -1

  if (event.key === 'ArrowDown') {
    event.preventDefault()
    event.stopImmediatePropagation()
    focusMenuItemAt(currentIndex < 0 ? 0 : currentIndex + 1)
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    event.stopImmediatePropagation()
    focusMenuItemAt(currentIndex < 0 ? enabled.length - 1 : currentIndex - 1)
  } else if (event.key === 'Home') {
    event.preventDefault()
    event.stopImmediatePropagation()
    focusMenuItemAt(0)
  } else if (event.key === 'End') {
    event.preventDefault()
    event.stopImmediatePropagation()
    focusMenuItemAt(enabled.length - 1)
  } else if ((event.key === 'Enter' || event.key === ' ') && currentIndex >= 0) {
    event.preventDefault()
    event.stopImmediatePropagation()
    enabled[currentIndex].click()
  }
}

const handleViewportChange = (event?: Event) => {
  if (!props.open) return
  if (event?.type === 'scroll' && event.target instanceof Node && menuRef.value?.contains(event.target)) {
    return
  }
  closeAndRestoreFocus()
}

const attachListeners = () => {
  window.addEventListener('keydown', handleKeydown, true)
  window.addEventListener('resize', handleViewportChange)
  window.addEventListener('scroll', handleViewportChange, true)
}

const detachListeners = () => {
  window.removeEventListener('keydown', handleKeydown, true)
  window.removeEventListener('resize', handleViewportChange)
  window.removeEventListener('scroll', handleViewportChange, true)
}

watch(
  () => [props.open, props.anchorEl, props.anchorRect, props.point, props.align] as const,
  ([isOpen]) => {
    if (isOpen) {
      lastAnchorEl = props.anchorEl || (document.activeElement instanceof HTMLElement ? document.activeElement : null)
      attachListeners()
      void updatePosition()
    } else {
      detachListeners()
    }
  },
  { immediate: true },
)

onUnmounted(() => {
  detachListeners()
})
</script>

<template>
  <Teleport to="body">
    <Transition name="anchored-pop" @enter="onBeforeEnter" @after-enter="onAfterEnter">
      <div
        v-if="open"
        class="fixed inset-0 z-[260]"
        @pointerdown.self="closeAndRestoreFocus"
        @contextmenu.prevent="closeAndRestoreFocus"
      >
        <div
          ref="menuRef"
          role="menu"
          tabindex="-1"
          :style="menuStyle"
          :class="{ 'is-origin-bottom': originY === 'bottom' }"
          class="anchored-menu glass-floating-surface fixed z-[261] p-1.5 rounded-[14px] shadow-2xl select-none outline-none"
          @click.stop
        >
          <div class="max-h-[calc(100vh-24px)] overflow-y-auto custom-scrollbar">
            <template v-for="item in items" :key="item.key">
              <div
                v-if="item.dividerBefore"
                class="my-1 mx-1.5 h-px bg-[color-mix(in_srgb,var(--app-border)_85%,transparent)]"
                role="separator"
              ></div>
              <button
                type="button"
                role="menuitem"
                :disabled="item.disabled"
                class="anchored-menu-item w-full px-2.5 h-8 rounded-[9px] flex items-center gap-2.5 text-left text-[12.5px] font-medium transition-colors outline-none disabled:opacity-40 disabled:cursor-not-allowed"
                :class="{
                  'is-danger text-[var(--app-danger)]': item.danger,
                  'is-active text-[var(--app-accent)]': item.active && !item.danger,
                }"
                @click="handleSelect(item)"
              >
                <AppIcon v-if="item.icon" :name="item.icon" :size="15" class="shrink-0 opacity-85" />
                <span class="flex-1 truncate">{{ item.label }}</span>
                <span v-if="item.shortcut" class="text-[11px] opacity-55 font-mono shrink-0">{{ item.shortcut }}</span>
                <AppIcon
                  v-if="item.active"
                  name="check"
                  :size="14"
                  :stroke-width="2.2"
                  class="shrink-0 text-[var(--app-accent)]"
                />
              </button>
            </template>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.anchored-menu {
  color: var(--app-text);
}

.anchored-pop-enter-active {
  transition: opacity 190ms cubic-bezier(0.22, 1, 0.36, 1);
}

.anchored-pop-leave-active {
  transition: opacity 130ms cubic-bezier(0.4, 0, 1, 1);
}

.anchored-pop-enter-active .anchored-menu {
  transition: transform 190ms cubic-bezier(0.22, 1, 0.36, 1), opacity 150ms ease-out;
}

.anchored-pop-leave-active .anchored-menu {
  transition: transform 130ms cubic-bezier(0.4, 0, 1, 1), opacity 120ms ease-in;
}

.anchored-pop-enter-from,
.anchored-pop-leave-to {
  opacity: 0;
}

.anchored-pop-enter-from .anchored-menu {
  opacity: 0;
  transform: scale(0.93) translateY(-4px);
}

.anchored-pop-leave-to .anchored-menu {
  opacity: 0;
  transform: scale(0.95) translateY(-3px);
}

.anchored-pop-enter-from .anchored-menu.is-origin-bottom {
  transform: scale(0.93) translateY(4px);
}

.anchored-pop-leave-to .anchored-menu.is-origin-bottom {
  transform: scale(0.95) translateY(3px);
}

.anchored-menu-item {
  color: var(--app-text);
}

@media (prefers-reduced-motion: reduce) {
  .anchored-pop-enter-active,
  .anchored-pop-leave-active,
  .anchored-pop-enter-active .anchored-menu,
  .anchored-pop-leave-active .anchored-menu {
    transition-duration: 80ms;
  }

  .anchored-pop-enter-from .anchored-menu,
  .anchored-pop-leave-to .anchored-menu,
  .anchored-pop-enter-from .anchored-menu.is-origin-bottom,
  .anchored-pop-leave-to .anchored-menu.is-origin-bottom {
    transform: none;
  }
}

:root:not([data-ui-mode="modern"]) .anchored-menu {
  background: color-mix(in srgb, var(--app-surface-raised) 94%, transparent);
  border: 1px solid color-mix(in srgb, var(--app-border) 92%, transparent);
  backdrop-filter: blur(24px) saturate(165%);
  -webkit-backdrop-filter: blur(24px) saturate(165%);
}

.anchored-menu-item:hover:not(:disabled),
.anchored-menu-item:focus-visible:not(:disabled) {
  background: color-mix(in srgb, var(--app-text) 7%, transparent);
}

.anchored-menu-item.is-active:hover:not(:disabled),
.anchored-menu-item.is-active:focus-visible:not(:disabled) {
  background: color-mix(in srgb, var(--app-accent) 14%, transparent);
}

.anchored-menu-item.is-danger {
  color: var(--app-danger);
}

.anchored-menu-item.is-danger:hover:not(:disabled),
.anchored-menu-item.is-danger:focus-visible:not(:disabled) {
  background: color-mix(in srgb, var(--app-danger) 12%, transparent);
}
</style>
