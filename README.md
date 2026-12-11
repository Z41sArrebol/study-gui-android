# 学习台 Android（study-mobile）

个人考研学习台的 Android 客户端，基于 React + Vite + Capacitor 构建，配套桌面端 [StudyDesk](../quiz-trainer) 使用。

## 功能概览

- **今日计划**：按上午 / 下午 / 晚上分组管理待办，支持日历切换、逾期标记，以及直达最近学习课程小节的续学入口。
- **课程进度**：内置计算机网络、操作系统、数学 30 讲目录，卡片直接展示进度与剩余时长；支持分 P 打卡、练习/待回看标记、续看断点、复习记录，以及考研倒计时与近 14 天节奏估算。
- **刷题与笔记**：支持力扣每日一题打卡、数据结构 C 题单追踪；内置只读 Markdown 笔记阅读器（支持数学公式、Mermaid 导图、三档字号、夜读深色模式、阅读进度与续读位置记忆）。
- **学习回顾**：按近七天 / 本月 / 全部汇总事项、看课、复习与刷题记录，支持近七天趋势统计、来源跳转与分页展开。
- **日常记账**：内置独立账本，支持收支记录、分类统计、筛选查询与 CSV 导出。
- **数据管理与原生导出**：支持 v1 JSON 全量备份与原子恢复（失败自动回滚）；Android 端通过原生导出插件直接将备份与账单写入本机下载目录（Android 10+ 为公共 `Downloads/StudyDesk`，Android 7–9 为应用专属外部目录）。

## 当前状态

- **云端同步**：已完成服务地址配置与无凭据探活，双端自动同步暂未接入，当前通过本机 JSON 备份迁移数据。
- **手机使用报告**：Android 端暂未接入系统使用时长采集权限，仍可查看与分类已导入的历史报告。
- **笔记**：当前为构建期内置的只读内容，手机端暂不支持编辑。
- **安装包**：仅支持 Debug APK，尚未配置 Release 签名与混淆。

## 快速开始

### 环境要求

- Node.js 22
- Android SDK & JDK（仅打包 APK 时需要）

### 前置数据

个人学习数据未提交到仓库，直接构建会报错。开始前需在 `src/` 下补齐以下文件：

- `src/notes.json`：可执行 `npm run content` 从同级目录 `../quiz-trainer` 生成
- `src/courses.json`：从桌面端迁移的课程目录
- `src/seed/import.json`：首次启动导入的本地种子数据

### 常用命令

Windows PowerShell 下如遇脚本执行策略限制，将 `npm` / `npx` 替换为 `npm.cmd` / `npx.cmd`。

```bash
# 安装依赖
npm install

# 本地预览（http://localhost:5178）
npm run dev

# 从 ../quiz-trainer 更新题单与笔记
npm run content

# 运行核心逻辑单元测试
npm test

# 构建前端产物
npm run build
```

### 打包 Android APK

```bash
npm run build
npx cap sync android
./android/gradlew -p android assembleDebug
```

Windows PowerShell：

```powershell
npm.cmd run build
npx.cmd cap sync android
.\android\gradlew.bat -p android assembleDebug
```

产物输出至 `android/app/build/outputs/apk/debug/studydesk-<versionName>-debug.apk`（版本号在 `android/app/build.gradle` 中维护）。

### 真机实时热更新调试

支持通过 USB（推荐，无视校园网隔离）或同一 Wi-Fi 局域网实时热更新：

```powershell
# 1. 打包调试壳（USB 模式用 localhost；Wi-Fi 模式直接省略参数或传局域网 IP）
npm.cmd run live:apk -- localhost

# 2. 启动本地预览与 USB 端口守护（断线 3 秒自动重连）
npm.cmd run dev
npm.cmd run live:watch
```

## 目录结构

```text
src/        前端页面、组件、样式、数据层与原生导出封装
public/     字体分片（fonts.css）、骨架样式、课程与界面图标
scripts/    内容同步脚本（generate-content.mjs）
tests/      核心逻辑单元测试与匿名夹具
android/    Capacitor Android 工程与原生导出插件（ExportFilePlugin）
```

## 注意事项

- `public/fonts.css` 包含字体分片配置，请勿覆盖或重新生成。
- 真实学习数据、备份文件与同步凭据不要提交到 Git 仓库。
