# Run with PowerShell 7+ from any directory.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Push-Location -LiteralPath $root
try {
    node scripts/build.mjs
    if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
    $metadata = Get-Content -LiteralPath package.json -Raw | ConvertFrom-Json
    $version = $metadata.version
    if ($version -notmatch '^[0-9]+\.[0-9]+\.[0-9]+$') { throw 'Unexpected version' }
    $archive = "dist/RowGlimpse-$version.zip"
    $html = 'dist/RowGlimpse.html'
    $include = [ordered]@{
        'RowGlimpse.html' = $html
        'LICENSE' = 'LICENSE'
        'START.md' = 'docs/START.md'
        'RELEASE.md' = 'docs/RELEASE.md'
        'THIRD_PARTY.md' = 'THIRD_PARTY.md'
    }
    foreach ($name in $metadata.samples) {
        if ($name -cnotmatch '^[a-zA-Z0-9_ -]+\.csv$') { throw 'Unexpected example path' }
        $include.Add("examples/$name", "examples/$name")
    }
    # Keep local timestamps and unlisted files out of the distribution.
    $buffer = [IO.MemoryStream]::new()
    try {
        $zip = [IO.Compression.ZipArchive]::new($buffer, 'Create', $true)
        try {
            foreach ($file in $include.GetEnumerator()) {
                $source = Get-Item -LiteralPath $file.Value
                if ($source.LinkType -or $source.PSIsContainer) { throw 'Expected a regular file' }
                $entry = $zip.CreateEntry($file.Key)
                $entry.LastWriteTime = [DateTimeOffset]::new(1980, 1, 1, 0, 0, 0, [TimeSpan]::Zero)
                $dest = $entry.Open()
                try {
                    $data = [IO.File]::ReadAllBytes($source.FullName)
                    $dest.Write($data, 0, $data.Length)
                } finally { $dest.Dispose() }
            }
        } finally { $zip.Dispose() }
        [IO.File]::WriteAllBytes((Join-Path $root $archive), $buffer.ToArray())
    } finally { $buffer.Dispose() }
    $hashes = foreach ($file in @($archive, $html)) {
        $hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $file).Hash.ToLowerInvariant()
        "$hash  $(Split-Path -Leaf $file)"
    }
    $manifest = ($hashes -join "`n") + "`n"
    [IO.File]::WriteAllText((Join-Path $root 'dist/SHA256SUMS.txt'), $manifest, [Text.Encoding]::ASCII)
    & (Join-Path $PSScriptRoot 'verify-package.ps1')
    $hashes
} finally {
    Pop-Location
}
