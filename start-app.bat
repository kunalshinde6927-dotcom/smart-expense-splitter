@echo off
title SplitSmart Server
cd /d "%~dp0"
echo ======================================================
echo   ⚡ SplitSmart - Group Expense Splitter
echo ======================================================
echo   Running outside of Antigravity IDE.
echo   Closing Antigravity will NOT stop this server!
echo ======================================================
echo.
node serve.js
pause
