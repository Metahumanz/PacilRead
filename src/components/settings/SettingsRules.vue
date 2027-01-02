<script setup lang="ts">
import { ref } from 'vue'
import { useSettings } from '../../composables/useSettings'
import AppIcon from '../common/AppIcon.vue'
import type { ReplacementRuleView } from '../../types/entities'

const {
  rules,
  getBookTitle,
  deleteRule,
  toggleRuleActive
} = defineProps<{
  rules: ReplacementRuleView[]
  getBookTitle: (id: number | null) => string
  deleteRule: (id: number) => void
  toggleRuleActive: (rule: ReplacementRuleView) => void
}>()

const { appUiMode } = useSettings()
const ruleFilter = ref<'all' | 'global' | 'book'>('all')

const filterOptions: Array<{ value: 'all' | 'global' | 'book'; label: string }> = [
  { value: 'all', label: '全部' },
  { value: 'global', label: '全局级' },
  { value: 'book', label: '单书级' },
]

const filteredRules = () => {
  if (ruleFilter.value === 'all') return rules
  if (ruleFilter.value === 'global') return rules.filter(r => r.scope === 'global')
  return rules.filter(r => r.scope === 'book')
}
</script>

<template>
  <div class="mb-8">
    <h3 class="app-section-label text-[14px] mb-3 px-1">内容处理 (正则过滤)</h3>
    <div class="app-card app-card-hover overflow-hidden">
      <div class="app-divider p-4 border-b">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <p class="text-[13px] app-muted flex-1 min-w-[200px]">在阅读界面中添加用于文字净化的替换规则，在此处可以浏览并控制全部规则启用状态。</p>
          <div class="inline-flex items-center p-0.5 rounded-full border border-[var(--app-border)] bg-[color-mix(in_srgb,var(--app-surface-secondary)_75%,transparent)] shrink-0" role="group" aria-label="规则范围筛选">
            <button
              v-for="opt in filterOptions"
              :key="opt.value"
              type="button"
              @click="ruleFilter = opt.value"
              class="rounded-full px-3 py-1 text-[11.5px] font-medium transition-all duration-150 active:scale-[0.96] whitespace-nowrap"
              :class="ruleFilter === opt.value
                ? 'bg-[var(--app-accent)] text-[var(--app-text-on-primary)] shadow-sm'
                : 'app-muted hover:text-[var(--app-text)]'"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>
      </div>
      
      <Transition name="modern-section-swap" mode="out-in">
        <div v-if="filteredRules().length === 0" key="rules-empty" class="py-12 flex flex-col items-center justify-center px-4">
          <AppIcon v-if="appUiMode === 'modern'" name="file-text" :size="28" class="opacity-35 mb-2.5" />
          <span v-else class="text-3xl opacity-30 mb-2">📝</span>
          <p class="text-[12px] app-muted">空无一物，规则大本营闲置中</p>
        </div>

        <div v-else key="rules-list">
          <TransitionGroup tag="div" name="settings-list" class="app-divide-y relative">
            <div
              v-for="rule in filteredRules()"
              :key="rule.id"
              class="app-row p-3 mx-2 my-2 rounded-[var(--app-radius-input)] border border-transparent flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 group transition-colors"
              :class="rule.active ? '' : 'opacity-55'"
            >
              <div class="flex-1 min-w-0 sm:pr-4">
                <div class="flex items-center gap-2 mb-1.5 flex-wrap">
                  <span class="text-amber-300 font-mono text-[12px] bg-amber-900/20 px-1.5 py-0.5 rounded break-all">{{ rule.pattern }}</span>
                  <span class="app-muted text-xs">→</span>
                  <span class="text-emerald-300 font-mono text-[12px] bg-emerald-900/20 px-1.5 py-0.5 rounded break-all">{{ rule.replacement || '(删除)' }}</span>
                </div>
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="app-badge text-[10px] font-bold px-1.5 py-[1px]">{{ rule.scope === 'global' ? '全局模式' : '专属模式' }}</span>
                  <span v-if="rule.scope === 'book' && rule.bookId" class="text-[10px] app-muted max-w-[140px] truncate">#{{ getBookTitle(rule.bookId) }}</span>
                  <span v-if="rule.regex" class="app-badge text-[10px] uppercase font-bold px-1.5 py-[1px]">Regex</span>
                </div>
              </div>
              
              <div class="flex items-center gap-1.5 shrink-0 sm:opacity-75 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                <button type="button" @click="toggleRuleActive(rule)" class="app-button px-2.5 py-1 text-[11.5px] whitespace-nowrap">{{ rule.active ? '冻结' : '唤醒' }}</button>
                <button type="button" @click="deleteRule(rule.id)" class="app-button app-button-danger px-2.5 py-1 text-[11.5px] whitespace-nowrap">废弃</button>
              </div>
            </div>
          </TransitionGroup>
        </div>
      </Transition>
    </div>
  </div>
</template>

<style scoped>
.settings-list-enter-active {
  transition: opacity 220ms cubic-bezier(0.22, 1, 0.36, 1), transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
}

.settings-list-leave-active {
  transition: opacity 150ms cubic-bezier(0.4, 0, 1, 1), transform 150ms cubic-bezier(0.4, 0, 1, 1);
}

.settings-list-move {
  transition: transform 260ms cubic-bezier(0.22, 1, 0.36, 1);
}

.settings-list-enter-from,
.settings-list-leave-to {
  opacity: 0;
  transform: translateY(6px);
}

@media (prefers-reduced-motion: reduce) {
  .settings-list-enter-active,
  .settings-list-leave-active,
  .settings-list-move {
    transition-duration: 60ms;
  }

  .settings-list-enter-from,
  .settings-list-leave-to {
    transform: none;
  }
}
</style>
