# 桌面端阅读报告与图片导出实现说明

本文说明桌面端 PacilRead（`v1.5.3` 起）的阅读报告工坊、双画幅 PNG 导出、剪贴板复制、同风格 HTML 与 JSON 导出实现，覆盖年度报告、周期报告（日 / 周 / 月 / 年）以及单书报告。

## 当前能力

- **统一报告工坊**：`src/components/stats/ReportStudioModal.vue` 收口所有导出入口，提供自适应等比缩放实时预览、画幅/风格/深浅切换以及年度自定义 3 项摘要指标选择。
- **双画幅输出**：
  - 竖版（默认分享海报）：`portrait` → `1080 × 1920`（`9:16`），常读书目最多 4 本。
  - 横版：`landscape` → `1920 × 1080`（`16:9`），常读书目最多 3 本。
- **三套独立版式 × 浅深双色**（打开工坊默认浅色纸面 `light`，手动切换深色后在本次打开周期内保持）：
  - `magazine`（**刊物特辑**）：瑞士细线网格零圆角开放排版；宣白 `#F7F5F0` / 砖红 `#B83B2A`（深色 `#131312` / `#D97757`），虚线参考平顶柱（仅峰值柱高亮），目录式书目与纯文字 ` / ` 索引。
  - `paper`（**图书借阅卡**）：棉纸点纹双细线框，朱红竖排中文双字方印（`日记` / `周记` / `月志` / `年记`），实线台账表格（上行 2 格 + 下行 3 格），稿纸横线读后记要，细竖茎刻度图（峰值圆点），登记表书单。
  - `wrapped`（**色块海报**）：无圆角双区实色分割（竖版上 `43%` / 下 `57%`，横版左 `44%` / 右 `56%`）；浅色深群青 `#1D3557` + 冷石纸白 `#EEECE6` + 砖橙 `#D95D39`，深色松烟黑 `#101215` + `#1A1E25` + `#DFA243`。
- **4 种导出方式**：
  1. 保存高清 PNG（`window.electronAPI.dialog.saveBinaryFile`）
  2. 一键复制报告图片到剪贴板（`window.electronAPI.clipboard.writeImage`）
  3. 导出同配色、带内联 SVG 峰值高亮柱状图的独立 HTML（`buildReadingPeriodReportHtml` / `buildAnnualReportHtml`）
  4. 导出完整结构化 JSON

## 核心源码结构

| 文件 | 职责 |
| :--- | :--- |
| `src/utils/readingInsights.ts` | 历史周期范围计算（`buildReadingReportRange` / `shiftReadingAnchorDate` / `isAtLatestReadingPeriod`）、习惯洞察（`buildReadingHabitInsights`）、近 90 天热力图（`buildReadingCalendarRecentDays`）、年度自定义指标及同风格 HTML（含内联 SVG 柱图）生成 |
| `src/composables/useReadingStats.ts` | 数据聚合、离屏挂载 `AnnualReportImageCard.vue` 并通过 `html-to-image` 渲染为 PNG Data URL、保存文件与剪贴板复制 |
| `src/components/reports/AnnualReportImageCard.vue` | 纯渲染组件，通过 `data-report-image-root` 输出 `1080×1920` 或 `1920×1080` 三套独立版式 |
| `src/components/stats/ReportStudioModal.vue` | 统一报告工坊弹窗与导出操作栏 |
| `src/vite-env.d.ts` | `dialog.saveBinaryFile` 与 `clipboard.writeImage` IPC 类型声明 |

## 导出流程与文件命名

1. 统计页点击「生成报告」打开 `ReportStudioModal.vue`，默认 `aspect = 'portrait'`、`template = 'magazine'`、`theme = 'light'`。
2. 渲染 PNG 时在屏幕外临时创建 `.report-export-stage` 容器（固定为 `1080×1920` 或 `1920×1080`），挂载 `AnnualReportImageCard.vue` 并等待 `document.fonts?.ready` 与双帧绘制。
3. 使用 `html-to-image` 的 `toPng(node, { width, height, pixelRatio: 1, cacheBust: true })` 输出 Data URL。
4. 完成后在 `finally` 中立即 `unmount()` 并移除临时 DOM。
5. 默认文件名规范：
   - 年度报告：`PacilRead-<year>[-书名]-年度报告-<template>-<theme>-<9x16|16x9>.png`
   - 周期报告：`PacilRead[-书名]-<fileLabel>-<template>-<theme>-<9x16|16x9>.png`

## 排版与文案约定

- 不使用发光光球、渐变大胶囊、英文眉标/英文印章（如 `MONTH`、`WEEK`、`TOP 4`）或机械统计文案。
- 日期统一使用点分格式（如 `2026.12.04 — 2027.01.02`）。
- 趋势图直接标注真实峰值日期与时长（如 `最高 01-02 · 4.2 小时`）。
- 关键词/标签/系列去重后以 ` / ` 纯文字连接为索引行；标签与系列仅从已同步书籍元数据读取。
- 书名、作者与索引行均做单行省略保护，竖版最多 4 本书、横版最多 3 本书，确保末行副标不贴底、不重叠页脚。
- 无数据时阻止导出并给出明确提示。

## 验证清单

```powershell
npm run typecheck
npx vite build
```

- 验证 `magazine` / `paper` / `wrapped` × `light` / `dark` × `9:16`（满 4 本书）/ `16:9`（满 3 本书）均完整渲染无裁切、无重叠。
- 验证保存 PNG、复制图片、导出 HTML（含内联 `<svg>` 且保留原报告标题语义）及导出 JSON 均可正常完成。
- 验证无数据、单书作用域及历史周期翻页场景下的文案与图表状态正确。
