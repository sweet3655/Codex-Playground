# RowGlimpse

[简体中文](README.zh-CN.md) · [Quick start](docs/START.md) · [Test report](docs/QA.md) · [0.2.0 release notes](docs/RELEASE.md)

**Find changes that disappear from a two-file diff.** Drop a week of CSV exports into one offline HTML file. Pick an ID and a field. See when a ticket reopened, a product disappeared from the catalog, or a record appeared for just a day.

**[Download RowGlimpse 0.2.0 with examples](https://github.com/sweet3655/Codex-Playground/releases/download/v0.2.0/RowGlimpse-0.2.0.zip)** · [Single HTML](https://github.com/sweet3655/Codex-Playground/releases/download/v0.2.0/RowGlimpse.html) · [Checksums](https://github.com/sweet3655/Codex-Playground/releases/download/v0.2.0/SHA256SUMS.txt)

![Seven snapshots of a synthetic support queue. TK-1042 reopened on June 3 and was resolved again on June 4.](docs/images/overview.png)

## Try it in 25 seconds

Extract the ZIP and open **RowGlimpse.html** in desktop Chrome, Edge or Firefox. With a source checkout, run `node scripts/build.mjs` using Node 22+ and open `dist/RowGlimpse.html`. No install step or local server.

1. Click **Review records**. Six of the 24 sample tickets have changes you'd miss by checking the endpoints.
2. Select **TK-1042**. It was resolved in both the first and last export. The June 3 file says **Open**.
3. Close the detail view and click the **Jun 04** bar. **Export → JSON** gives the eight transitions into that snapshot.

For a hundred daily exports, focus the chart and press **End → Enter** to inspect the latest interval. Use the arrow keys to check a nearby date.

[See the source records](docs/images/record.png) · [Try the seven synthetic files](examples/)

## Use your own data

Import 2–120 full snapshots of one table. Check the order, choose a stable ID or combine columns, then pick one field. Column and row order can vary. Keys are exact text. A duplicate or blank key stops the import and points to the source. Switching fields rescans the selected local files. You can cancel and keep your last result.

| Pattern | Observations | Why it matters |
|---|---|---|
| Reverted | Resolved → Open → Resolved | Both endpoint values agree. |
| Gap | Listed → Absent → Listed | A record vanished between exports. |
| Temporary | Absent → Listed → Absent | Neither endpoint contains the record. |
| Net change | Low → Medium → High | Endpoints already show a difference. |

Hidden counts the union of the first three patterns. A gap can coincide with a net change. The matrix labels one pattern per row. Details and exports include all applicable patterns. Two files show net differences only. Only observed snapshots count. An absent row might simply reflect a filtered export.

## How large a batch can I compare?

Version 0.2 reads the files in 512 KiB chunks. There is no fixed cutoff on raw file size, rows or total cells. A **256 MiB estimated index budget** protects the browser. The number of distinct IDs, observed rows and length of changing values determine how much fits.

In an offline desktop test, the app compared **100 exports with 5 million rows** in about four seconds. Another 1.03 GiB batch with long notes worked when tracking a short status field. Tracking the changing notes themselves exceeded the budget. Your data shape and hardware matter. [Test details](docs/QA.md) · [Progress screen](docs/images/reading.png)

## Local by design

- The page uses a Web Worker, system fonts and no runtime packages. No login, sync or saved history. Refresh to clear the session.
- CSV and TSV only. Export workbooks as UTF-8 CSV first. Downloads are limited to 256 MiB each. [Limits and supported formats](docs/RELEASE.md).
- Exports include keys, file names and tracked values. JSON preserves exact text. CSV adds a visible prefix to formula-like strings for spreadsheet viewing. Handle reports as carefully as the source files.

## Project

[Contributing and tests](CONTRIBUTING.md) · [Research](docs/DECISION.md) · [Engineering decisions](DECISIONS.md) · [Roadmap](ROADMAP.md) · [Third-party tools](THIRD_PARTY.md)

Released under the [MIT License](LICENSE).
