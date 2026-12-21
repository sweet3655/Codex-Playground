# Dependencies and licensing / 依赖与许可

The HTML ships only project code, inline project icons and synthetic records. No third-party runtime package, hosted font, CDN or analytics is required. The ZIP adds project documentation and sample CSVs. The browser and developer tools are separate installations.

| Component | Role | License / reference |
|---|---|---|
| Node.js 24.22.3 locally, 22+ target | Build, test and benchmark using built-in modules | [Node license and bundled notices](https://github.com/nodejs/node/blob/main/LICENSE) |
| Playwright and playwright-core 1.62.1 | Development only, headless tests | [Apache-2.0](https://github.com/microsoft/playwright/blob/main/LICENSE), [third-party notices](https://github.com/microsoft/playwright/blob/main/ThirdPartyNotices.txt) |
| PowerShell 7 and .NET System.IO.Compression | ZIP packaging | [PowerShell MIT](https://github.com/PowerShell/PowerShell/blob/master/LICENSE.txt), [.NET runtime MIT](https://github.com/dotnet/runtime/blob/main/LICENSE.TXT) |
| GitHub Actions checkout and setup-node | CI only | [checkout MIT](https://github.com/actions/checkout), [setup-node MIT](https://github.com/actions/setup-node) |
| Chrome and Edge | Local tests, supplied by host | [Chrome terms](https://www.google.com/chrome/terms/), [Edge terms](https://www.microsoft.com/en-us/edge/terms) |
| Chromium | Optional Playwright test browser | [Chromium credits and licensing](https://www.chromium.org/chromium-projects/) |

No external license is selected for RowGlimpse. No public grant is made in this build. 外部工具不随包分发，项目本身的许可尚待所有者决定。
