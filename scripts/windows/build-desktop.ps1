# Builds from any current working directory. Never installs/replaces the user's installed app.
param([switch]$SkipInstall, [switch]$Installer)
$ErrorActionPreference = "Stop"
Set-StrictMode -Version Latest
$root = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
function Invoke-Checked {
  param([string]$Command, [string[]]$Arguments)
  & $Command @Arguments
  if ($LASTEXITCODE -ne 0) { throw "$Command failed (exit $LASTEXITCODE)." }
}
Push-Location -LiteralPath $root
try {
  $node = (& node --version)
  if ($LASTEXITCODE -ne 0 -or $node -notmatch '^v(22|24)\.') {
    throw "Node.js 24 is recommended; supported build runtime: Node.js 22.12+ or 24."
  }
  $version = [version]($node.TrimStart('v'))
  if ($version.Major -eq 22 -and $version.Minor -lt 12) { throw "Node.js 22 must be version 22.12 or later." }
  if (-not (Test-Path -LiteralPath "package-lock.json")) { throw "Missing package-lock.json." }
  if (-not $SkipInstall) { Invoke-Checked "npm.cmd" @("ci", "--legacy-peer-deps") }
  Invoke-Checked "npm.cmd" @("run", "build:electron")
  Invoke-Checked "npx.cmd" @("--no-install", "electron-builder", "--win", "--x64", "--dir", "--publish", "never")
  Invoke-Checked "npm.cmd" @("run", "electron:smoke:win")
  $zip = Join-Path $root "release\BERT-Dashboard-windows-x64.zip"
  Compress-Archive -LiteralPath (Join-Path $root "release\win-unpacked") -DestinationPath $zip -Force
  $sha = (Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash.ToLowerInvariant()
  "$sha  $(Split-Path -Leaf $zip)" | Set-Content -Encoding ascii (Join-Path $root "release\PORTABLE-SHA256SUMS.txt")
  Write-Host "Verified portable package: $zip" -ForegroundColor Green
  if ($Installer) {
    Invoke-Checked "npx.cmd" @("--no-install", "electron-builder", "--win", "nsis", "--x64", "--prepackaged", "release/win-unpacked", "--publish", "never")
  }
} finally {
  Pop-Location
}
