# 学习台 Android（study-mobile）

个人考研学习台的移动端。React + Vite 写界面，Capacitor 把它打包成 Android APK。
电脑端是同级目录的 `../quiz-trainer`（StudyDesk），手机端复用它的课程目录、笔记和题库数据。

这份文档面向接手开发的 AI 或人，目标是读完就能改代码、打包、知道哪些能力还没做。

## 先看这三条

1. 仓库里**没有**真实数据文件，`npm run build` 会直接失败。必须先补齐 `src/courses.json`、`src/notes.json`、`src/seed/import.json`（见「数据文件」）。
2. `public/fonts.css` 约 356 KB，历史上一次批量重写导致整站白屏。**不要重写或重新生成它**。
3. 云端同步只做了配置和健康检查，**双端数据尚未真正互通**（见「与电脑端的关系」）。

## 运行与构建

环境：Node 22（`nvm use 22`）。PowerShell 下用 `npm.cmd` / `npx.cmd`。

```powershell
npm.cmd install          # 仅当 node_modules 缺失时
npm.cmd run dev          # 预览 http://localhost:5178/ ，端口固定且 strictPort
npm.cmd run build        # tsc --noEmit && vite build ，产物在 dist/
npm.cmd run content      # 从 ../quiz-trainer 重新生成题库和笔记
```

没有 `vite.config.ts`，用的是 Vite 默认配置。`tsconfig.json` 开启 `strict`、`noEmit`，只检查 `src`。

## 打包 APK

```powershell
npm.cmd run build
npx.cmd cap sync android
.\android\gradlew.bat -p android assembleDebug
```

产物在 `android/app/build/outputs/apk/debug/`，文件名由 `android/app/build.gradle` 决定为 `studydesk-<versionName>-<variant>.apk`。
版本号只在这里改（当前 `versionCode 3`、`versionName "1.2.0"`），`package.json` 的 `version` 与 APK 无关。
`android/app/src/main/assets/public` 被 gitignore，所以每次改前端都要重新 `cap sync`。

Android 壳本身很薄：`MainActivity` 只继承 `BridgeActivity`，清单里只有 `INTERNET` 权限，`windowSoftInputMode` 为 `adjustNothing`。

## 路由

哈希路由，判定逻辑在 `src/main.tsx` 的 `getPage()`，跳转统一走 `src/Workspace.tsx` 的 `go()`。

| 哈希 | 页面 | 组件 | 加载 |
| :-- | :-- | :-- | :-- |
| 空 | 今日 | `Today.tsx` | 静态 |
| `courses` | 课程列表 | `Courses.tsx` | 静态 |
| `course/<id>` | 课程详情（`network` / `os` / `math`） | `CourseDetail.tsx` | 静态 |
| `review` | 学习回顾 | `Review.tsx` | 懒加载 |
| `finance` | 记账总览 | `Finance.tsx` | 懒加载 |
| `finance/stats` `records` `export` `edit` | 记账子视图 | `Finance.tsx` 内部 `currentView()` | 懒加载 |
| `daily` | 每日一题 | `Daily.tsx` | 懒加载 |
| `problems` | 数据结构 C 题单 | `Problems.tsx` | 懒加载 |
| `notes` | 笔记列表 | `Notes.tsx` | 懒加载 |
| `note/<id>` | 笔记阅读 | `Notes.tsx` 的 `NoteReader` | 懒加载 |
| `usage` | 手机使用报告 | `Usage.tsx` | 懒加载 |
| `settings` | 同步与数据 | `Settings.tsx` | 懒加载 |
| `tools` | 学习工具与每日备注 | `Tools.tsx` | 懒加载 |

- 页面切换走 `src/viewTransition.ts`：优先 `document.startViewTransition`，旧内核退化为透明度渐入。
- 记账子视图之间的切换由 `Finance` 自己播放过渡，主路由只同步地址，避免一次跳转触发两次动画。
- 系统返回键在 `main.tsx` 里处理：先关最上层 `dialog`，再回今日页，在今日页两秒内再按一次退出应用。

## 目录地图

