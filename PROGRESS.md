# RowGlimpse 回迹 · 2026-12-21 · v0.2.0 已发布 · MIT

开发分支 `codex/project-167`。本次记录前的有效提交为 `0b4a650`，对应 GitHub `main` 和 `v0.2.0`。恢复时先读 AGENTS.md、TODO.md，检查 `git status -sb`、`git log -5` 和标签指向。后续开发保留已发布版本及附件，不移动标签。

## 发布核对

- [公开仓库](https://github.com/sweet3655/Codex-Playground) 已采用 MIT。[GitHub Release v0.2.0](https://github.com/sweet3655/Codex-Playground/releases/tag/v0.2.0) 于 2026-12-21 14:29:39 UTC 正式发布，ID 491340876，发布后匿名查询确认是 Latest。
- 发布提交为 `0b4a650decbe056f8a1e7e099d3434e9c8f62818`，包含校验清单 LF 换行修复。GitHub 上的 [main 验收](https://github.com/sweet3655/Codex-Playground/actions/runs/50780660809)和[标签验收](https://github.com/sweet3655/Codex-Playground/actions/runs/50822620985)均通过，覆盖 Ubuntu 上的 Node 测试、构建、解压、Chromium 端到端和 daily。需手动触发的额外浏览器步骤未运行。
- 匿名下载 [ZIP](https://github.com/sweet3655/Codex-Playground/releases/download/v0.2.0/RowGlimpse-0.2.0.zip)、[单文件 HTML](https://github.com/sweet3655/Codex-Playground/releases/download/v0.2.0/RowGlimpse.html) 和 [SHA256SUMS.txt](https://github.com/sweet3655/Codex-Playground/releases/download/v0.2.0/SHA256SUMS.txt)，三份文件与本机重新构建的结果逐字节一致。Git Bash 的 `sha256sum -c SHA256SUMS.txt` 与 12 项包内容核对通过。
- 从公开 ZIP 解压的页面在 Windows Chrome 通过离线端到端回归。daily 使用 6 份共 120,000 行磁盘文件，点击比较至结果渲染 401 ms，核对全部 15,000 个 CSV 事件。

## 交付内容

- 2–120 份全量 CSV/TSV，精确单键或复合键，逐字段追踪回退、中途缺席、短暂出现及净变化。可用键盘或点击按期筛选、搜索、翻页、跳页、回查源记录并导出 CSV/JSON。界面中英双语，示例为合成工单。
- 取消旧版 16 MiB 总量及行、格数限制。页面保留文件，通过独立 MessageChannel 按需移交不超过 512 KiB 的数据块。Worker 负责解码、检查全部字段、索引所选列、筛选和导出。切换字段重新读取原件，失败或取消保留旧结果。索引预算每次估算 256 MiB，浏览器实际内存另计。单份报告上限 256 MiB。
- 桌面浏览器双击 dist/RowGlimpse.html 即用。dist/RowGlimpse-0.2.0.zip 包含 12 个文件，另有 dist/SHA256SUMS.txt。保留早期 0.1.0 包。dist 不进 Git，重建用 PowerShell 7 运行 `./scripts/package.ps1`，单独验证用 `./scripts/verify-package.ps1`。
- HTML 80,372 字节，SHA-256 为 `fafe34238d751c6453e82d327a9e954cc8d0583b13fa676ade0d0567c4c42fa6`。
- ZIP 39,920 字节，SHA-256 为 `d1a3a88dfa829c3f222c4adfa331169217ab0f278d34c61ad9a59befbb9bbc91`。

## 最近验证

- Node 24.22.3 下 `node --test` 38/38，10 万行四列建索引与分析约 15.2 ms。清洁源码副本重新构建得到相同 HTML、ZIP 与校验文件。通过解压、哈希、移除和 6 类异常包检查。
- Windows Chrome、Edge、Playwright Firefox 和 WebKit 在解压副本上通过端到端流程。覆盖 320–1440 像素、120 期导航、失去源文件、编码重试、真实导出与回读。WebKit 使用 HTTP(S) 拦截，其余浏览器使用离线模拟。未观察到远程请求。
- Chrome 100 份 500 万行 4.42 秒。Edge 的 1.03 GiB 宽表跟踪状态用 7.99 秒，跟踪长备注触发保护，上一结果可用。另验证了 50 万个 CSV 事件。Chrome 解压版 180 秒 313 轮，Edge 键盘改动前 420 秒 726 轮。结束时各一个 Worker，无捕获的页面异常。计时与适用范围见 docs/QA.md。
- 本机浏览器测试缓存位于 .tmp/test-engines，约 509 MiB，不随应用分发。需要复测时可用 `$env:PLAYWRIGHT_BROWSERS_PATH=(Join-Path (Get-Location) '.tmp/test-engines')`。若新环境缺少测试工具，参阅 CONTRIBUTING.md。

## 限制与下一步

1. Windows Playwright WebKit 在选列或比较阶段有时停顿数秒。对照运行 `node scripts/volume.mjs webkit daily` 与同一命令加 `--keyboard`，记录两段计时。下一步待有另一台机器时复核 Safari 与非 Windows 环境，并做实体移动设备、屏幕阅读器和整夜稳定性检查。本机无法据此验证其他环境。
2. 不支持 xlsx、部分增量、模糊匹配和自动识别列改名。若启动 0.3，先用列改名、同名异义和列顺序变化的合成快照，验证显式映射能否避免错误匹配。真实使用频率仍缺少外部验证。
3. 研究和决策在 docs/research/ 与 docs/DECISION.md，交付报告为 docs/REPORT.md。本次公开、MIT 许可和 v0.2.0 发布已获授权并执行完毕。今后联系外部用户、推送或发布新版本均需另行授权。
