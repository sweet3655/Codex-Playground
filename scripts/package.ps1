# Run with PowerShell 7+ from any directory.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Push-Location -LiteralPath $root
try {
    node scripts/build.mjs
    if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
    $version = (Get-Content -LiteralPath package.json -Raw | ConvertFrom-Json).version
    if ($version -notmatch '^[0-9]+\.[0-9]+\.[0-9]+$') { throw 'Unexpected version' }
    $archive = "dist/RowGlimpse-$version.zip"
    $html = 'dist/RowGlimpse.html'
    $include = @($html, 'examples', 'docs/START.md', 'docs/RELEASE.md', 'THIRD_PARTY.md')
    Compress-Archive -LiteralPath $include -DestinationPath $archive -Force
    $hashes = foreach ($file in @($archive, $html)) {
        $hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $file).Hash.ToLowerInvariant()
        "$hash  $(Split-Path -Leaf $file)"
    }
    $hashes | Set-Content -LiteralPath 'dist/SHA256SUMS.txt' -Encoding ascii
    $hashes
} finally {
    Pop-Location
}
