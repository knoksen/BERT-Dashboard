$ErrorActionPreference = 'Stop'
$project = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
Set-Location -LiteralPath $project
if (-not (Test-Path -LiteralPath 'package-lock.json')) { throw 'Project lockfile is missing. Run from the BERT source checkout.' }
function Invoke-Checked([string]$File, [string[]]$Arguments) {
  & $File @Arguments
  if ($LASTEXITCODE -ne 0) { throw "$File failed with exit code $LASTEXITCODE" }
}
Invoke-Checked 'npm.cmd' @('ci','--legacy-peer-deps')
Invoke-Checked 'npm.cmd' @('run','type-check')
Invoke-Checked 'npm.cmd' @('test')
Invoke-Checked 'npm.cmd' @('run','build:electron')
Invoke-Checked 'npx.cmd' @('--no-install','electron-builder','--win','--x64','--dir','--publish','never')
Write-Host ('Built: ' + (Join-Path $project 'release\win-unpacked\BERT Dashboard.exe'))
