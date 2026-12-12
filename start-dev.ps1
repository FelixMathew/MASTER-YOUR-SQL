# ==============================================================================
# SQL Mastery Lab - Windows PowerShell Local Launcher (Non-Docker)
# Starts FastAPI Backend (with PostgreSQL / auto pgserver) & Vite Frontend.
# ==============================================================================

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "Starting SQL Mastery Lab..." -ForegroundColor Cyan

if (-not (Test-Path "$Root\.env")) {
    Copy-Item "$Root\.env.example" "$Root\.env"
    Write-Host "Created .env from .env.example" -ForegroundColor Yellow
}

Write-Host "Launching FastAPI Backend on http://localhost:8000 ..." -ForegroundColor Green
$backendProc = Start-Process -FilePath "python" -ArgumentList "-m uvicorn app.main:app --host 127.0.0.1 --port 8000" -WorkingDirectory "$Root\backend" -PassThru

Write-Host "Launching Vite Frontend on http://localhost:5173 ..." -ForegroundColor Green
$frontendProc = Start-Process -FilePath "npm.cmd" -ArgumentList "run dev" -WorkingDirectory "$Root\frontend" -PassThru

Write-Host ""
Write-Host "SQL Mastery Lab is running!" -ForegroundColor Cyan
Write-Host "  Frontend : http://localhost:5173"
Write-Host "  Backend  : http://localhost:8000"
Write-Host "  API Docs : http://localhost:8000/docs"
Write-Host ""
Write-Host "Press Enter in this window to stop both servers." -ForegroundColor Yellow
[void][System.Console]::ReadLine()

if (-not $frontendProc.HasExited) { Stop-Process -Id $frontendProc.Id -Force }
if (-not $backendProc.HasExited) { Stop-Process -Id $backendProc.Id -Force }
python -c "import pathlib, pgserver; p = pathlib.Path(r'$Root\backend\.pgdata'); (pgserver._commands.pg_ctl(['-m','fast','-w','stop'], pgdata=p) if (p / 'postmaster.pid').exists() else None)" 2>$null
Write-Host "Servers stopped."
