# start-platform.ps1
Write-Host "Starting Cloud-Native Task Orchestration Platform..." -ForegroundColor Cyan
Write-Host "This will build and start all containers including worker agents and both frontends."

docker compose --profile single-cell up -d --build
if ($LASTEXITCODE -ne 0) {
    Write-Error "Docker Compose startup failed."
    exit $LASTEXITCODE
}

Write-Host ""
Write-Host "Platform Started Successfully!" -ForegroundColor Green
Write-Host ""
Write-Host "E-Commerce Frontend:        http://localhost:5174"
Write-Host "Operations Command Center:  http://localhost:5173"
Write-Host "E-Commerce Backend:         http://localhost:3001"
Write-Host "Control Plane API:          http://localhost:8081"
Write-Host "Keycloak Admin Console:     http://localhost:8180 (admin/admin)"
Write-Host "MinIO Object Storage:       http://localhost:9001 (minioadmin/minioadmin)"
Write-Host "RabbitMQ Management:        http://localhost:15672 (guest/guest)"
Write-Host ""
Write-Host "To view real-time operations, navigate to:"
Write-Host "http://localhost:5173/operations/command-center" -ForegroundColor Yellow
Write-Host ""
