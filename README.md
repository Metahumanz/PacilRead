<div align="center">

<a href="docs/screenshots/icon.png">
  <img src="docs/screenshots/icon.png" alt="PacilRead 应用图标" width="148" />
</a>

<h1>PacilRead</h1>

<p>
  <a href="https://github.com/Metahumanz/PacilRead/stargazers"><img src="https://img.shields.io/github/stars/Metahumanz/PacilRead?style=flat-square&logo=github&label=Stars&color=FFD313&labelColor=1F2937" alt="GitHub Stars" /></a>
  <a href="https://github.com/Metahumanz/PacilRead/releases/latest"><img src="https://img.shields.io/github/v/release/Metahumanz/PacilRead?style=flat-square&label=Release&color=2036CD&labelColor=1F2937" alt="Latest Release" /></a>
  <a href="#下载安装"><img src="https://img.shields.io/badge/Desktop-Windows%20%C2%B7%20macOS-0A84FF?style=flat-square&labelColor=1F2937" alt="Windows & macOS" /></a>
  <a href="#本地开发"><img src="https://img.shields.io/badge/Electron-Vue%203-47848F?style=flat-square&logo=electron&logoColor=white&labelColor=1F2937" alt="Electron & Vue 3" /></a>
  <a href="#现在能做什么"><img src="https://img.shields.io/badge/Formats-TXT%20%C2%B7%20EPUB%20%C2%B7%20PDF-2E7D32?style=flat-square&labelColor=1F2937" alt="TXT · EPUB · PDF" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-GPLv3-blue?style=flat-square&labelColor=1F2937" alt="License: GPLv3" /></a>
  <a href="https://github.com/Metahumanz/PacilRead/issues"><img src="https://img.shields.io/github/issues/Metahumanz/PacilRead?style=flat-square&label=Issues&color=D97706&labelColor=1F2937" alt="Issues" /></a>
</p>

<p><strong>安静地读自己的本地书 —— 面向 Windows 与 macOS 的现代本地电子书阅读器。</strong></p>

<p>
  <a href="https://github.com/Metahumanz/PacilRead/releases/latest">下载桌面版</a> ·
  <a href="#界面预览">界面预览</a> ·
  <a href="#和-androidios-版一起用">多端协同</a> ·
  <a href="#下载安装">安装说明</a> ·
  <a href="https://github.com/Metahumanz/PacilReadMobile">Android 版</a> ·
  <a href="https://github.com/Metahumanz/PacilRead-iOS">iOS 版</a>
</p>

</div>

---

PacilRead 是我给自己做的一款本地电子书阅读器，目前提供 Windows 和 macOS 桌面版。

起因很简单：我只是想在电脑上安静看会儿书，但不少阅读器不是界面有点旧，就是功能塞得太满，或者干脆带广告、账号和一堆我用不到的东西。于是就自己做了一个，重点放在本地阅读、翻页手感和跨设备续读上。

它不提供书源，也不会推荐内容。书从哪里来、要读什么，都由你自己决定。

## 界面预览

[![PacilRead](docs/screenshots/hero-desktop.png)](docs/screenshots/hero-desktop.png)

## 书架

从 1.5.0 开始，PacilRead 提供现代版和经典版两套界面。新安装默认使用现代版，老用户升级后保留经典版。想换个样子，打开 **设置 → 外观显示 → 界面风格** 就能切换，两套界面共用同一个书架。

![PacilRead 1.5.0 Windows 现代版书架，左侧为导航，书卡展示封面、阅读进度和标签](docs/screenshots/modern-bookshelf.jpg)

可以把整个文件夹一次导入，沿用目录名作为标签。找书时，搜书名、作者或标签，或者点搜索框旁的漏斗，同时筛选多个标签、系列和阅读状态。把窗口缩窄，左侧导航会移到底部，给书架多留一点空间。

<details>
<summary>看看经典版书架</summary>

![PacilRead 1.5.0 Windows 经典版书架](docs/screenshots/classic-bookshelf.jpg)

</details>

## 阅读

点一下页面中间，悬浮工具栏就会出现。上面可以搜索、加书签、调字号或开始听书，下面可以打开目录、切换章节或拖动进度条。再点一下正文，工具栏就会收起来。

![现代版阅读页，展开上下悬浮工具栏](docs/screenshots/modern-reader.jpg)

<details>
<summary>查看纸控、护眼和夜航三套阅读预设</summary>

字体、字号、行距、页边距和背景图都可以继续细调。

