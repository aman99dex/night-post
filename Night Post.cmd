@echo off
title Night Post
cd /d "%~dp0"
where node >nul 2>nul || (echo Night Post needs Node, version 22.18 or newer: https://nodejs.org & pause & exit /b 1)
call npm install --prefer-offline --no-audit --no-fund --loglevel=error || (pause & exit /b 1)
node workshop/open.ts || pause
