@echo off
title VCRT local test server
cd /d "%~dp0"
echo.
echo  VCRT website and QA Practice Lab - local test
echo  ---------------------------------------------
echo.
if not exist package.json goto notextracted
where node >nul 2>nul
if errorlevel 1 goto nonode
for /f "tokens=1 delims=." %%a in ('node -v') do set NODEV=%%a
set NODEMAJOR=%NODEV:~1%
if %NODEMAJOR% LSS 22 goto oldnode
if exist node_modules goto run
echo  First run: installing the tools needed. This takes a minute or two.
echo  Please wait and keep this window open...
echo.
call npm install
if errorlevel 1 goto installfail

:run
echo.
echo  Starting the site. Keep this window open while you test.
echo.
echo    Main website    : http://localhost:8788/
echo    QA Practice Lab : http://localhost:8788/practice/
echo    Admin page      : http://localhost:8788/admin/
echo    Admin key       : local-admin-key-12345
echo.
echo  Press Ctrl+C in this window to stop the server.
echo.
start "" cmd /c "ping -n 14 127.0.0.1 >nul & start http://localhost:8788/practice/"
call npm run dev
echo.
echo  The server has stopped. If you saw an error message above, send it to your developer.
echo.
pause
exit /b 0

:notextracted
echo  This file cannot find the project files next to it.
echo  Please right-click the downloaded zip file, choose Extract All,
echo  and then double-click START-TEST-SERVER.bat inside the extracted folder.
echo  Do not run it from inside the zip.
echo.
pause
exit /b 1

:nonode
echo  Node.js was not found on this computer.
echo  Install the LTS version from https://nodejs.org/ then close this window
echo  and double-click START-TEST-SERVER.bat again.
echo.
pause
exit /b 1

:oldnode
echo  Your Node.js is version %NODEMAJOR%. This project needs version 22 or newer.
echo  Install the current LTS version from https://nodejs.org/ then close this window
echo  and double-click START-TEST-SERVER.bat again.
echo.
pause
exit /b 1

:installfail
echo.
echo  The installation did not finish. Check your internet connection,
echo  then run this file again. If it fails again, send the error shown above to your developer.
echo.
pause
exit /b 1
