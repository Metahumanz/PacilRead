<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useConfirmDialogState } from '../../composables/useConfirmDialog'
import { useAppTheme } from '../../composables/useAppTheme'
import AppIcon from './AppIcon.vue'

const { activeDialog, resolveActiveDialog } = useConfirmDialogState()
const { appUiMode } = useAppTheme()
const isModern = computed(() => appUiMode.value === 'modern')
const confirmButtonRef = ref<HTMLButtonElement | null>(null)

const handleKeydown = (e: KeyboardEvent) => {
  if (!activeDialog.value) return
  if (e.key === 'Escape') {
    e.preventDefault()
    e.stopPropagation()
    resolveActiveDialog(activeDialog.value.mode === 'alert')
  } else if (e.key === 'Enter') {
    e.preventDefault()
    e.stopPropagation()
    resolveActiveDialog(true)
  }
}

watch(activeDialog, async (dialog) => {
  if (dialog) {
    await nextTick()
    confirmButtonRef.value?.focus()
  }
})

onMounted(() => {
  window.addEventListener('keydown', handleKeydown, true)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown, true)
})
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div
        v-if="activeDialog"
        class="fixed inset-0 app-modal-backdrop z-[240] flex items-center justify-center p-6"
        @click.self="resolveActiveDialog(activeDialog.mode === 'alert')"
      >
        <div
          class="w-full max-w-md p-6 text-[var(--app-text)]"
          :class="isModern ? 'modern-dialog-card' : 'app-card app-card-strong shadow-2xl'"
          role="dialog"
          aria-modal="true"
          aria-labelledby="app-confirm-dialog-title"
        >
          <div class="flex items-start justify-between gap-4">
            <h3 id="app-confirm-dialog-title" class="text-[17px] font-semibold app-title">
              {{ activeDialog.title }}
            </h3>
            <button
              type="button"
              :class="isModern ? 'modern-dialog-close' : 'app-icon-button w-7 h-7 flex items-center justify-center shrink-0'"
              aria-label="关闭弹窗"
              @click="resolveActiveDialog(activeDialog.mode === 'alert')"
            >
              <AppIcon name="x" :size="15" />
            </button>
          </div>

          <p class="mt-3 text-[13px] app-muted leading-6 whitespace-pre-line">
            {{ activeDialog.message }}
          </p>

          <div class="mt-6 flex justify-end gap-2.5">
            <button
              v-if="activeDialog.mode === 'confirm'"
              type="button"
              class="app-button px-4 text-[13px]"
              :class="isModern ? 'modern-ctrl-md justify-center' : 'py-2'"
              @click="resolveActiveDialog(false)"
            >
              {{ activeDialog.cancelText }}
            </button>
            <button
              ref="confirmButtonRef"
              type="button"
              class="app-button px-4 text-[13px]"
              :class="[
                isModern ? 'modern-ctrl-md justify-center' : 'py-2',
                activeDialog.tone === 'danger'
                  ? (isModern ? 'modern-danger-solid' : 'app-button-danger')
                  : 'app-button-primary',
              ]"
              @click="resolveActiveDialog(true)"
            >
              {{ activeDialog.confirmText }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
