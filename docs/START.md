# RowGlimpse 0.2.0 · Quick start / 快速使用

The ZIP includes the MIT license, a standalone HTML app and seven synthetic snapshots. 压缩包内含 MIT 许可证、独立 HTML 应用和七份合成快照。

## English

1. Extract the ZIP. Open RowGlimpse.html in a recent desktop Chrome, Edge or Firefox browser. No install, login or server. The sample is synthetic.
2. Select **Review records**, then TK-1042. It started and ended resolved, but reopened on June 3. Try clicking the June 4 bar to see eight transitions into that snapshot.
3. Select **Import files** or drop full table snapshots onto the page. Use all seven CSVs in examples to reproduce the sample. Check oldest to newest order. The default sort uses filenames and numeric chunks, not file dates. Adding more files sorts again.
4. Select **Choose columns**. Check a stable unique column or a combination, such as store + SKU. Pick a separate field to track. For the sample use Ticket ID and Status. Compare. The line under the heading reopens the setup. Changing Track resets filters.
5. Search matches IDs or any observed value in the tracked field. Tabs describe whole histories. Their counts and the chart always cover the full dataset. A bar selects records that changed from the previous snapshot and limits export to that transition. Use the close button on the interval or click its bar again to clear it. Narrow screens can scroll the timeline horizontally.
6. Select a record to check file names, logical record numbers and full values. **Show quoted strings** distinguishes whitespace, empty strings and absence (null). Export writes transitions for matching records on all pages. JSON preserves exact strings. CSV marks formula-like values with a text prefix and spreadsheet software may convert IDs. Treat downloaded reports as sensitive.

For long timelines, Tab to the chart. Use ← and → to move between intervals, Home and End to jump to the first or last interval, and Enter or Space to select it. The table brings that pair of columns into view. Select the same bar again to clear the interval.

Refresh or close to clear the workspace. Remove the extracted files, archive and any exported reports to uninstall. Browser download history is managed separately.

## 中文

1. 解压后用新版桌面 Chrome、Edge 或 Firefox 打开 RowGlimpse.html。无需安装、登录或联网。需要时可在右上角切换中文。初始工单均为合成示例。
2. 点“查看漏项”，再点 TK-1042。它首尾都是已解决，6 月 3 日却曾重新打开。点 6 月 4 日的柱形可看前一天到这一天的 8 次变化。
3. 点“导入文件”或直接拖入多份同表全量快照。可选中 examples 中全部七份 CSV 复现实例。核对从旧到新的顺序。默认按文件名和其中数字排序，追加文件会重新排序，必要时用上下箭头调整。
4. 点“选择列”，勾选稳定的唯一列或组合多列（例如门店和货号），再选另一个跟踪字段。示例用 Ticket ID 匹配，跟踪 Status。点“开始对比”。主标题下方的摘要可重新配置。切换跟踪字段会重置筛选。
5. 搜索匹配标识和跟踪字段在任意一期出现的值。标签按整段历史分类，标签数量与图表始终统计全部数据。点柱形筛出该期比上一期有变的记录，导出也限制在该时段。再点该柱或关闭时段即可取消。窄屏表格可横向滚动。
6. 点击记录查看文件名、逻辑记录号及完整原值。勾选“显示引号和转义字符”可辨别空格、空字符串与缺席（null）。导出覆盖筛选结果的所有页，仅列有变化的事件。JSON 保留精确值，CSV 为类似公式的值加文本前缀，表格软件仍可能转换编号。妥善保管导出。

时间线较长时，按 Tab 聚焦图表。用左右键在时段间移动，用 Home 或 End 跳到最早或最近的时段，按回车或空格选中。表格会定位到相邻两期，再次选中同一柱形即可取消时段筛选。

刷新或关闭清空工作区。卸载只需删除解压文件、压缩包和不再需要的导出。浏览器下载历史另行管理。

## Larger batches / 大批次

The first step previews headers and up to 16 records per file. Compare validates every row, including unselected columns. Keep the source files in place. Switching fields rereads them and clears the filter on success. Cancel with Esc or the Cancel button to return to your previous comparison. For more than 120 matching records, type a page number and press Enter.

RowGlimpse scans 512 KiB at a time. Files can exceed 16 MiB. The 256 MiB index budget estimates the cost of retaining the selected IDs and values. To reduce it, choose a shorter stable ID, track a short status field instead of long notes, or use fewer snapshots. Splitting a timeline may hide changes spanning the split. For reports over 256 MiB, narrow the search or export one interval at a time.

第一步读取表头，每份文件最多预览 16 条记录。点击“开始对比”后会检查所有行，包括未选列。请保留原文件。切换字段时会重新读取文件，成功后清除筛选。按 Esc 或点“取消”可以回到上次的结果。匹配超过 120 条时，可直接输入页码并回车跳转。

每次读取 512 KiB，允许超过 16 MiB 的文件。256 MiB 索引预算估算的是保留标识和跟踪值的成本。如果快要超出，可选择更短且稳定的标识、改为跟踪简短的状态列，或减少快照数。拆分时间线可能漏掉跨批次的变化。单份导出超过 256 MiB 时，可缩小搜索范围或按期导出。

## Troubleshooting / 常见问题

- **Workbook or broken characters / 工作簿或乱码** — Save each sheet separately as CSV UTF-8. A batch uses one encoding. GB18030, UTF-16LE/BE and Windows-1252 are available. / 请将工作表逐份导出为 UTF-8 CSV。整批共用同一编码，旧版中文文本可试 GB18030。
- **Cannot access the original file / 无法读取原文件** — Keep the original exports available and unchanged. If you moved or edited one, import the complete set again. The last successful comparison stays available for export. / 对比期间请保留原文件。移动或修改后，请重新导入整批快照。上次成功的结果仍可导出。
- **No matching headers / 列不一致** — Use the same non-blank header names including case and whitespace. If auto-detection is ambiguous, choose comma, tab or semicolon. / 至少两列同名，区分大小写和空格。自动识别失败时手选逗号、制表符或分号。
- **Duplicate or empty key / 标识重复或为空** — Add key columns or correct the source. Record 1 is the header. Physical blank lines are skipped. Quoted multiline fields count once. / 增补匹配列或修复源表。表头算第 1 条，空行跳过，引号内换行不另计。
- **Unexpected removals / 意外移除** — Check filters in the exporting system. A missing row means it was absent in that input. It does not prove deletion. / 检查源系统的过滤条件，缺席仅说明该份快照没有此行，无法证明已删除。
- **Blocked scripts / 无响应** — Open the extracted file in a supported browser, outside archive previews. If policy blocks local JavaScript or workers, use an approved environment. / 请解压后在支持的浏览器打开。若组织策略禁用本地脚本或后台线程，请使用获准环境。