<table>
  <tr>
    <td><img src="docs/screenshots/reader-paper.jpg" alt="纸控主题"></td>
    <td><img src="docs/screenshots/reader-green.jpg" alt="护眼主题"></td>
    <td><img src="docs/screenshots/reader-dark.jpg" alt="夜航主题"></td>
  </tr>
  <tr>
    <td align="center">纸控</td>
    <td align="center">护眼</td>
    <td align="center">夜航</td>
  </tr>
</table>

</details>

## 动态应用配色

在 **设置 → 外观显示** 里打开「动态应用配色」，选一个喜欢的颜色，再从 7 种配色算法里挑一种。侧栏、书卡、筛选标签和按钮都会跟着变。下面是同一个书架的四种搭配，点击图片可以看大图。

| 玫红 · 鲜活 · 浅色 | 琥珀 · 忠实 · 浅色 |
| :---: | :---: |
| ![玫红色书架](docs/screenshots/shelf-rose.jpg) | ![琥珀色书架](docs/screenshots/shelf-amber.jpg) |
| **紫罗兰 · 表现 · 深色** | **青蓝 · 柔和 · OLED 纯黑** |
| ![紫罗兰深色书架](docs/screenshots/shelf-violet.jpg) | ![青蓝色 OLED 纯黑书架](docs/screenshots/shelf-ocean.jpg) |

<details>
<summary>查看这四组配色的种子色、算法和实时预览</summary>

| 玫红 <code>#C73262</code> · 鲜活 | 琥珀 <code>#D67A19</code> · 忠实 |
| :---: | :---: |
| ![玫红种子色与鲜活算法](docs/screenshots/palette-rose.jpg) | ![琥珀种子色与忠实算法](docs/screenshots/palette-amber.jpg) |
| **紫罗兰 <code>#9461EF</code> · 表现** | **青蓝 <code>#18B9CA</code> · 柔和** |
| ![紫罗兰种子色与表现算法](docs/screenshots/palette-violet.jpg) | ![青蓝种子色与柔和算法](docs/screenshots/palette-ocean.jpg) |

首页书架用的是青绿色 `#237672` 和「柔和」算法。想要更暗的背景，可以切到深色模式，再打开「深色 OLED 纯黑」。

| 浅色与动态配色 | 深色与 OLED 纯黑 |
| :---: | :---: |
| ![青绿色浅色外观设置](docs/screenshots/modern-appearance.jpg) | ![开启深色 OLED 纯黑](docs/screenshots/appearance-black.jpg) |

</details>

## 浮层和窗口材质

把窗口缩窄后，点书卡上的「⋯」，可以同时看到弹出菜单和底部导航。下面三张图只改了 **设置 → 外观显示 → 浮层玻璃质感**，留意封面颜色透过菜单和底栏的变化。

| 关闭 | Fluent Acrylic | 液态玻璃 |
| :---: | :---: | :---: |
| ![关闭玻璃效果的实体菜单](docs/screenshots/glass-off.jpg) | ![Fluent Acrylic 毛玻璃菜单](docs/screenshots/glass-acrylic.jpg) | ![液态玻璃菜单和底部导航](docs/screenshots/glass-liquid.jpg) |

Windows 11 可以选择 Mica、Mica Alt 或 Acrylic，也可以关闭窗口材质。macOS 26 及以上支持原生液态玻璃侧栏，旧版 macOS 使用系统毛玻璃效果。

<details>
<summary>查看 Windows 11 窗口材质和主题方案设置</summary>

喜欢的方案可以保存下来，导出为 JSON，或从手机端导入。也可以把阅读页的纸张颜色用到书架上，或把应用配色用到阅读页。

![浮层玻璃、窗口底层材质、主题方案和阅读纸张配色设置](docs/screenshots/appearance-materials.jpg)

</details>

## 现在能做什么

- 导入本地 TXT、EPUB 和 PDF，自动整理书名、作者、封面与章节
- 书架支持网格和列表视图，也能按标签、系列和阅读状态筛选、批量管理
- 单页、双页会跟着窗口方向调整，适合桌面、触屏电脑和 Windows 平板
- 支持平移、覆盖、仿真卷页、上下滚动和无动画等翻页方式
- 鼠标、触控、键盘、滚轮都能翻页，也可以设置自动翻页
- 有目录、全文搜索、书签和替换规则，搜索结果能直接跳回正文位置
- 选中文字后可以复制、搜索、替换、朗读，也可以生成引用分享卡
- 支持 Edge TTS 和小米 MiMo 听书，窗口最小化后也能继续播放
- 记录阅读时间，支持按日、周、月、年翻阅历史周期、查看习惯洞察与跨年 90 天热力图、修正单日异常记录，并可生成双画幅三风格阅读报告与一键复制图片
- 默认使用蓝色书签图标，可在「设置 → 外观显示 → 应用图标」切换经典图标
- 通过 WebDAV 同步阅读进度，并与 Android、iOS 版 PacilRead 共享书签、规则、统计等阅读数据
- 支持 WebDAV 全量和增量备份，书架数据、章节正文、封面与原始书籍文件都能恢复

