<script setup lang="ts">
import AppIcon from '../common/AppIcon.vue'

defineProps<{
  open: boolean
  isModern: boolean
  previousKeyLabels: string[]
  nextKeyLabels: string[]
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'disable'): void
}>()
</script>

<template>
  <Transition name="fade">
    <div
      v-if="open"
      class="key-hints-overlay absolute inset-0 z-[100] flex items-center justify-center p-3 sm:p-6"
      :class="isModern ? 'app-modal-backdrop' : 'bg-black/45 backdrop-blur-sm'"
      @click.self="emit('close')"
      @pointerdown.stop
      @pointermove.stop
      @pointerup.stop
      @pointercancel.stop
      @wheel.stop
      @contextmenu.prevent.stop
    >
      <!-- Modern Guide Modal -->
      <div
        v-if="isModern"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modern-key-hints-title"
        class="modern-dialog-card w-full max-w-[460px] max-h-[calc(100dvh-24px)] flex flex-col overflow-hidden text-[var(--app-text)]"
        @click.stop
      >
        <!-- Fixed Header -->
        <div class="flex items-start justify-between gap-4 px-5 pt-5 pb-3.5 border-b border-[color-mix(in_srgb,var(--app-border)_72%,transparent)] shrink-0">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-9 h-9 rounded-xl bg-[var(--app-accent-soft)] text-[var(--app-accent)] flex items-center justify-center shrink-0">
              <AppIcon name="book-open" :size="18" />
            </div>
            <div class="min-w-0">
              <h3 id="modern-key-hints-title" class="text-[16px] font-semibold app-title leading-tight">阅读操作指南</h3>
              <p class="text-[12px] app-muted mt-0.5 truncate">快速上手点击热区、划词与快捷键</p>
            </div>
          </div>
          <button type="button" class="modern-dialog-close" aria-label="关闭阅读操作指南" @click="emit('close')">
            <AppIcon name="x" :size="15" />
          </button>
        </div>

        <!-- Scrollable Body -->
        <div class="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-4 custom-scrollbar">
          <!-- 3x3 Tap Zone Diagram -->
          <section>
            <div class="text-[11px] font-semibold uppercase tracking-wider app-muted mb-2">页面点击热区</div>
            <div class="guide-zone-grid rounded-2xl overflow-hidden border border-[var(--app-border)] bg-[var(--app-surface-secondary)]">
              <div class="guide-zone guide-zone-prev guide-zone-left">
                <span>上一页</span>
              </div>
              <div class="guide-zone guide-zone-prev">
                <span>上一页</span>
              </div>
              <div class="guide-zone guide-zone-next guide-zone-right">
                <span>下一页</span>
              </div>
              <div class="guide-zone guide-zone-center">
                <span class="guide-zone-pill">点此唤出菜单</span>
              </div>
              <div class="guide-zone guide-zone-next">
                <span>下一页</span>
              </div>
            </div>
            <p class="text-[11.5px] app-muted mt-1.5 leading-relaxed">
              支持鼠标滚轮上下翻页，也可按住左右拖拽翻页。
            </p>
          </section>

          <!-- Shortcuts -->
          <section class="space-y-2">
            <div class="text-[11px] font-semibold uppercase tracking-wider app-muted">翻页与快捷键</div>
            <div class="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-[var(--app-surface-secondary)] border border-[var(--app-border)]">
              <span class="text-[12.5px] app-subtitle shrink-0">上一页</span>
              <div class="flex flex-wrap justify-end gap-1.5">
                <kbd v-for="key in previousKeyLabels" :key="key" class="px-2 py-0.5 rounded-md bg-[var(--app-surface-raised)] border border-[var(--app-border)] text-[11.5px] font-mono app-title shadow-sm">{{ key }}</kbd>
              </div>
            </div>
            <div class="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-[var(--app-surface-secondary)] border border-[var(--app-border)]">
              <span class="text-[12.5px] app-subtitle shrink-0">下一页</span>
              <div class="flex flex-wrap justify-end gap-1.5">
                <kbd v-for="key in nextKeyLabels" :key="key" class="px-2 py-0.5 rounded-md bg-[var(--app-surface-raised)] border border-[var(--app-border)] text-[11.5px] font-mono app-title shadow-sm">{{ key }}</kbd>
              </div>
            </div>
            <div class="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-[var(--app-surface-secondary)] border border-[var(--app-border)]">
              <span class="text-[12.5px] app-subtitle shrink-0">关闭弹窗 / 退出</span>
              <kbd class="px-2 py-0.5 rounded-md bg-[var(--app-surface-raised)] border border-[var(--app-border)] text-[11.5px] font-mono app-title shadow-sm">ESC</kbd>
            </div>
          </section>

          <!-- Selection & Tools -->
          <section class="space-y-2">
            <div class="text-[11px] font-semibold uppercase tracking-wider app-muted">划词与常用工具</div>
            <div class="flex items-start gap-2.5 px-3 py-2.5 rounded-xl bg-[var(--app-surface-secondary)] border border-[var(--app-border)]">
              <AppIcon name="copy" :size="15" class="text-[var(--app-accent)] mt-0.5 shrink-0" />
              <div class="min-w-0">
                <div class="text-[12.5px] font-medium app-title">右键正文智能划词</div>
                <div class="text-[11.5px] app-muted mt-0.5 leading-relaxed">
                  自动按语义选词，支持拖动手柄微调、一键「选整句 / 选整段」，并可复制、生成引用图、搜索、替换与朗读。
                </div>
              </div>
            </div>
            <div class="flex items-start gap-2.5 px-3 py-2.5 rounded-xl bg-[var(--app-surface-secondary)] border border-[var(--app-border)]">
              <AppIcon name="sliders" :size="15" class="text-[var(--app-accent)] mt-0.5 shrink-0" />
              <div class="min-w-0">
                <div class="text-[12.5px] font-medium app-title">随时回看本指南</div>
                <div class="text-[11.5px] app-muted mt-0.5 leading-relaxed">
                  点击屏幕中间唤出菜单，可打开目录、书签、排版、听书，并在「设置」底部随时重开本指南。
                </div>
              </div>
            </div>
          </section>
        </div>

        <!-- Fixed Footer -->
        <div class="flex gap-2.5 px-5 py-3.5 border-t border-[color-mix(in_srgb,var(--app-border)_72%,transparent)] shrink-0">
          <button type="button" class="app-button modern-ctrl-md flex-1 justify-center text-[13px]" @click="emit('disable')">
            不再提示
          </button>
          <button type="button" class="app-button app-button-primary modern-ctrl-md flex-1 justify-center text-[13px]" @click="emit('close')">
            开始阅读
          </button>
        </div>
      </div>

      <!-- Classic Guide Modal -->
      <div
        v-else
        role="dialog"
        aria-modal="true"
        aria-labelledby="classic-key-hints-title"
        class="glass-dark w-full max-w-md max-h-[calc(100dvh-24px)] flex flex-col overflow-hidden rounded-3xl shadow-2xl border border-white/10 text-white"
        @click.stop
      >
        <div class="flex items-center justify-between gap-3 px-6 pt-6 pb-4 border-b border-white/10 shrink-0">
          <h3 id="classic-key-hints-title" class="text-xl font-bold flex items-center gap-2.5">📖 阅读操作指南</h3>
          <button type="button" class="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white/70 hover:text-white flex items-center justify-center" aria-label="关闭" @click="emit('close')">✕</button>
        </div>

        <div class="flex-1 min-h-0 overflow-y-auto px-6 py-4 space-y-4">
          <div class="guide-zone-grid is-classic rounded-2xl overflow-hidden border border-white/10 bg-white/[0.04]">
            <div class="guide-zone guide-zone-prev guide-zone-left"><span>上一页</span></div>
            <div class="guide-zone guide-zone-prev"><span>上一页</span></div>
            <div class="guide-zone guide-zone-next guide-zone-right"><span>下一页</span></div>
            <div class="guide-zone guide-zone-center"><span class="guide-zone-pill is-classic">点此唤出菜单</span></div>
            <div class="guide-zone guide-zone-next"><span>下一页</span></div>
          </div>

          <div class="space-y-2.5">
            <div class="flex items-center justify-between gap-4 p-3 glass rounded-xl">
              <span class="text-slate-300 shrink-0 text-sm">上一页</span>
              <div class="flex flex-wrap justify-end gap-1"><kbd v-for="key in previousKeyLabels" :key="key" class="px-2 py-0.5 bg-white/10 rounded-lg border border-white/10 text-xs font-mono">{{ key }}</kbd></div>
            </div>
            <div class="flex items-center justify-between gap-4 p-3 glass rounded-xl">
              <span class="text-slate-300 shrink-0 text-sm">下一页</span>
              <div class="flex flex-wrap justify-end gap-1"><kbd v-for="key in nextKeyLabels" :key="key" class="px-2 py-0.5 bg-white/10 rounded-lg border border-white/10 text-xs font-mono">{{ key }}</kbd></div>
            </div>
            <div class="flex items-center justify-between p-3 glass rounded-xl">
              <span class="text-slate-300 text-sm">关闭弹窗 / 退出</span>
              <kbd class="px-2 py-0.5 bg-white/10 rounded-lg border border-white/10 text-xs font-mono">ESC</kbd>
            </div>
            <div class="p-3 glass rounded-xl text-xs text-slate-300 leading-relaxed">
              右键正文可智能划词、选整句/选整段、复制、生成引用图、搜索、替换与朗读；设置面板底部可随时重开本指南。
            </div>
          </div>
        </div>

        <div class="flex gap-3 px-6 py-4 border-t border-white/10 shrink-0">
          <button type="button" class="flex-1 py-2.5 px-4 glass-card rounded-xl text-sm border border-white/10" @click="emit('disable')">不再提示</button>
          <button type="button" class="flex-1 py-2.5 px-4 bg-blue-600 rounded-xl text-sm font-bold shadow-lg shadow-blue-500/20" @click="emit('close')">开始阅读</button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.guide-zone-grid {
  display: grid;
  grid-template-columns: 1fr 1.25fr 1fr;
  grid-template-rows: repeat(3, 40px);
  gap: 1px;
  background: color-mix(in srgb, var(--app-border) 85%, transparent);
}

