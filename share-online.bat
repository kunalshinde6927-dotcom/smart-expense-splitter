@echo off
title SplitSmart - Public Online Link
cd /d "%~dp0"
echo ======================================================
echo   ⚡ SplitSmart - Creating Public Internet Link...
echo ======================================================
echo   This generates a secure HTTPS link that anyone 
echo   across the world can open on their mobile phone or PC.
echo ======================================================
echo.
npx -y localtunnel --port 3000
pause
