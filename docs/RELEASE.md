# RowGlimpse 0.2.0 · 回迹

**[Download ZIP with examples / 下载带示例的完整包](https://github.com/sweet3655/Codex-Playground/releases/download/v0.2.0/RowGlimpse-0.2.0.zip)** · [HTML](https://github.com/sweet3655/Codex-Playground/releases/download/v0.2.0/RowGlimpse.html) · [SHA-256](https://github.com/sweet3655/Codex-Playground/releases/download/v0.2.0/SHA256SUMS.txt)

Extract the ZIP and open **RowGlimpse.html** in desktop Chrome, Edge or Firefox. Everything runs locally. No account or installation needed.

解压后用桌面 Chrome、Edge 或 Firefox 打开 **RowGlimpse.html**。点“查看漏项”，打开 TK-1042，看看这张首尾都是已解决的工单，在哪天重新打开过。所有数据都在本地处理，无需安装或注册。

**A ticket reopened and closed again. The first and last exports agree.** Open RowGlimpse.html, select Review records, and inspect TK-1042. The included example contains 24 ticket IDs, 15 with activity and 6 with hidden changes. Select a bar to isolate one interval.

0.2.0 removes the 16 MiB batch ceiling. Pick your key and one field to track. Only those values and their source positions enter the index. A progress dialog shows how much has been read and how much of the index budget is used. Cancel a comparison or field change to keep your previous result. You can jump to a page of large results and cancel report generation.

0.2.0 取消了 16 MiB 的批次上限。选择匹配列和跟踪字段后，索引只保留这些列的内容和来源位置。读取窗口分别显示文件进度和索引预算占用。取消比较或字段切换时保留上次结果。大表可直接跳页，生成日志时也能取消。操作和排错见 START.md。

One Windows desktop test compared 100 snapshots with 5 million rows in about four seconds. A 1.03 GiB batch with long notes worked when tracking a short status field. Tracking those notes exceeded the index budget. These tests used synthetic data. Actual capacity depends on your data and device.

在本机 Windows 桌面浏览器中，100 份合成快照、共 500 万行的比较耗时约 4 秒。另一批含长备注的 1.03 GiB 快照可以跟踪短状态字段，跟踪长备注时会超出预算。实际容量随数据和设备而变。

## Limits / 限制

- 2–120 CSV or TSV files. No fixed file-byte, row or cell count ceiling. The estimated index budget is 256 MiB per comparison. Many unique IDs, more rows and long changing values use more of it. Browser memory varies. Switching fields reopens the original local files.
- 每次 2 至 120 份 CSV 或 TSV。原始字节数、行数、单元格数没有单独的固定上限。每次对比的索引估算预算为 256 MiB。不同标识越多、记录越多、参与比较的值越长且经常变化，所需预算就越多。浏览器实际内存占用另计。切换字段时重新读取本地原文件。
- Up to 256 columns per snapshot, 32,000 UTF-16 units per field and 65,536 across each header. Each CSV or JSON download is limited to 256 MiB encoded. Filter by interval or ID if needed.
- 每份最多 256 列，单字段最多 32000 个 UTF-16 单元，表头各列合计最多 65536 个。单次 CSV 或 JSON 导出按编码后字节数限制为 256 MiB。超出时按期或按标识筛选。
- Exact keys and values only. Stable identity is required. One field plus row presence per view. Hidden changes require at least three files. No xlsx, partial feeds or estimates between snapshots.
- 标识与值按字符串精确比较。需至少三份快照才能发现中途变化。暂不支持 xlsx、增量流水或推断快照间的事件。

## Compatibility / 兼容性

Tested locally on Windows with desktop Chrome and Edge, plus Playwright builds of Firefox and WebKit. The WebKit checks blocked HTTP(S) at the browser automation layer. Safari, macOS, Linux and physical mobile devices remain unverified. For long timelines, focus the chart and use the arrow keys or Home and End. Press Enter to see the selected interval.

已在 Windows 的 Chrome 和 Edge，以及 Playwright 版 Firefox 和 WebKit 上验证。WebKit 测试通过自动化工具拦截 HTTP(S)。尚未实测 Safari、macOS、Linux 或实体手机。长时间线中，可聚焦图表后按左右键、Home 或 End 移动，按回车查看当期变化。

In the Windows WebKit test build we saw occasional delays of up to about 20 seconds during import. Windows 的 WebKit 测试版导入时偶有延迟，实测最长约 20 秒。

MIT License · Copyright (c) 2026 RowGlimpse contributors. The notice is included in the HTML and ZIP. 应用及压缩包均附 MIT 许可全文。
