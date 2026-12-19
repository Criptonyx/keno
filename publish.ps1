# Publishes the game to GitHub Pages.
# Usage:  powershell -ExecutionPolicy Bypass -File .\publish.ps1 "What changed"
param([string]$Message = "Update game")
Set-Location $PSScriptRoot

if (-not (git status --porcelain)) { Write-Host "Nothing changed - nothing to publish."; exit 0 }

# Bump the offline cache version so the iPad downloads the new files.
$sw = Join-Path $PSScriptRoot 'sw.js'
$text = [IO.File]::ReadAllText($sw)
if ($text -match "keno-v(\d+)") {
  $next = [int]$Matches[1] + 1
  [IO.File]::WriteAllText($sw, ($text -replace "keno-v\d+", "keno-v$next"))
  Write-Host "Cache version -> keno-v$next"
}

git add -A
git commit -m $Message
if ($LASTEXITCODE -ne 0) { Write-Host "Commit failed."; exit 1 }
git push -u origin main
if ($LASTEXITCODE -ne 0) { Write-Host "Push failed - see the message above."; exit 1 }
Write-Host "Published! GitHub Pages updates in about a minute."
