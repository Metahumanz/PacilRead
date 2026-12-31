<script setup lang="ts">
import { useAppTheme } from '../../composables/useAppTheme'
import { notifySuccess } from '../../composables/useNotifications'
import AppIcon from './AppIcon.vue'

const { showModernUiPrompt, setAppUiMode, dismissModernUiPrompt } = useAppTheme()

const switchToModern = async () => {
  await setAppUiMode('modern')
  notifySuccess('已切换为现代界面，随时可在设置 → 外观显示切回经典版')
}
</script>

<template>
  <Transition name="fade">
    <div
      v-if="showModernUiPrompt"
      class="app-card mb-4 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
    >
      <div class="flex items-center gap-3 min-w-0">
        <span class="w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--app-accent-soft)] text-[var(--app-accent)] shrink-0">
          <AppIcon name="sparkles" :size="17" />
        </span>
        <div class="min-w-0">
          <div class="text-[13px] font-semibold app-title">全新现代界面已就绪</div>
          <div class="text-[12px] app-muted truncate">支持系统原生透底质感与清爽矢量布局，老配置可随时无损切回</div>
        </div>
      </div>

      <div class="flex items-center gap-2 shrink-0 ml-auto">
        <button
          type="button"
          class="app-button app-button-primary px-3.5 py-1.5 text-[12px]"
          @click="switchToModern"
        >
          一键切换现代版
        </button>
        <button
          type="button"
          class="app-button px-3 py-1.5 text-[12px]"
          @click="dismissModernUiPrompt"
        >
          暂不
        </button>
      </div>
    </div>
  </Transition>
</template>
