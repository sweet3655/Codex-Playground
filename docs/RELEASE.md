# RowGlimpse 0.1.0 · Local release candidate / 本地候选版

**A ticket reopened and closed again. The first and last exports agree.** Open RowGlimpse.html, select Review records, and inspect TK-1042. The included example contains 24 ticket IDs, 15 with activity and 6 with hidden changes. Select a bar to isolate one interval.

首版提供离线多快照历史比对、复合标识、回退与缺席识别、逐期切片、原值回查及两种日志导出。每次只跟踪一个字段。无需服务和账号，无内置更新器。完整操作和排错见 START.md。

## Limits / 限制

- 2–120 full CSV or TSV snapshots, 16 MiB combined, 250,000 data rows and 1,000,000 cells including headers. Per file 150,000 data rows, 500,000 cells, 256 columns. 32,000 UTF-16 units per field. Export capped around 24 million UTF-16 units. Use smaller batches or narrower filters.
- 全量快照 2 至 120 份，总计 16 MiB、25 万数据行、100 万格（含表头）。每份最多 15 万数据行、50 万格、256 列，每字段最多 32000 个 UTF-16 单元。日志约 2400 万 UTF-16 单元封顶。可分批或缩小筛选。
- Exact keys and values only. Stable identity is required. One field plus row presence per view. Hidden changes require at least three files. No xlsx, partial feeds or estimates between snapshots.
- 标识与值按字符串精确比较。需至少三份快照才能发现中途变化。暂不支持 xlsx、增量流水或推断快照间的事件。

Tested locally on Windows desktop Chrome and Edge. Other engines and mobile hardware remain unverified. No public release or license grant. 已在 Windows 桌面版 Chrome 和 Edge 本地验证，未发布，许可待所有者决定。
