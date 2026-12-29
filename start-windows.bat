@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Please install Node.js first: https://nodejs.org  ^(choose the LTS version^)
  pause
  exit /b 1
)
if not exist .env copy .env.example .env >nul
if not exist node_modules (
  echo First start: installing. This takes a few minutes.
  call npm ci
  if errorlevel 1 goto failed
)
if not exist server\web\driver\index.html (
  echo Building the apps. This takes about a minute.
  call npm run build
  if errorlevel 1 goto failed
)
start "" cmd /c "timeout /t 4 >nul & start http://localhost:4000 & start http://localhost:4000/driver & start http://localhost:4000/admin/"
call npm start
pause
exit /b 0
:failed
echo.
echo Something went wrong. Please copy the text above and send it for help.
pause
exit /b 1
