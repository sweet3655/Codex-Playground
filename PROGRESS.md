# RowGlimpse · 2026-12-21 · 0.2.0 复验中

已恢复。项目内 .tmp/test-engines 已含 Winldd、Firefox 和 WebKit，无需重下。应用本身无需安装组件。

分支 codex/project-167，最近有效提交 61b9002。先读 AGENTS.md、TODO.md，再用 git status -sb 和 git log -5 核对实际状态。禁止自行推送、发布、对外联系或决定许可。

## 已完成

- 上版对 16 MiB、行和格数有硬限制，100 份 × 1700 行 × 6 列、7.03 MiB 就能碰到格数限制。改为按 512 KiB 解码，先选列、后扫描，只索引标识与跟踪字段。每次估算的索引预算 256 MiB，实际 RAM 消耗另计，单个导出最多 256 MiB。
- 新增文件进度、预算仪表、跳页、取消、字段切换与错误恢复。构建时只打包列入样例清单的表。dist 内保留 0.1.0 ZIP，当前应用和包为 RowGlimpse.html 和 RowGlimpse-0.2.0.zip，另有 SHA256SUMS.txt。
- node --test 37/37。Chrome 与 Edge 离线流程通过。磁盘测试已核查 100 份共 500 万行、1.03 GiB 宽表、50 万导出事件。Chrome 180 秒 389 轮，无页面错误。复现流程见 CONTRIBUTING.md、docs/QA.md。

## 增量验收

- 改动前的完整 Edge 420 秒测试完成 832 轮，420.576 秒，中位 469.4 ms，P95 608.6 ms，结束时 1 Worker，页面异常 0。此前中断的 675 轮不计入。
- 新版以 MessageChannel 按需传输文件块，修复 WebKit 本地读取失败及 ResizeObserver 循环。37/37 单测通过。Chrome、Edge、Playwright Firefox 153 与 WebKit 26.5 四套端到端套件通过，含 GB18030 重试和预览后损坏。WebKit 用 HTTP(S) 拦截验证，真实 Safari 和手机未验。界面截图已刷新。
- 改传输后 Chrome many 比较 4409 ms，导出逐条核对 37500 事件。修复重绘后 WebKit daily 120000 行，比较 4069 ms，换列 1333 ms，导出核对 15000 事件。单机数字仅作参考。
- 恢复后 Chrome wide 7489 ms、Edge dense 1343 ms 通过。区分了文件失效与解码失败，在 Chrome 和 Firefox 实际移除合成源文件验证，旧结果保留。38 项单测、四套浏览器回归通过。
- 打包会自动验证两个校验值和包内 11 个文件。6 种损坏副本均被拒绝。工作流解析通过，解压后在本机 Chrome 复演端到端测试及 daily 成功，未运行远程 CI。dist 和 .tmp/extracted 为阶段副本。

## 下一步

设置 PLAYWRIGHT_BROWSERS_PATH 为仓库下 .tmp/test-engines 的绝对路径。复测新传输的大文件、取消、导出和短期稳定性。更新 docs/QA.md、docs/REPORT.md、双语指南、第三方清单及开发说明。重新打包并在新目录解压核对 11 个文件和四套浏览器，记录最终哈希、提交及已知限制。无须远程操作。
