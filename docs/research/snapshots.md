# 周期性数据与个人工具 · 2026-12-20（本机日期）

方法为定向检索中英文问题、产品说明和反例，检索词包括“比对 两个 excel 主键”“daily csv snapshots history”“detect reversions disappeared reappeared CSV diff”“subtitles drift point sync”。下列提问仅能证明个案存在，不能估算市场。竞品基于可访问页面，未在本机执行第三方代码。网页索引可能滞后。

## S1 · 给表格快照还原变化史（深入）

**用户报告**
- [Stack Overflow 64172691](https://stackoverflow.com/questions/64172691/how-do-i-iterate-over-two-consecutive-indexed-objects-using-purrrmap) 有 100 多份按日导出的文档清单，含 ID、状态、作者，想比较相邻版本并建立完整日志。已尝试在 R 中合并。这是最直接的使用场景。
- [r/excel 周报](https://www.reddit.com/r/excel/comments/1douxvp/) 提问者每周处理 1700 多行，想同时找到新行和老成员的状态改变，回复建议查文件夹、透视和过滤。读到的是检索工具的 Reddit 转述页面。[另一个历史报表帖](https://www.reddit.com/r/excel/comments/z94br8/) 仅检索摘要可见，原帖打不开，未作依据。
- [V2EX 多条件比对](https://www.v2ex.com/amp/t/639522) 希望按三列对齐再标红，回复建议拼列再查找。[Stack Overflow 10722976](https://stackoverflow.com/questions/10722976/pythonic-way-to-compare-two-csv-files-to-track-changes) 明确不关心行序，集合差可解决其中一部分。[微软问答](https://learn.microsoft.com/en-us/answers/questions/5839065/i-want-to-analyse-the-changes-between-two-large-da) 询问月际新增与字段更新。Excel 类反馈支持任务本身，并不能证明用户愿意导出 CSV。
- [Fabric 工单历史讨论](https://community.fabric.microsoft.com/t5/Desktop/Displaying-Historic-Data-in-Ticketing-System/td-p/2581754) 追问已关闭工单再打开的情况。该场景有活动日志，不能等同于 CSV 需求，但提示状态往返不能只看当前值。

**供应与反证**

| 替代品及可查事实 | 维护、反馈与判断边界 |
|---|---|
| [csv-diff](https://github.com/simonw/csv-diff) 是 Apache-2.0 Python 库和 CLI，能按键对两份 CSV/JSON，适合脚本流水线 | [发布页](https://github.com/simonw/csv-diff/releases) 列 1.2 为 Latest。[Issue 23](https://github.com/simonw/csv-diff/issues/23) 采样时显示 Open，提问和跟帖都需要复合键。不能据此断言所有版本都不可绕过。 |
| [SheetCompare](https://github.com/debother/SheetCompare) 是 MIT 的 React/TypeScript 本地双表工具，能检查重复键，README 明示单键及内存限制 | 页面有 11 次提交记录和 PR 入口，未从可见发布栏确认稳定版。未核实独立用户反馈。单纯拖放、离线和高亮没有足够差异。 |
| [CSV Time Machine](https://dataxforge.com/tools/csv-time-machine/) 明示浏览器处理、2–10 份快照、时间轴、下载日志 | 页脚保留权利，未核实源码许可、更新频率或独立反馈。工具动态区只显示加载提示，不能断言无回退检测。足以否定“时间轴首创”。 |
| [SQL Snapshot Diff](https://github.com/Mudkipboo/CSV-diff-viewer) 的 README 介绍 Vite、localStorage、复合键、多份对基线、排除列、HTML/JSON/CSV | MIT，仓库页可见 5 次提交，[提交历史](https://github.com/Mudkipboo/CSV-diff-viewer/commits/main/) 不可访问。未核实独立反馈或维护节奏。对希望长期保存基线的用户可能更好。 |

**判断**　保留相邻版本账本，但把默认问题收窄为“只看第一份和最后一份，会漏掉哪些字段和记录”。将首尾同值但途中异值、暂时缺席、仅中途出现单列，给出逐期原值和源记录位置。字段回退不因同一行其他字段有净变化而被掩盖。支持百期输入、不持久化、单 HTML 双击可用。没有找到足够证据证明这组功能独占或值得付费。若样本只有两期、没有稳定键、用户只要最终差异或已有可靠事件库，优势很小。需用可复核的合成数据先证实能找出首尾法漏项，再做真实用户留存验证。

## S2 · 字幕渐进错位修复（深入）

**反馈**　[r/VLC](https://www.reddit.com/r/VLC/comments/sh656k/) 讨论越往后越偏的字幕和帧率换算，读到的是工具转述。另一位编辑者[询问双点对齐](https://www.reddit.com/r/VideoEditing/comments/rk0auk/)（检索摘要）。
**事实**　[Subtitle Edit](https://github.com/SubtitleEdit/subtitleedit) 当前仓库标 MIT，桌面 .NET，文档提及 mpv/FFmpeg 打包，[多点校准文档](https://github.com/SubtitleEdit/subtitleedit/blob/main/docs/features/point-sync.md) 已有视频选点及波形辅助，[发布列表](https://github.com/SubtitleEdit/subtitleedit/releases) 可查持续构建。没有核实上述使用者在新版仍遇到同一问题。
**判断**　两点线性拟合便于演示，但剪辑差异需要分段，浏览器视频容器兼容有成本。成熟工具已经提供精确校准，偶发需求不足以支撑单独开发。

## S3 · 跨时区日历预演

[旅行排期困惑](https://www.reddit.com/r/tutanota/comments/cjyf8l/) 和[建事件时的时区误解](https://www.reddit.com/r/YouShouldKnow/comments/17lmlv6/) 仅见检索摘要。判断为有实际困惑但证据弱，独立工具还会增加重复录入，不优先。
