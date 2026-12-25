<#
.SYNOPSIS
    Launch script for MotorGuard AI (FastAPI backend + React Vite frontend) on Windows 11.
#>

$ErrorActionPreference = "Stop"

if (-not (Test-Path ".venv\Scripts\python.exe")) {
    Write-Error "Virtual environment not found. Please run .\setup.ps1 first."
    exit 1
}

Write-Host "Starting MotorGuard AI Backend (http://127.0.0.1:8000)..." -ForegroundColor Cyan
$backendJob = Start-Process -FilePath ".\.venv\Scripts\python.exe" `
    -ArgumentList "-m", "uvicorn", "backend.app.main:app", "--host", "127.0.0.1", "--port", "8000" `
    -PassThru

Write-Host "Starting MotorGuard AI Frontend (http://localhost:5173)..." -ForegroundColor Cyan
$frontendJob = Start-Process -FilePath "npm.cmd" `
    -ArgumentList "run", "dev" `
    -WorkingDirectory "frontend" `
    -PassThru

Write-Host ""
Write-Host "MotorGuard AI is running:" -ForegroundColor Green
Write-Host "  Frontend Dashboard : http://localhost:5173"
Write-Host "  Backend API Docs   : http://127.0.0.1:8000/docs"
Write-Host "Press Enter to stop both services..."

Read-Host | Out-Null

Stop-Process -Id $backendJob.Id -ErrorAction SilentlyContinue
Stop-Process -Id $frontendJob.Id -ErrorAction SilentlyContinue
Write-Host "MotorGuard AI stopped." -ForegroundColor Yellow
