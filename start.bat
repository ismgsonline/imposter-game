@echo off
rem Double-click to run Funshi on this computer at http://localhost:3000
cd /d "%~dp0"
where node >/dev/null 2>/dev/null || (echo Node.js is not installed. Get the LTS version from https://nodejs.org and run this again. & pause & exit /b)
if not exist node_modules call npm install
start "" cmd /c "timeout /t 3 >/dev/null & start http://localhost:3000"
npm start
pause
