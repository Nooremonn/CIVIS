# CIVIS one-command launcher
# Starts the backend (5000), the AI service (8001), the dashboard (5700) and Expo (8081).
# It checks every part and prints OK / NOT WORKING at the end.

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

function Stop-Port {
    param([int]$Port)
    $conns = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
    if ($conns) {
        Write-Host "Port $Port is busy. Stopping the old program..." -ForegroundColor Yellow
        $conns | Select-Object -ExpandProperty OwningProcess -Unique | ForEach-Object {
            Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue
        }
        Start-Sleep -Seconds 2
    }
}

function Wait-Health {
    param([string]$Url, [int]$Seconds)
    for ($i = 0; $i -lt $Seconds; $i++) {
        try {
            $r = Invoke-WebRequest $Url -UseBasicParsing -TimeoutSec 2
            if ($r.StatusCode -eq 200) { return $true }
        } catch { }
        Start-Sleep -Seconds 1
    }
    return $false
}

Write-Host ""
Write-Host "=== CIVIS launcher ===" -ForegroundColor Cyan

# 1. Clear the ports so old copies do not block the new ones
foreach ($p in 5000, 8001, 8081, 5700) { Stop-Port $p }

# 2. Backend packages
if (-not (Test-Path "$root\backend\node_modules")) {
    Write-Host "Installing backend packages (one time)..."
    Push-Location "$root\backend"
    npm install
    Pop-Location
}

# 3. Frontend packages
if (-not (Test-Path "$root\mobile-frontend\node_modules")) {
    Write-Host "Installing app packages (one time)..."
    Push-Location "$root\mobile-frontend"
    npm install
    Pop-Location
}

# 4. Find a Python that already has the AI packages (fastapi, uvicorn, ultralytics)
$pyExe = $null
$pyArgs = @()
$tries = @(
    @{ exe = "$root\ai-service\.venv\Scripts\python.exe"; args = @() },
    @{ exe = "python"; args = @() },
    @{ exe = "py"; args = @("-3.11") },
    @{ exe = "py"; args = @() }
)
foreach ($t in $tries) {
    $isPath = $t.exe -like "*\*"
    if ($isPath -and -not (Test-Path $t.exe)) { continue }
    if (-not $isPath -and -not (Get-Command $t.exe -ErrorAction SilentlyContinue)) { continue }
    & $t.exe @($t.args + @("-c", "import fastapi, uvicorn, ultralytics")) 2>$null
    if ($LASTEXITCODE -eq 0) {
        $pyExe = $t.exe
        $pyArgs = $t.args
        break
    }
}

# 5. If no Python has them, install them into ai-service\.venv (one time, needs internet)
if (-not $pyExe) {
    $venvPy = "$root\ai-service\.venv\Scripts\python.exe"
    Write-Host "The AI packages are missing. Installing them now (one time, can take several minutes)..." -ForegroundColor Yellow
    if (-not (Test-Path $venvPy)) {
        if (Get-Command py -ErrorAction SilentlyContinue) { py -3.11 -m venv "$root\ai-service\.venv" }
        else { python -m venv "$root\ai-service\.venv" }
    }
    & $venvPy -m pip install --upgrade pip
    & $venvPy -m pip install -r "$root\ai-service\requirements.txt"
    if (-not (Test-Path $venvPy)) {
        Write-Host "Could not install Python. Install Python 3.11 from python.org, then run this again." -ForegroundColor Red
        Read-Host "Press Enter to close"
        exit 1
    }
    $pyExe = $venvPy
    $pyArgs = @()
}

# 6. Backend .env: add the token key if it is missing (password reset needs it)
$envFile = "$root\backend\.env"
if (-not (Test-Path $envFile)) {
    Copy-Item "$root\backend\.env.example" $envFile
    Write-Host "Created backend\.env from backend\.env.example"
}
if (-not (Select-String -Path $envFile -Pattern '^JWT_SECRET=.+' -Quiet)) {
    Add-Content $envFile "JWT_SECRET=civis-dev-secret-change-me-9f3a7c1b5e"
    Write-Host "Added JWT_SECRET to backend\.env"
}

# 7. Start the three services, each in its own window
Write-Host "Starting backend (port 5000)..."
Start-Process -FilePath "cmd.exe" -ArgumentList "/k npm run dev" -WorkingDirectory "$root\backend"

Write-Host "Starting AI service (port 8001)..."
$aiLine = '"' + $pyExe + '" ' + (($pyArgs + @("-m", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8001")) -join ' ')
Start-Process -FilePath "cmd.exe" -ArgumentList "/k $aiLine" -WorkingDirectory "$root\ai-service"

Write-Host "Starting dashboard (port 5700)..."
Start-Process -FilePath "cmd.exe" -ArgumentList "/k node serve.cjs" -WorkingDirectory "$root\civis-dashboard"

# 8. Check that the backend and the AI service answer
Write-Host "Waiting for the backend and the AI service..."
$apiOk = Wait-Health "http://127.0.0.1:5000/health" 40
$aiOk = Wait-Health "http://127.0.0.1:8001/health" 90

$ip = (Get-NetIPConfiguration |
    Where-Object { $_.IPv4DefaultGateway -ne $null -and $_.NetAdapter.Status -eq "Up" } |
    Select-Object -First 1).IPv4Address.IPAddress
if (-not $ip) { $ip = "127.0.0.1" }

Write-Host ""
if ($apiOk) { Write-Host "Backend:    OK   http://${ip}:5000/health" -ForegroundColor Green }
else { Write-Host "Backend:    NOT WORKING - read the window that runs npm run dev" -ForegroundColor Red }

if ($aiOk) { Write-Host "AI service: OK   http://${ip}:8001/health" -ForegroundColor Green }
else { Write-Host "AI service: NOT WORKING - read the window that runs uvicorn" -ForegroundColor Red }

Write-Host "Dashboard:  http://${ip}:5700" -ForegroundColor Green
Write-Host ""

if ($apiOk -and $aiOk) {
    Write-Host "All parts are running. Open http://${ip}:5000/health on your phone to test." -ForegroundColor Green
} else {
    Write-Host "One part did not start. Read the red line above and the window it names." -ForegroundColor Yellow
}
Write-Host ""

# 9. Start Expo in this window (the QR code appears below)
Write-Host "Starting Expo (the QR code appears below)..." -ForegroundColor Cyan
Set-Location "$root\mobile-frontend"
$env:EXPO_NO_TELEMETRY = "1"
npx expo start --port 8081 --host lan
