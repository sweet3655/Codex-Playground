# Changelog

## [0.2.0](https://github.com/sweet3655/Codex-Playground/releases/tag/v0.2.0) · 2026-12-21

- First public version. Include the MIT License in both the standalone HTML and the ZIP.

- Stream 512 KiB chunks from local snapshots and retain only the selected key, field and positions. A 256 MiB index estimate replaces the previous batch byte, row and cell caps.
- Show file progress and index usage separately. Re-read local files on field switches. Cancel an import or field switch without losing the last working result.
- Add direct page selection for results over 120 records, reuse filtered indices, and build cancellable CSV and JSON downloads in blocks up to 256 MiB per report.
- Add disk-backed capacity tests for wide files, long histories, high-cardinality keys and the previous 16 MiB threshold.
- Include only listed example tables in the HTML and ZIP. Set fixed archive entry timestamps.
- Limit the sum of column-name lengths to 65,536 UTF-16 units per header.
- Transfer local file slices to the worker on demand for WebKit compatibility. Resize charts on the next frame without triggering resize loops.
- Report a missing or unreadable source separately from text encoding errors. Preserve the previous result if a reread fails.
- Verify distribution checksums, archive contents and file names during packaging. Run browser checks against an extracted copy in CI.
- Write the checksum manifest with LF line endings so `sha256sum -c` also works outside Windows.
- Keep the selected chart interval and its adjacent table columns in view when resizing. Use the arrow keys, Home and End to navigate long histories.

## 0.1.0 · 2026-12-20 · Local candidate

- Reconstruct record histories from 2–120 CSV or TSV snapshots with exact composite keys.
- Highlight reverted values, temporary records and gaps alongside net changes.
- Filter by snapshot interval, search values, inspect original records and export CSV or JSON.
- Deliver one offline HTML with English and Chinese UI, synthetic examples and a ZIP build.
- Reject ambiguous keys and invalid rows. Preserve exact timeline boundaries when display strings are shortened.

0.1.0 was a local prototype.
