# PowerShell 执行约定

- 使用 Node 22，先执行 `nvm use 22`。在 PowerShell 中调用 npm、npx 和 Gradle 时使用 `npm.cmd`、`npx.cmd`、`gradlew.bat`。
- Gradle 包装器位于 `android\gradlew.bat`；在仓库根目录执行 `.\android\gradlew.bat -p android assembleDebug`，不要直接调用 `.\gradlew.bat`。
- 文件路径优先使用 `-LiteralPath` 或已解析的绝对路径，中文路径不拆成多个 Shell 拼接命令。
- 执行读写或截图命令后检查退出码和实际产物。Edge 的 `--screenshot` 使用项目内绝对路径，Playwright 使用 `--channel msedge` 复用已安装浏览器。
- 本机 `127.0.0.1:10064` 代理失效时，先在当前进程清理 `HTTP_PROXY`、`HTTPS_PROXY`、`http_proxy`、`https_proxy`，再重试下载。不要修改系统代理配置。
- 真实数据、Token、课程与笔记迁移文件不得写入命令输出、文档或 Git 提交。读取凭据时仅将值传给受保护的配置位置。
- 不删除 `node_modules` Junction，也不通过跨 Shell 拼接路径执行递归删除或移动。清理验证文件前先确认绝对路径位于当前项目。
