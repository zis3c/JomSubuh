param(
  [string]$OutDir = (Join-Path $PSScriptRoot "..\backups"),
  [string]$DatabaseUrl = $env:DATABASE_URL,
  [string]$EvidenceDir = (Join-Path $PSScriptRoot "..\backend\local_evidence")
)

$ErrorActionPreference = "Stop"
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

$python = Join-Path $PSScriptRoot "..\backend\.venv\Scripts\python.exe"
if (-not (Test-Path $python)) { $python = "python" }

if (-not $DatabaseUrl) {
  $DatabaseUrl = "sqlite:///" + (Join-Path $PSScriptRoot "..\jomsubuh.db")
}

if ($DatabaseUrl -like "sqlite*") {
  $dbPath = $DatabaseUrl -replace "^sqlite:///", ""
  $target = Join-Path $OutDir "jomsubuh-$stamp.db"
  & $python -c "import sqlite3,sys; src=sqlite3.connect(sys.argv[1]); dst=sqlite3.connect(sys.argv[2]); src.backup(dst); dst.close(); src.close()" $dbPath $target
  Write-Output "SQLite backup: $target"
} else {
  $pgDump = Get-Command pg_dump -ErrorAction SilentlyContinue
  if (-not $pgDump) { throw "pg_dump not found. Install PostgreSQL client tools." }
  $target = Join-Path $OutDir "jomsubuh-$stamp.sql"
  & $pgDump.Source --no-owner --format=custom --file=$target $DatabaseUrl
  Write-Output "PostgreSQL backup: $target"
}

if (Test-Path $EvidenceDir) {
  $zip = Join-Path $OutDir "evidence-$stamp.zip"
  Compress-Archive -Path (Join-Path $EvidenceDir "*") -DestinationPath $zip -Force
  Write-Output "Evidence backup: $zip"
}

Get-ChildItem -Path $OutDir -File |
  Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-30) } |
  Remove-Item -Force
Write-Output "Backups older than 30 days removed from $OutDir"
