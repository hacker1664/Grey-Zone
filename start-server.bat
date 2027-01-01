@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
title Grey Zone Server
echo ==============================
echo  Grey Zone - Co-op Server
echo ==============================
echo.
if exist "%~dp0node\node.exe" goto uselocal
where node >nul 2>nul
if %errorlevel%==0 goto usenode
echo [ERROR] Node.js not found.
echo Put node.exe into the node folder, or install Node.js.
goto done

:uselocal
"%~dp0node\node.exe" server.js
goto done

:usenode
node server.js

:done
echo.
echo Server stopped. Press any key to close.
pause >nul
