@echo off
setlocal EnableExtensions
title PostCraft AI - Stop Services

cd /d "%~dp0"

echo Stopping PostCraft AI Docker services (PostgreSQL and Redis)...
call npm run db:down

echo.
echo Done.
pause
