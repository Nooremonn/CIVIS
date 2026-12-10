@echo off
rem One-click start. Runs run-all.ps1 without PowerShell script-policy errors.
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0run-all.ps1"
if errorlevel 1 pause
