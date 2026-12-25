<#
.SYNOPSIS
    Setup script for MotorGuard AI on Windows 11.
.DESCRIPTION
    Checks Python and Node.js prerequisites, creates the project-local Python
    virtual environment (.venv), installs backend and frontend dependencies,
    and initializes the SQLite database.
#>

$ErrorActionPreference = "Stop"

Write-Host "=== MotorGuard AI Windows Setup ===" -ForegroundColor Cyan

# 1. Check prerequisites
python --version
node --version
npm --version

# 2. Create project-local .venv if missing
if (-not (Test-Path ".venv")) {
    Write-Host "Creating Python virtual environment (.venv)..." -ForegroundColor Yellow
    python -m venv .venv
}

Write-Host "Installing Python dependencies..." -ForegroundColor Yellow
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\pip.exe install -r requirements.txt

# 3. Install frontend dependencies
Write-Host "Installing frontend dependencies..." -ForegroundColor Yellow
Push-Location frontend
npm install --legacy-peer-deps
Pop-Location

# 4. Initialize SQLite database
Write-Host "Initializing SQLite database..." -ForegroundColor Yellow
.\.venv\Scripts\python.exe -c "from backend.app.db.database import init_db; init_db()"

Write-Host ""
Write-Host "Setup complete!" -ForegroundColor Green
Write-Host "Next steps (if datasets/models are not yet downloaded):"
Write-Host "  1. .\.venv\Scripts\python.exe -m backend.scripts.download_datasets"
Write-Host "  2. .\.venv\Scripts\python.exe -m backend.scripts.train_models"
Write-Host "  3. .\run.ps1"
