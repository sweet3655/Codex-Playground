# Verify the local distribution without extracting or executing its contents.
param([string]$Distribution = (Join-Path $PSScriptRoot '../dist'))

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$metadata = Get-Content -LiteralPath (Join-Path $root 'package.json') -Raw | ConvertFrom-Json
if ($metadata.version -notmatch '^[0-9]+\.[0-9]+\.[0-9]+$') { throw 'Unexpected version' }
$archive = "RowGlimpse-$($metadata.version).zip"
$html = 'RowGlimpse.html'
$manifest = @(Get-Content -LiteralPath (Join-Path $Distribution 'SHA256SUMS.txt'))
if ($manifest.Count -ne 2) { throw 'Expected exactly two checksums' }
foreach ($file in @($archive, $html)) {
    $hash = (Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path $Distribution $file)).Hash
    if ("$($hash.ToLowerInvariant())  $file" -cnotin $manifest) {
        throw "Checksum mismatch for $file"
    }
    if ($file -ceq $html -and $hash -cne (Get-FileHash -LiteralPath (Join-Path $root "dist/$html") -Algorithm SHA256).Hash) {
        throw 'Standalone HTML differs from the current build'
    }
}

# Build the expected set from source, independently of the ZIP writer.
$expected = @{
    $html = Join-Path $root "dist/$html"
    'LICENSE' = Join-Path $root 'LICENSE'
    'START.md' = Join-Path $root 'docs/START.md'
    'RELEASE.md' = Join-Path $root 'docs/RELEASE.md'
    'THIRD_PARTY.md' = Join-Path $root 'THIRD_PARTY.md'
}
foreach ($name in $metadata.samples) {
    if ($name -cnotmatch '^[a-zA-Z0-9_ -]+\.csv$') { throw 'Unexpected example path' }
    $expected.Add("examples/$name", (Join-Path $root "examples/$name"))
}
$count = $expected.Count
$zip = [IO.Compression.ZipFile]::OpenRead((Get-Item -LiteralPath (Join-Path $Distribution $archive)).FullName)
try {
    foreach ($entry in $zip.Entries) {
        $name = $entry.FullName
        if ($name -cnotin $expected.Keys) { throw "Unexpected or duplicate entry $name" }
        $source = Get-Item -LiteralPath $expected[$name]
        if ($source.LinkType -or $source.PSIsContainer -or $entry.Length -ne $source.Length) {
            throw "Source type or length mismatch for $name"
        }
        $stream = $entry.Open()
        try {
            $actual = (Get-FileHash -InputStream $stream -Algorithm SHA256).Hash
        } finally { $stream.Dispose() }
        if ($actual -cne (Get-FileHash -LiteralPath $source.FullName -Algorithm SHA256).Hash) {
            throw "Content mismatch for $name"
        }
        $expected.Remove($name)
    }
    if ($expected.Count) { throw "Missing entries $($expected.Keys -join ', ')" }
} finally { $zip.Dispose() }
Write-Output "Verified two checksums and all $count files in $archive"