```
index.html            入口，含 16 份骨架模板和启动骨架的内联脚本
public/skeleton.css   骨架样式，不依赖业务样式表
public/fonts.css      字体分片与 --font-* 变量（不要重写）
public/icons/neat/    Neat Icons 的 SVG 雪碧图
scripts/              generate-content.mjs
src/                  全部业务代码
android/              Capacitor 生成的 Android 工程
docs/                 powershell-rules.md
```

`src/` 里的分层：

- 框架：`main.tsx`（路由、懒加载、骨架、返回键）、`Workspace.tsx`（`Page` 类型、`go`、`PageHeader`、`MainNav`、`ToolLinks`）、`viewTransition.ts`
- 页面：上表列出的 11 个组件文件
- 数据：`data.ts`（类型、存储键、读写封装、`getHistoryEvents()`）、`ledger.ts`（账本模型、分类、CSV）、`seed.ts`（一次性导入）、`api.ts`（同步配置与 `apiFetch`）
- 交互组件：`GlassNav.tsx`、`GlassControls.tsx`（`GlassSelect`、`GlassTimePicker`）、`GlassToast.tsx`、`LongPress.tsx`（`useLongPress`、`GlassMenu`）、`LiquidCheckbox.tsx`、`DatePickers.tsx`（`FloatingDatePicker`、`DateRangePicker`、`MonthPicker`）、`NeatIcon.tsx`、`Calendar.tsx`、`Markdown.tsx`、`MermaidBlock.tsx`
- 样式：`style.css`（变量与外壳）、`workspace.css`、`glass.css`、`glass-controls.css`、`long-press.css`、`date-pickers.css`、`courses.css`、`course-detail.css`、`calendar.css`、`finance.css`

## 数据文件

| 文件 | 是否入库 | 来源 |
| :-- | :-- | :-- |
| `src/ds-problems.json` | 已入库 | `npm run content` 从 `../quiz-trainer/packages/shared/src/ds-problems.gen.ts` 生成 |
| `src/notes.json` | gitignore | `npm run content` 从 `../quiz-trainer/data/notes` 生成 |
| `src/courses.json` | gitignore | 电脑端课程目录迁移而来，**仓库内没有生成脚本** |
| `src/seed/import.json` | gitignore | 电脑端 localStorage 导出，**仓库内没有生成脚本** |

三个 gitignore 文件都是构建期直接 `import` 的，缺任何一个 `tsc` 都会报错。接手时要么从本地工作区拿到，要么从电脑端重新迁移，**不要提交到 GitHub**。

`src/courses.json` 的形状是 `Record<CourseId, Lecture[]>`，`Lecture` 含 `label`、`title`、`lessons`，`Lesson` 含 `id`、`title`、`seconds`、`parts`，`Part` 含 `title`、`seconds`。

## 本地存储

全部数据在 `localStorage`，键名带 `study-mobile:` 前缀。

| 键 | 内容 | 定义处 |
| :-- | :-- | :-- |
| `study-mobile:today-preview:v1` | 今日事项 | `data.ts` `todayKey` |
| `study-mobile:day-notes:v1` | 每日备注 | `data.ts` `notesKey` |
| `study-mobile:daily-questions:v1` | 每日一题打卡 | `data.ts` `dailyKey` |
| `study-mobile:ds-progress:v1` | C 题单完成记录 | `data.ts` `problemsKey` |
| `study-mobile:usage-reports:v1` | 手机使用报告 | `data.ts` `usageKey` |
| `study-mobile:course-progress:v1` | 课程看课、练习、回看、复习、续看位置 | `CourseDetail.tsx` `progressKey` |
| `study-mobile:ledger:v1` | 账本（`demo` / `personal` 两套） | `ledger.ts` `ledgerKey` |
| `study-mobile:sync:v1` | 云端地址与访问凭据 | `api.ts` |
| `study-mobile:sync-settings:v1` | 同步偏好 | `Settings.tsx` |
| `study-mobile:seed-imported:v1` | 种子导入标记 | `seed.ts` |