.guide-zone-grid.is-classic {
  background: rgba(255, 255, 255, 0.12);
}

.guide-zone {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--app-text-secondary);
  background: var(--app-surface-secondary);
  text-align: center;
  padding: 0 4px;
}

.guide-zone-grid.is-classic .guide-zone {
  color: rgba(226, 232, 240, 0.8);
  background: rgba(15, 23, 42, 0.6);
}

.guide-zone-left {
  grid-column: 1;
  grid-row: 1 / 4;
}

.guide-zone-right {
  grid-column: 3;
  grid-row: 1 / 4;
}

.guide-zone-prev {
  background: color-mix(in srgb, var(--app-text) 3.5%, var(--app-surface-secondary));
}

.guide-zone-next {
  background: color-mix(in srgb, var(--app-text) 6.5%, var(--app-surface-secondary));
}

.guide-zone-center {
  background: color-mix(in srgb, var(--app-accent) 12%, var(--app-surface-raised));
}

.guide-zone-grid.is-classic .guide-zone-center {
  background: rgba(59, 130, 246, 0.22);
}

.guide-zone-pill {
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--app-accent);
  color: var(--app-text-on-primary);
  font-size: 11px;
  font-weight: 650;
  white-space: nowrap;
  box-shadow: 0 2px 8px color-mix(in srgb, var(--app-accent) 30%, transparent);
}

.guide-zone-pill.is-classic {
  background: #3b82f6;
  color: #ffffff;
  box-shadow: 0 2px 8px rgba(59, 130, 246, 0.35);
}
</style>
