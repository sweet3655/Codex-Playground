# RowGlimpse · 2026-12-21 · 0.2.0 本地包已验证

已按用户要求恢复。Winldd 和 Firefox 已就绪，Firefox 153 通过常规离线套件与 daily 磁盘测试。Chrome、Edge、Firefox 额外验证了 GB18030 编码重试和预览后才发现的错误记录，均通过。上次 Edge 稳定性任务中止前记录了 675 轮，不计为完整测试。本轮从头开始。

分支 codex/project-167，最近有效提交 4e9c7e0，应用代码 12b982b。先读 AGENTS.md、TODO.md，再用 git status -sb 和 git log -5 核对实际状态。禁止自行推送、发布、对外联系或决定许可。

## 已完成

- 上版对 16 MiB、行和格数有硬限制，100 份 × 1700 行 × 6 列、7.03 MiB 就能碰到格数限制。改为按 512 KiB 解码，先选列、后扫描，只索引标识与跟踪字段。每次估算的索引预算 256 MiB，实际 RAM 消耗另计，单个导出最多 256 MiB。
- 新增文件进度、预算仪表、跳页、取消、字段切换与错误恢复。构建时只打包列入样例清单的表。dist 内保留 0.1.0 ZIP，当前应用和包为 RowGlimpse.html 和 RowGlimpse-0.2.0.zip，另有 SHA256SUMS.txt。
- node --test 37/37。Chrome 与 Edge 离线流程通过。磁盘测试已核查 100 份共 500 万行、1.03 GiB 宽表、50 万导出事件。Chrome 180 秒 389 轮，无页面错误。复现流程见 CONTRIBUTING.md、docs/QA.md。

## 剩余事项

完成补充兼容性测试和 Edge 稳定性验证。下载测试组件位于项目 .tmp/test-engines，与应用包分离。旧包和测试副本验证通过。最终更新进度、核对工作树。无已知首版阻断。
