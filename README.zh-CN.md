# RowGlimpse · 回迹

[English](README.md) · [快速上手和排错](docs/START.md) · [验收报告](docs/QA.md) · [版本说明](docs/RELEASE.md)

**周一和周日都显示“已解决”，这张工单其实在周三重新打开过。** 把每天导出的 CSV 放在一起，回迹会标出只比较首尾两份文件容易漏掉的变化。适合按期核对工单、商品目录和成员名单。

**[下载回迹 0.2.0 完整包，含示例](https://github.com/sweet3655/Codex-Playground/releases/download/v0.2.0/RowGlimpse-0.2.0.zip)** · [仅下载 HTML](https://github.com/sweet3655/Codex-Playground/releases/download/v0.2.0/RowGlimpse.html) · [校验值](https://github.com/sweet3655/Codex-Playground/releases/download/v0.2.0/SHA256SUMS.txt)

![离线工单示例，七份快照里有六条记录存在首尾漏项](docs/images/overview-zh.png)

## 25 秒试用

解压后，用桌面 Chrome、Edge 或 Firefox 打开 **RowGlimpse.html**。只有源码时用 Node 22 或以上版本运行 `node scripts/build.mjs`，再打开 `dist/RowGlimpse.html`。无需安装依赖或启动服务。

1. 点击 **查看漏项**。示例的 24 条记录中，6 条有首尾对比看不到的变化。
2. 点 **TK-1042**。它在 6 月 3 日一度变成 Open，点开可查文件和记录号。
3. 关闭详情，点击 **Jun 04** 的柱形，选 **导出 → JSON**，得到从前一天到当天的 8 条变化。

如果有上百份日报，按 Tab 聚焦图表后按 **End，再按回车**，即可查看最近两期的变化。用左右键可移到相邻日期。

[查看详情截图](docs/images/record.png) · [窄屏截图](docs/images/mobile.png) · [七份合成数据](examples/)

## 换成自己的数据

导入 2 至 120 份全量 CSV 或 TSV，核对时间顺序。选择能唯一识别记录的一列或多列，例如“门店 + 货号”，再选一个字段跟踪。行和列顺序可变。导入遇到重复或空标识会指出文件和记录号。切换字段时会重新扫描已选的本地文件，可随时取消并保留上一次结果。

| 类型 | 逐期观察 | 首尾对比的局限 |
|---|---|---|
| 已回退 | 已解决 → 打开 → 已解决 | 两端同值 |
| 中途缺席 | 在售 → 缺席 → 在售 | 只看到两端都在 |
| 短暂出现 | 缺席 → 在售 → 缺席 | 两端都没有这条记录 |
| 净变化 | 低 → 中 → 高 | 只看到低变高 |

漏项是前三类标识的并集。中途缺席也可同时有净变化。矩阵优先显示一种，详情及导出保留所有适用类型。只有两份文件时无法核实中途发生了什么。缺席只代表在源文件中未找到该行。

## 一次能导入多大？

0.2 版每次读取 512 KiB，取消了原始文件总大小、总行数和总格数的固定上限。为保护浏览器，应用设有 **256 MiB 的索引估算预算**。能处理多少取决于标识数量、出现的行数，以及所跟踪的值有多长、变化有多频繁。

桌面离线实测中，100 份共 **500 万行**的文件约 4 秒完成比较。另一批带长备注的 1.03 GiB 文件，跟踪简短状态列能顺利完成，改为跟踪每期都不同的长备注时触发了预算保护。具体结果会随数据和设备而变。[查看测试条件](docs/QA.md) · [查看读取进度](docs/images/reading.png)

## 数据边界

- 浏览器后台线程在本地处理，无账号、远程字体、遥测或历史库。刷新清空工作区。
- 请先将工作簿导出为 UTF-8 CSV。单次导出上限为 256 MiB。详见[容量和格式](docs/RELEASE.md)。
- 报告包含文件名、标识和跟踪值，需妥善保管。JSON 保留精确文本，CSV 会为类似公式的文本添加前缀。

[开发与贡献](CONTRIBUTING.md) · [选题调研](docs/DECISION.md) · [工程决策](DECISIONS.md) · [后续规划](ROADMAP.md) · [依赖清单](THIRD_PARTY.md)

本项目采用 [MIT 许可证](LICENSE)。
