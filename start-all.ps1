Write-Host "Starting Cloud-Native Task Orchestration Environment..." -ForegroundColor Cyan

# 0. Install shared Java modules once so sub-modules run standalone
Write-Host "Building & installing shared Java modules..." -ForegroundColor Yellow
Push-Location "$PSScriptRoot\backend"
.\mvnw.cmd install -DskipTests -q
if ($LASTEXITCODE -ne 0) {
    Pop-Location
    Write-Error "Maven install failed. Fix build errors before starting."
    exit 1
}
Pop-Location

# 1. Start Infrastructure via Docker Compose
Write-Host "Starting Docker Infrastructure (Postgres:5434, RabbitMQ:5672, Redis:6379, MinIO:9000, Keycloak:8180)..." -ForegroundColor Yellow
docker compose up -d postgres rabbitmq redis minio keycloak

Write-Host "Waiting for infrastructure health..." -ForegroundColor Yellow
for ($i = 0; $i -lt 30; $i++) {
    $kcOk = try { (Invoke-WebRequest -Uri "http://localhost:8180/realms/platform-realm/.well-known/openid-configuration" -UseBasicParsing -TimeoutSec 2).StatusCode -eq 200 } catch { $false }
    if ($kcOk) { break }
    Start-Sleep -Seconds 2
}

# 2. Start Java Control Plane
Write-Host "Starting Control Plane (8081)..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\backend\control-plane'; ..\mvnw.cmd spring-boot:run -DskipTests" -WindowStyle Normal

Write-Host "Waiting for Control Plane on http://localhost:8081/actuator/health..." -ForegroundColor Yellow
for ($i = 0; $i -lt 45; $i++) {
    $cpOk = try { (Invoke-WebRequest -Uri "http://localhost:8081/actuator/health" -UseBasicParsing -TimeoutSec 2).StatusCode -eq 200 } catch { $false }
    if ($cpOk) { break }
    Start-Sleep -Seconds 2
}

# 3. Provision ShopSphere workflow definitions in Control Plane
Write-Host "Provisioning ShopSphere workflow definitions..." -ForegroundColor Yellow
Push-Location "$PSScriptRoot\ecommerce-app\backend"
if (-not (Test-Path "node_modules")) { npm install --silent }
node setup-orchestrator-v2.js
Pop-Location

# 4. Start Java Worker Agent & Edge Services
Write-Host "Starting Worker Agent (8082), Cell Router (8083), and Global Aggregator (8084)..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\backend\worker-agent'; ..\mvnw.cmd spring-boot:run -DskipTests" -WindowStyle Normal
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\backend\cell-router'; ..\mvnw.cmd spring-boot:run -DskipTests" -WindowStyle Normal
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\backend\global-dashboard-aggregator'; ..\mvnw.cmd spring-boot:run -DskipTests" -WindowStyle Normal

# 5. Start ShopSphere Node.js Backend & Frontend
Write-Host "Starting ShopSphere Backend (3001) & Frontend (5174)..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\ecommerce-app\backend'; npm run dev" -WindowStyle Normal
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\ecommerce-app\frontend'; if (-not (Test-Path 'node_modules')) { npm install }; npm run dev" -WindowStyle Normal

# 6. Start Operations Dashboard Frontend
Write-Host "Starting Operations Dashboard Frontend (5173)..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PSScriptRoot\frontend'; if (-not (Test-Path 'node_modules')) { npm install }; npm run dev" -WindowStyle Normal

Write-Host "All services have been launched in separate windows!" -ForegroundColor Green
Write-Host "Operations Dashboard: http://localhost:5173 | ShopSphere Store: http://localhost:5174 | Keycloak: http://localhost:8180" -ForegroundColor Cyan
