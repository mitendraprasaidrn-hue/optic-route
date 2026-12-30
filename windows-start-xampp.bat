@echo off
setlocal
title OptiRoute Console - Windows Server (XAMPP Backend)

echo ========================================================
echo   OptiRoute Console - Windows Local Server Launcher
echo ========================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js 22 LTS is not installed or not in PATH.
  echo Download from: https://nodejs.org/
  pause
  exit /b 1
)

for /f "tokens=*" %%v in ('node -v') do set NODE_VER=%%v
echo [OK] Found Node.js %NODE_VER%

if not exist ".env" (
  copy /Y ".env.example" ".env" >nul
  echo [CREATED] .env created from .env.example
  echo [IMPORTANT] Edit .env before public/LAN use:
  echo   - Set ADMIN_USERNAME and ADMIN_PASSWORD
  echo   - Set TRUST_PROXY=true when using XAMPP Apache proxy
  echo   - Set ALLOW_PRIVATE_LAN_PROBES=true for real LAN CCTV/FTP port tests
  echo.
)

if not exist "node_modules" (
  echo [INFO] Installing dependencies (npm install)...
  call npm install --legacy-peer-deps --no-audit --no-fund
  if errorlevel 1 (
    echo [ERROR] npm install failed.
    pause
    exit /b 1
  )
)

echo [INFO] Building production frontend (npm run build)...
call npm run build
if errorlevel 1 (
  echo [ERROR] Build failed.
  pause
  exit /b 1
)

echo.
echo [STARTING] OptiRoute server on http://127.0.0.1:3000 ...
echo Keep this window open while using XAMPP Apache proxy.
echo Press Ctrl+C to stop the server.
echo.

set NODE_ENV=production
call .\node_modules\.bin\tsx.cmd server.ts
pause
