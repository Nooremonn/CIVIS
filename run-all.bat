@echo off
cd /d "%~dp0"

echo Starting backend...
start "CIVIS Backend" cmd /k "cd /d %~dp0backend && npm run dev"

echo Starting AI service...
start "CIVIS AI" cmd /k "cd /d %~dp0ai-service && call .venv\Scripts\activate.bat && uvicorn main:app --host 0.0.0.0 --port 8001"

echo Starting dashboard...
start "CIVIS Dashboard" cmd /k "cd /d %~dp0civis-dashboard && node serve.cjs"

echo Starting Expo (QR code will appear below)...
cd /d "%~dp0mobile-frontend"
npx expo start --port 8081 --host lan