看书时也可以把窗口置顶，放在屏幕一边慢慢读。

## 图片报告

阅读统计支持按日、周、月、年翻阅历史周期，也可以点选跨年近 90 天热力图或趋势柱状图查看单日明细与修正异常时长。点击「生成报告」打开统一的报告工坊，支持 `9:16` 竖版（`1080×1920`）与 `16:9` 横版（`1920×1080`）双画幅、「刊物特辑 / 图书借阅卡 / 色块海报」三套独立版式、浅深双色主题（默认浅色纸面预览），年度报告还可自定义 3 项摘要指标。除保存 PNG 外，还支持一键复制图片到剪贴板，以及导出同配色带内联 SVG 柱状图的独立 HTML 和 JSON 数据。

![PacilRead Windows 年度阅读报告](docs/screenshots/year-report.jpg)

## 和 Android、iOS 版一起用

[![PacilRead 多端预览](docs/screenshots/multi-platform.png)](docs/screenshots/multi-platform.png)

- Android 版在这里：[Metahumanz/PacilReadMobile](https://github.com/Metahumanz/PacilReadMobile)
- iOS 版在这里：[Metahumanz/PacilRead-iOS](https://github.com/Metahumanz/PacilRead-iOS)

各端都可以单独使用。配置同一个 WebDAV 目录后，可以在电脑上读到一半，再到手机上接着读。阅读数据会跨端共享，窗口布局、主题细节这类平台设置则各自保存，避免电脑端的习惯覆盖移动端。

PacilRead 也兼容 Legado 的本地 TXT、EPUB 阅读进度格式，但不支持书源，以后也没有接入书源的计划。

## 下载安装

桌面版支持 Windows 10 / 11 与 macOS（Intel 和 Apple Silicon）。

1. 打开仓库的 [Releases](https://github.com/Metahumanz/PacilRead/releases)。
2. Windows 安装版下载 `PacilRead-版本号-x64-Setup.exe`，双击安装即可。
3. 不想安装可下载 `PacilRead-版本号-x64-Portable.exe`：它可以直接运行，但应用内更新不可用，更新时请下载新版后替换该文件。
4. macOS 下载与芯片对应的 `PacilRead-版本号-mac-x64.dmg`（Intel）或 `PacilRead-版本号-mac-arm64.dmg`（Apple Silicon）。

程序数据默认保存在系统应用数据目录，不会改动你导入的原始书籍文件。需要迁移设备时，可以使用 WebDAV 备份恢复，也可以在书架里导出原文件。

## 本地开发

桌面端使用 Vue 3、Vite、Electron 和 TypeScript，本地数据以 JSON 实体文件和压缩章节正文保存。

```powershell
git clone https://github.com/Metahumanz/PacilRead.git
cd PacilRead
npm install
npm run dev
```

常用命令：

```powershell
npm run typecheck
npm test
npm run build
npm run electron:build
npm run electron:build:portable
npm run electron:build:mac
```

推送形如 `v1.5.0` 的标签后，GitHub Actions 会自动构建 Windows 安装版、Windows 免安装版，以及 macOS 的 Intel/Apple Silicon DMG 与 ZIP，并创建对应的 GitHub Release。macOS 公共发布的签名与公证所需密钥见 [macOS 发布说明](docs/macos-release.md)。

## 开源与反馈

本项目使用 [GPLv3](LICENSE) 许可证。

遇到问题可以直接提 Issue。功能建议也欢迎，不过我会优先处理自己实际用得到、并且不会让阅读界面越来越复杂的东西。

## 致谢 / 灵感来源

做 PacilRead 时，我参考过下面两个项目的功能和交互：

- [Legado（阅读）](https://github.com/gedoor/legado)
- [ReadAny](https://github.com/codedogQBY/ReadAny)

感谢它们把代码和思路公开出来。

## Star 趋势

<a href="https://www.star-history.com/#Metahumanz/PacilRead&Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=Metahumanz/PacilRead&type=Date&theme=dark" />
    <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/svg?repos=Metahumanz/PacilRead&type=Date" />
    <img alt="Star History Chart" src="https://api.star-history.com/svg?repos=Metahumanz/PacilRead&type=Date" width="100%" />
  </picture>
</a>
