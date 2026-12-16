@echo off
setlocal EnableExtensions
title PostCraft AI - Launcher

cd /d "%~dp0"

echo ============================================================
echo   PostCraft AI - Create. Design. Format. Grow.
echo ============================================================
echo.

REM 1. Ensure .env exists
if not exist ".env" (
    if exist ".env.example" (
        echo [1/5] Creating .env from .env.example...
        copy ".env.example" ".env" >nul
    ) else (
        echo [ERROR] Missing .env and .env.example!
        pause
        exit /b 1
    )
) else (
    echo [1/5] Environment file .env found.
)

REM 2. Check Docker Desktop and start if needed
echo [2/5] Checking Docker Desktop...
docker info >nul 2>&1
if not errorlevel 1 goto docker_ready

if exist "C:\Program Files\Docker\Docker\Docker Desktop.exe" (
    echo       Docker is not running. Launching Docker Desktop...
    start "" "C:\Program Files\Docker\Docker\Docker Desktop.exe"
) else (
    echo [ERROR] Docker Desktop not found at C:\Program Files\Docker\Docker\Docker Desktop.exe
    echo         Please start Docker manually and try again.
    pause
    exit /b 1
)

set /a tries=0
:wait_docker
set /a tries+=1
if %tries% GTR 40 (
    echo [ERROR] Timed out waiting for Docker Desktop engine to start.
    pause
    exit /b 1
)
timeout /t 3 /nobreak >nul
docker info >nul 2>&1
if errorlevel 1 (
    echo       Waiting for Docker engine... ^(%tries%/40^)
    goto wait_docker
)

:docker_ready
echo       Docker engine is running.

REM 3. Start PostgreSQL and Redis containers
echo [3/5] Starting PostgreSQL (5433) and Redis (6380)...
call npm run db:up
if errorlevel 1 (
    echo [ERROR] Failed to start Docker database services.
    pause
    exit /b 1
)

set /a pg_tries=0
:wait_pg
set /a pg_tries+=1
if %pg_tries% GTR 20 (
    echo [ERROR] Timed out waiting for PostgreSQL to become ready.
    pause
    exit /b 1
)
docker exec postcraft-postgres pg_isready -U postcraft -d postcraft_ai >nul 2>&1
if errorlevel 1 (
    timeout /t 2 /nobreak >nul
    goto wait_pg
)
echo       PostgreSQL and Redis are ready.

REM 4. Install dependencies if missing and apply migrations/seed
echo [4/5] Checking dependencies and database migrations...
if not exist "node_modules" (
    echo       Installing npm packages...
    call npm install
    if errorlevel 1 (
        echo [ERROR] npm install failed.
        pause
        exit /b 1
    )
)

if not exist "node_modules\.prisma\client\index.js" (
    call npm run db:generate
)

call npx prisma migrate deploy --schema=apps/api/prisma/schema.prisma
if errorlevel 1 (
    echo [ERROR] Prisma migration failed.
    pause
    exit /b 1
)

call npm run db:seed
if errorlevel 1 (
    echo [WARN] Database seed reported a non-zero exit code. Continuing...
)

REM 5. Launch browser after short delay and start Web + API
echo [5/5] Starting Backend (:4000) and Frontend (:3000)...
echo       Frontend:     http://localhost:3000
echo       Backend API:  http://localhost:4000/api/v1
echo       Swagger Docs: http://localhost:4000/api/docs
echo.
echo       Press Ctrl + C in this window to stop Frontend and Backend.
echo ============================================================
echo.

start "" /b cmd /c "timeout /t 6 /nobreak >nul && start http://localhost:3000"
call npm run dev

pause
