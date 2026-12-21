# RowGlimpse · 2026-12-21 · 0.2 大批量验收

分支 codex/project-167，上个有效提交 e7ea8c1，原 0.1.0 交付提交 6812e0c。先读 AGENTS.md、TODO.md 和本机状态。0.1.0 的压缩包保留，dist/RowGlimpse.html 为新的在测构建。0.1 的交接和校验文件不再代表正在测试的 HTML。

首版 16 MiB、行数与格数保护导致 100 份 × 1700 行 × 6 列（7.03 MiB）、2 份 × 16 万行 × 3 列（5.59 MiB）都被拒绝。已改为首段预览、512 KiB 分块解码、精确列投影、按估算索引预算保护、重新选择字段时暂存新 Worker 和分块导出。外部授权限制不变。

node --test 36/36。scripts/volume.mjs 的 daily、many、wide 三种形状已在 Chrome 通过，dense 在 Edge 通过。100 份共 500 万行比较约 4 秒，1.03 GiB 长备注数据跟踪状态字段约 7.5 秒。取消读取、切字段超过预算后保留旧数据、取消 JSON 和校验 50 万条 CSV 都通过。下一步补充大表 UX 复查、稳定性复测与最终文档打包。
