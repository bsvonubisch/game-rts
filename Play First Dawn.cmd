@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Please install Node.js 20 or later, then open this launcher again.
  pause
  exit /b 1
)
echo First Dawn is starting. Keep this window open while you play.
if not exist dist\index.html (
  if not exist node_modules call npm ci
  call npm run build
  if errorlevel 1 (
    echo The build failed. See the messages above.
    pause
    exit /b 1
  )
)
echo Open http://127.0.0.1:4173 in your browser.
echo Press Ctrl+C here to stop the server.
node scripts/serve.mjs
pause
