@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>nul
if errorlevel 1 (
  echo Node.js 24 or later is required to use the local preview.
  pause
  exit /b 1
)
node.exe preview.mjs
if errorlevel 1 pause
