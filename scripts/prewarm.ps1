# prewarm.ps1
# Simulates a baseline warm-up load to prepare JIT and DB connections before extreme scaling

param (
    [string]$BaseUrl = "http://localhost:8081",
    [string]$TenantId = "tenant-prewarm"
)

Write-Host "Starting Pre-Warming Simulation..."

# 1. Warm JVM and DB pools via 1,000 background task submissions
Write-Host "Warming JVM and DB connection pools (submitting 1000 tasks)..."
$payload = @{
    type = "email_send"
    queue = "background"
    payload = @{
        to = "prewarm@example.com"
        subject = "Warmup"
    }
} | ConvertTo-Json

for ($i = 0; $i -lt 1000; $i++) {
    Invoke-RestMethod -Uri "$BaseUrl/api/v1/tasks" -Method Post -Body $payload -ContentType "application/json" -Headers @{ "X-Tenant-ID" = $TenantId } -ErrorAction SilentlyContinue | Out-Null
    if ($i % 100 -eq 0) { Write-Host "  ...$i tasks submitted" }
}

# 2. Warm SSE fan-out
Write-Host "Warming SSE Fan-Out paths..."
for ($i = 0; $i -lt 10; $i++) {
    # Send a few requests to SSE endpoint, just dropping connection immediately to initialize WebFlux paths
    Invoke-WebRequest -Uri "$BaseUrl/api/v1/events/stream" -Method Get -Headers @{ "X-Tenant-ID" = $TenantId } -TimeoutSec 1 -ErrorAction SilentlyContinue | Out-Null
}

Write-Host "Pre-Warming Complete!"
