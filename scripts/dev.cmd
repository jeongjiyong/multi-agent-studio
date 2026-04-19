@echo off
REM Multi-Agent Studio dev launcher (Windows)
REM Kills anything on ports 3000/4000, then opens API + Web in new windows.

setlocal EnableDelayedExpansion

echo.
echo [1/4] Cleaning up existing servers on ports 3000 and 4000...
for /f "tokens=5" %%a in ('netstat -ano 2^>nul ^| findstr :4000 ^| findstr LISTENING') do (
  taskkill /F /PID %%a >nul 2>&1 && echo   - killed API pid %%a
)
for /f "tokens=5" %%a in ('netstat -ano 2^>nul ^| findstr :3000 ^| findstr LISTENING') do (
  taskkill /F /PID %%a >nul 2>&1 && echo   - killed Web pid %%a
)
timeout /t 1 /nobreak >nul

echo [2/4] Starting API server (port 4000) in new window...
start "MAS API" cmd /k "cd /d %~dp0.. && pnpm --filter @mas/api dev"

echo [3/4] Waiting 4 seconds for API to initialise...
timeout /t 4 /nobreak >nul

echo [4/4] Starting Web server (port 3000) in new window...
start "MAS Web" cmd /k "cd /d %~dp0.. && pnpm --filter @mas/web dev"

echo.
echo ===============================================
echo   Multi-Agent Studio
echo   API:   http://localhost:4000
echo   Web:   http://localhost:3000
echo   Login: admin@mas.io / admin1234
echo ===============================================
echo.
echo Stop both:  scripts\stop.cmd
echo Ingest progress notes (API must be stopped first):
echo   scripts\stop.cmd ^&^& pnpm progress:ingest ^&^& scripts\dev.cmd
echo.

endlocal
