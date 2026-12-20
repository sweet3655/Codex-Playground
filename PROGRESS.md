# RowGlimpse · 2026-12-20 · 0.1.0 本地候选版交付

分支 codex/project-167，从 c76d32b 开始。最近有效交付提交 6812e0c，验收与打包 9127b6f，最后产品代码 3ae0e5f。本进度记录单独提交。以 git log -1 --oneline 和 git status -sb 为准。未推送、未建发布、未对外授权。

## 已完成

- docs/research/、docs/DECISION.md 保留 12 项筛选和 5 项深研。docs/REPORT.md 为交付摘要。
- 单页双语离线应用，精确复合键、单字段时间线、三类首尾漏项、柱形按期筛选、详情和 CSV/JSON 导出。核心实现和示例已提交。
- dist/RowGlimpse.html、dist/RowGlimpse-0.1.0.zip、dist/SHA256SUMS.txt 为本机交付物，按约定不入 Git。用 node scripts/build.mjs 或 PowerShell 7 的 ./scripts/package.ps1 重建。HTML SHA-256 为 528e8880b5fc59844dad40d9e69e5e7c3373fc36a15290c81d7252356baa02b2，ZIP 重建时可能因时间戳不同而变。

## 最近验证

- 从 6812e0c 的 git archive 导出源码，无 node_modules，node --test 21/21，通过构建且 HTML 校验值相同。
- Windows Chrome 与 Edge 两套离线 E2E 均通过，解压后复测并移除临时安装，10 万行 723 轮持续检查无页面异常。37 个 Markdown 本地引用通过检查。详见 docs/QA.md。
- Node 24 对构建足够，浏览器测试依赖 Playwright 1.62.1。此机自带。沙箱将 .git 设为只读且限制临时浏览器配置和下载，相关命令需单独审批。没有本地开发阻塞。

## 限制和下一步

- 同一批须有稳定键和共同表头，只跟踪一个字段，内存内处理，16 MiB 上限。导入确认顺序，重复键需修复。尚未做实体手机、非 Chromium 内核、整夜稳定性或真实用户研究。CI 已配置，远端未运行。
- 恢复先核对分支、状态和提交，再读 TODO.md、AGENTS.md。0.2 优先用合成快照验证字段改名映射对复合键和缺失列的影响，避免自动猜测，补充更多平台验证。
- 许可推荐 MIT，尚待所有者决定。任何推送、公开、发布和外部招募均需另获明确授权。
