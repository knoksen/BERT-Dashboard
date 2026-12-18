param([string]$ExePath = "")
$ErrorActionPreference = "Stop"
Set-StrictMode -Version Latest
$root = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
if (-not $ExePath) { $ExePath = Join-Path $root "release\win-unpacked\BERT Dashboard.exe" }
$exe = (Resolve-Path -LiteralPath $ExePath).Path
$profile = Join-Path ([System.IO.Path]::GetTempPath()) ("bert-smoke-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $profile | Out-Null
$process = $null
try {
  $process = Start-Process -FilePath $exe -ArgumentList @("--smoke-test", ('--user-data-dir="{0}"' -f $profile)) -PassThru
  if (-not $process.WaitForExit(90000)) {
    Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue
    throw "Packaged BERT Dashboard did not exit within 90 seconds."
  }
  if ($process.ExitCode -ne 0) { throw "Packaged BERT Dashboard smoke test failed (exit $($process.ExitCode))." }
  Write-Host "Packaged Electron startup: PASS" -ForegroundColor Green
} finally {
  if ($process -and -not $process.HasExited) { Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue }
  Remove-Item -LiteralPath $profile -Recurse -Force -ErrorAction SilentlyContinue
}