`seed.ts` 的 `importSeedOnce()` 在首次启动时把 `src/seed/import.json` 里的条目写入本地，**只写当前为空的键**，写完打标记，之后不再执行。
`data.ts` 的 `getHistoryEvents()` 把事项、课程、复习、每日一题、题单、备注汇总成统一事件流，供回顾页使用。

`Settings.tsx` 的「导出全部数据」生成 `{ version: 1, exportedAt, tasks, dayNotes, courseProgress, dailyQuestions, dsProgress, ledger, usageReports, syncSettings }` 的 JSON。
「从备份恢复」只认 `version === 1` 且 `tasks` 是数组的文件，导入前用 `GlassMenu` 二次确认，确认后覆盖本机对应键并刷新页面。

## UI 约定

这些是用户明确要求过的，改动时不要退回默认实现。

- **不用系统默认弹窗和选择器**。选择器用 `GlassSelect`，时间用 `GlassTimePicker` 滚轮，日期用 `DatePickers.tsx` 里的三个组件。
- **提示不占文档流**。一律用 `GlassToast` 浮在页面上，不要插一个盒子把表单顶下去。
- **长按菜单**用 `useLongPress` + `GlassMenu`，阈值 500 ms、移动超过 10 px 取消。目前接在今日事项行、课程小节行、课程分 P 行、账单行上。
- **骨架屏按页面分别建模**。模板在 `index.html` 的 `<template data-route="...">`，启动阶段的内联脚本和 `main.tsx` 的 `PageSkeleton` 共用同一份，改页面结构要同步改对应模板。
- **字体**走 `public/fonts.css` 里的 `--font-ui`、`--font-heading`、`--font-display`、`--font-meta-serif`，`style.css` 顶部 `@import` 进来。
- 输入框聚焦不出现浏览器默认的蓝色边框。`style.css` 统一关掉了 `focus-visible` 的 `outline`，按钮改用 `box-shadow`，记账页在 `finance.css` 里换成青绿色描边。

## 与电脑端的关系

电脑端 `../quiz-trainer` 的 `apps/server` 已经提供手机端需要的接口：

- `GET /api/health`，返回 `{ ok, name, time, mode }`，`mode` 区分 `cloud` 与 `local`
- `GET /api/study/mobile/today`、`/api/study/mobile/courses`、`/api/study/mobile/daily`
- 除健康检查外，所有接口都要带 `x-parry-token` 请求头，一个凭据对应一份独立数据空间

手机端目前只实现了配置和探活：`Settings.tsx` 的「检查服务状态」直接 `fetch` 了 `/api/health`，`src/api.ts` 的 `apiFetch` **没有任何调用方**，三个 `mobile/*` 接口一个都没接。
所以当前状态是：手机端数据只在本机，电脑端数据只在电脑端，两边不互通。

## 已知缺口

- **云端同步未接入**。`Settings.tsx` 自己写着「双端自动同步尚未接入」，「立即同步」按钮是禁用状态。
- **手机使用报告在真机上拿不到数据**。`Usage.tsx` 依赖 `window.StudyAndroid` 桥接（`getUsageReports`、`requestUsageAccess`），而 Android 工程里没有实现这个桥，清单里也没有使用情况访问权限。
- **只有 debug APK**，没有签名配置和 release 构建。
- **笔记只读**。内容来自 `notes.json`，手机上不能新增或编辑。
- **课程目录和种子数据没有生成脚本**，只能靠迁移产物。
- **每日一题依赖外网**。`Daily.tsx` 直接请求 `leetcode.cn` 的 GraphQL 接口拿当日题目，失败时只能手动补录。

## 踩坑记录

- `node_modules` 目前是普通目录，历史上曾是指向 `quiz-trainer/node_modules` 的 Junction，`docs/powershell-rules.md` 仍按 Junction 提醒。**不要删除**。
- PowerShell 下调用 npm、npx、Gradle 用 `npm.cmd`、`npx.cmd`、`.\android\gradlew.bat -p android`，细节见 `docs/powershell-rules.md`。
- 真实数据、访问凭据、迁移备份不进命令输出、文档和 Git 提交。
- `.preview/` 和 `.checks/` 是截图与自检脚本的临时目录，已 gitignore，不是交付物。
