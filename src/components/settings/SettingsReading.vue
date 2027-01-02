<script setup lang="ts">
import { useSettings } from '../../composables/useSettings'
import { formatShortcutKey } from '../../utils/keyboardShortcuts'
import AppIcon from '../common/AppIcon.vue'

const {
  toggleKeyHints,
  toggleAutoOpenLastRead,
  addNextKey,
  removeNextKey,
  addPrevKey,
  removePrevKey,
  shortcutMessage,
} = defineProps<{
  toggleKeyHints: () => void
  toggleAutoOpenLastRead: () => void
  addNextKey: (e: KeyboardEvent) => void
  removeNextKey: (k: string) => void
  addPrevKey: (e: KeyboardEvent) => void
  removePrevKey: (k: string) => void
  shortcutMessage: string
}>()

const settings = useSettings()
const { appUiMode, showKeyHints, autoOpenLastRead, nextKeys, prevKeys, bookshelfShowAddEntry, saveSetting } = settings

const toggleBookshelfAddEntry = async () => {
  await saveSetting('bookshelf_show_add_entry', bookshelfShowAddEntry.value ? 'true' : 'false')
}
</script>

<template>
  <div class="mb-8">
    <h3 class="app-section-label text-[14px] mb-3 px-1">阅读交互</h3>
    <div class="app-card app-card-hover app-divide-y">
      
      <div class="flex items-center justify-between gap-4 p-4 app-row">
        <div class="flex items-start gap-4 min-w-0">
          <span class="w-5 flex justify-center shrink-0 mt-0.5 opacity-80">
            <AppIcon v-if="appUiMode === 'modern'" name="lightbulb" :size="18" />
            <span v-else class="text-xl leading-none">💡</span>
          </span>
          <div class="min-w-0">
            <div class="text-[14px] font-medium app-title">显示操作浮层提示</div>
            <div class="text-[12px] app-muted mt-0.5">进入阅读页时屏幕底部会浮现操作引导帮助</div>
          </div>
        </div>
        <label class="flex items-center cursor-pointer relative shrink-0">
          <input type="checkbox" v-model="showKeyHints" @change="toggleKeyHints" class="peer sr-only" />
          <div class="app-switch"></div>
        </label>
      </div>

      <div class="flex items-center justify-between gap-4 p-4 app-row">
        <div class="flex items-start gap-4 min-w-0">
          <span class="w-5 flex justify-center shrink-0 mt-0.5 opacity-80">
            <AppIcon v-if="appUiMode === 'modern'" name="rocket" :size="18" />
            <span v-else class="text-xl leading-none">🚀</span>
          </span>
          <div class="min-w-0">
            <div class="text-[14px] font-medium app-title">启动直达续读</div>
            <div class="text-[12px] app-muted mt-0.5">打开软件直接跳入上次阅读的书籍而不在书架层停留</div>
          </div>
        </div>
        <label class="flex items-center cursor-pointer relative shrink-0">
          <input type="checkbox" v-model="autoOpenLastRead" @change="toggleAutoOpenLastRead" class="peer sr-only" />
          <div class="app-switch"></div>
        </label>
      </div>

      <div class="flex items-center justify-between gap-4 p-4 app-row">
        <div class="flex items-start gap-4 min-w-0">
          <span class="w-5 flex justify-center shrink-0 mt-0.5 opacity-80">
            <AppIcon v-if="appUiMode === 'modern'" name="plus" :size="18" />
            <span v-else class="text-xl leading-none">＋</span>
          </span>
          <div class="min-w-0">
            <div class="text-[14px] font-medium app-title">显示书架添加入口</div>
            <div class="text-[12px] app-muted mt-0.5">控制书架顶部按钮、网格卡片和列表页脚的添加书籍入口</div>
          </div>
        </div>
        <label class="flex items-center cursor-pointer relative shrink-0">
          <input type="checkbox" v-model="bookshelfShowAddEntry" @change="toggleBookshelfAddEntry" class="peer sr-only" />
          <div class="app-switch"></div>
        </label>
      </div>

      <div class="p-4 app-row">
        <div class="flex items-start gap-4">
          <span class="w-5 flex justify-center shrink-0 mt-0.5 opacity-80">
            <AppIcon v-if="appUiMode === 'modern'" name="keyboard" :size="18" />
            <span v-else class="text-xl leading-none">⌨️</span>
          </span>
          <div class="flex-1 min-w-0">
            <div class="text-[14px] font-medium app-title">翻页按键绑定</div>
            <div class="text-[12px] app-muted mt-0.5 mb-3">自定义全局翻页按键（点击下方已绑按键可移除）</div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
              <div>
                <label class="block text-[12px] app-muted mb-2 font-medium">下一页 / 下一章绑定</label>
                <div class="flex flex-wrap gap-1.5 mb-2 min-h-[28px]">
                  <button v-for="k in nextKeys" :key="k" type="button" @click="removeNextKey(k)" class="app-badge px-2 py-0.5 text-[11px] font-mono cursor-pointer hover:text-[var(--app-danger)] transition-colors inline-flex items-center gap-1" :aria-label="`移除 ${formatShortcutKey(k)} 绑定`">
                    <span>{{ formatShortcutKey(k) }}</span>
                    <AppIcon v-if="appUiMode === 'modern'" name="x" :size="11" />
                    <span v-else>&times;</span>
                  </button>
                </div>
                <input type="text" placeholder="按下按键录入..." @keydown.prevent="addNextKey" class="app-input w-full px-3 py-1.5 text-[12px]" />
              </div>
              <div>
                <label class="block text-[12px] app-muted mb-2 font-medium">上一页 / 上一章绑定</label>
                <div class="flex flex-wrap gap-1.5 mb-2 min-h-[28px]">
                  <button v-for="k in prevKeys" :key="k" type="button" @click="removePrevKey(k)" class="app-badge px-2 py-0.5 text-[11px] font-mono cursor-pointer hover:text-[var(--app-danger)] transition-colors inline-flex items-center gap-1" :aria-label="`移除 ${formatShortcutKey(k)} 绑定`">
                    <span>{{ formatShortcutKey(k) }}</span>
                    <AppIcon v-if="appUiMode === 'modern'" name="x" :size="11" />
                    <span v-else>&times;</span>
                  </button>
                </div>
                <input type="text" placeholder="按下按键录入..." @keydown.prevent="addPrevKey" class="app-input w-full px-3 py-1.5 text-[12px]" />
              </div>
            </div>
            <p v-if="shortcutMessage" class="mt-3 text-[12px] text-[var(--app-danger)]" role="alert">{{ shortcutMessage }}</p>
          </div>
        </div>
      </div>

    </div>
  </div>
</template>
