<script setup lang="ts">
import { useNotifications } from '../../composables/useNotifications'

const { notifications, dismissNotification } = useNotifications()
</script>

<template>
  <div class="toast-host" aria-label="通知">
    <TransitionGroup name="toast">
      <div
        v-for="item in notifications"
        :key="item.id"
        class="toast-item"
        :class="`toast-${item.type}`"
        :role="item.type === 'error' ? 'alert' : 'status'"
        :aria-live="item.type === 'error' ? 'assertive' : 'polite'"
      >
        <span class="toast-mark" aria-hidden="true">{{ item.type === 'success' ? '✓' : item.type === 'error' ? '!' : '•' }}</span>
        <span class="toast-message">{{ item.message }}</span>
        <button class="toast-close" type="button" aria-label="关闭通知" @click="dismissNotification(item.id)">×</button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.toast-host { position: fixed; z-index: 10000; bottom: 24px; right: 24px; display: grid; gap: 10px; width: min(380px, calc(100vw - 32px)); pointer-events: none; }
.toast-item { display: grid; grid-template-columns: 22px 1fr auto; align-items: start; gap: 10px; padding: 12px 12px 12px 14px; border: 1px solid var(--app-border); border-radius: 12px; color: var(--app-text); background: var(--app-surface-raised); box-shadow: 0 12px 34px rgba(0, 0, 0, .18); pointer-events: auto; }
.toast-mark { display: grid; place-items: center; width: 21px; height: 21px; border-radius: 50%; font-weight: 700; }
.toast-success .toast-mark { color: #087a45; background: rgba(34, 197, 94, .16); }
.toast-error .toast-mark { color: #c13232; background: rgba(239, 68, 68, .16); }
.toast-warning .toast-mark { color: #a65d00; background: rgba(245, 158, 11, .18); }
.toast-message { font-size: 13px; line-height: 1.55; overflow-wrap: anywhere; }
.toast-close { border: 0; padding: 0 2px; color: var(--app-text-muted); background: transparent; font-size: 20px; line-height: 1; cursor: pointer; }
.toast-enter-active { transition: opacity 220ms cubic-bezier(0.22, 1, 0.36, 1), transform 260ms cubic-bezier(0.22, 1, 0.36, 1); }
.toast-leave-active { transition: opacity 160ms cubic-bezier(0.4, 0, 1, 1), transform 160ms cubic-bezier(0.4, 0, 1, 1); }
.toast-move { transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1); }
.toast-enter-from { opacity: 0; transform: translateY(12px) scale(0.96); }
.toast-leave-to { opacity: 0; transform: translateX(18px) scale(0.96); }
@media (max-width: 768px) { .toast-host { bottom: 86px; right: 12px; width: calc(100vw - 24px); } }
@media (prefers-reduced-motion: reduce) {
  .toast-enter-active, .toast-leave-active, .toast-move { transition-duration: 60ms; }
  .toast-enter-from, .toast-leave-to { transform: none; }
}
</style>
