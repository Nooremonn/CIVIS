$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

Write-Host "Starting backend..."
Start-Process powershell -ArgumentList "-NoExit","-Command","cd '$root\backend'; npm run dev"

Write-Host "Starting AI service..."
Start-Process powershell -ArgumentList "-NoExit","-Command","cd '$root\ai-service'; if (Test-Path .venv\Scripts\Activate.ps1) { . .venv\Scripts\Activate.ps1 }; uvicorn main:app --host 0.0.0.0 --port 8001"

Write-Host "Starting dashboard..."
Start-Process powershell -ArgumentList "-NoExit","-Command","cd '$root\civis-dashboard'; node serve.cjs"

Write-Host "Starting Expo (QR code will appear below)..."
Set-Location "$root\mobile-frontend"
npx expo start --port 8081 --host lan
