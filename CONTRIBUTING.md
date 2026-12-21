# Contributing / 参与开发

Use synthetic or redistributable examples. Never attach production exports, private paths or customer logs. If a defect involves a key, reduce it to two or three snapshots and document the expected sequence. 复现请提供最小合成快照、预期变化、浏览器版本和操作顺序，勿附业务原表。

## Local checks

Node 22+ runs core tests and produces the complete page. No package manager is needed for these commands.

```sh
node --test
node scripts/bench.mjs
node scripts/build.mjs
```

For browser checks, use Playwright 1.62.1. The helper looks first for a project installation and then beside the current Node runtime. The following optional setup uses npm and Chromium.

```sh
npm install --no-save --no-package-lock --ignore-scripts playwright@1.62.1
npx playwright install chromium
node scripts/e2e.mjs
```

With installed browsers pass `chrome` or `msedge` as the first argument. To check the [Playwright builds](https://playwright.dev/docs/browsers) of Firefox and WebKit, run `npx playwright install firefox webkit`, then `node scripts/e2e.mjs firefox` and `node scripts/e2e.mjs webkit`. Set `PLAYWRIGHT_BROWSERS_PATH` to the same absolute folder for installation and tests if using a project-local browser cache. WebKit's offline emulation also blocks local file navigation on Windows. Its test context intercepts HTTP(S) requests. The other browsers use offline emulation.

Tests require writable temporary profiles and download directories. Set `APP_PATH` to test an extracted HTML file, or `CAPTURE=1` to regenerate screenshots from the synthetic demo. To exercise a longer session run `node scripts/soak.mjs chrome 180`. The final number controls seconds.

## Capacity tests

Run `node scripts/volume.mjs chrome daily` to import actual files, inspect both ends of the result grid and read the downloaded ledger back. For a standalone engine measurement run `node --expose-gc scripts/volume.mjs node daily`. Replace daily with the appropriate profile. Each run creates synthetic files in a new directory below .tmp and removes those files on exit. Allow extra disk space for downloads and browser scratch space.

| Profile | Input | Checks |
|---|---|---|
| daily | 6 × 20,000 rows, ~25 MiB | Old batch byte cap and pagination |
| many | 100 × 50,000, ~328 MiB | Five million observed rows and source positions |
| dense | 2 × 500,000, ~43 MiB | Canceled JSON generation and 500,000 CSV events |
| wide | 4 × 100,000, ~1.03 GiB | Long notes, cancellation, capacity error and recovery |

The Node-only run measures a status comparison and samples process RSS. Browser runs additionally test downloads and field switches. `setInputFilesMs` measures Playwright's file selection, `headerPreviewMs` includes activating Choose columns and waiting for the column picker, and `compareMs` includes clicking Compare and waiting for the results. `CAPTURE=1` on the wide browser profile refreshes the progress screenshot.

To investigate the variable Windows WebKit preview time, run `node scripts/volume.mjs webkit daily` and `node scripts/volume.mjs webkit daily --keyboard`. The second command presses Enter on Choose columns. All other steps and data match the default mouse run.

## Layout

| Path | Responsibility |
|---|---|
| src/parse.js | Strict delimited text reader, bounds, logical record errors |
| src/storage.js | Projected key/value chains, source positions, index budget |
| src/history.js | Transitions and per-field history patterns |
| src/workspace.js | Preview, scan, filter, page and inspect |
| src/export.js | Cancellable, byte-bounded CSV and JSON ledgers |
| src/worker.js | One input per Worker, pulling individual slices from the page over a dedicated MessageChannel |
| src/app.js, import.js, labels.js, app.css | UI and local import lifecycle, bilingual strings |
| scripts/build.mjs | Bundle into one offline HTML, hash inline scripts and styles |
| examples/ | Synthetic CSVs embedded during build |

The worker bundler expects named one-line imports and globally distinct declarations. Keep UI scripts free of dynamic code evaluation. Escape user data at HTML boundaries. Preserve empty-string versus absence, duplicate-key rejection, and exact identifiers. Add a regression test for every behavior change. For UI changes inspect desktop and narrow views, verify keyboard and pointer interaction, and check both languages.

## Packaging

In PowerShell 7 run `./scripts/package.ps1`. It rebuilds the page and writes a ZIP and SHA256SUMS.txt under dist. Verify the hashes and run the browser suite on a fresh extraction. ZIP entries use a fixed timestamp. Compression may vary by runtime version. Only the regular CSV files listed in the `samples` array in package.json go into the demo and ZIP. Update .gitignore for deliberate changes to that list. Do not commit dist, publish packages or change the license without the owner's authorization.

The package script calls `./scripts/verify-package.ps1`. Run this check again from the same checkout to compare both checksums, the ZIP entry list and each file's contents. It rejects missing, extra and duplicate entries. For a separate copy containing the ZIP, HTML and checksums, pass `-Distribution` with the copy's directory. The checks detect local mismatches and cannot establish publisher identity.

The workflow in .github/workflows/check.yml runs tests, a benchmark and package verification. It extracts the ZIP before running Chromium workflows and the daily capacity profile. Manual workflow runs add Firefox and WebKit. Repository permissions are read-only. There is no release step.

RowGlimpse uses the [MIT License](LICENSE). Always preserve the notice in the HTML and the ZIP.

优先接受能复现的数据正确性、可读性和性能改进。变更须同步中英文文案。开发检查见上述命令，界面改动须实际渲染并跑端到端用例。HTML 和压缩包需保留 MIT 许可全文。
