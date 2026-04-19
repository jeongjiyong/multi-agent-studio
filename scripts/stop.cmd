@echo off
REM Stop MAS dev servers by killing anything listening on ports 3000 and 4000.
REM Does NOT kill unrelated node.exe processes (e.g. VS Code).

setlocal EnableDelayedExpansion

set FOUND=0

for /f "tokens=5" %%a in ('netstat -ano 2^>nul ^| findstr :4000 ^| findstr LISTENING') do (
  taskkill /F /PID %%a >nul 2>&1 && (
    echo Killed API pid %%a (port 4000)
    set FOUND=1
  ) || echo Failed to kill pid %%a -- try running as Administrator
)

for /f "tokens=5" %%a in ('netstat -ano 2^>nul ^| findstr :3000 ^| findstr LISTENING') do (
  taskkill /F /PID %%a >nul 2>&1 && (
    echo Killed Web pid %%a (port 3000)
    set FOUND=1
  ) || echo Failed to kill pid %%a -- try running as Administrator
)

if %FOUND%==0 echo Nothing listening on 3000 or 4000.

endlocal
