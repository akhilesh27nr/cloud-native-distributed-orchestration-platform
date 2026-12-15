#!/usr/bin/env pwsh
<#
.SYNOPSIS
    Smoke-tests the local Docker Compose development stack.

.DESCRIPTION
    Starts services, waits for health checks, then exercises
    the minimum required Platform smoke-test flow:
      1. Control-plane /actuator/health
      2. Namespace creation
      3. Task definition + version creation
      4. Task execution (trigger)
      5. Workers API reachable
      6. Dashboard summary reachable

    Results are written to docs/performance/SMOKE_TEST_RESULTS.md

.EXAMPLE
    .\scripts\smoke-test.ps1 -BaseUrl http://localhost:8081

.PARAMETER BaseUrl
    Control-plane API base URL. Defaults to http://localhost:8081.

.PARAMETER SkipDockerUp
    Set this flag to skip docker compose up (useful when stack is already running).
#>

param(
    [string]$BaseUrl       = "http://localhost:8081",
    [switch]$SkipDockerUp  = $false
)

Set-StrictMode -Off
$ErrorActionPreference = "Continue"

$API_V1  = "$BaseUrl/api/v1"
$RESULTS = @()
$PASS    = 0
$FAIL    = 0

function Write-Result([string]$Name, [bool]$Ok, [string]$Detail = "") {
    $icon   = if ($Ok) { "PASS" } else { "FAIL" }
    $color  = if ($Ok) { "Green" } else { "Red" }
    $detailPart = if ($Detail) { " -- $Detail" } else { "" }
    Write-Host "  [$icon] $Name$detailPart" -ForegroundColor $color
    $script:RESULTS += [PSCustomObject]@{ Step = $Name; Result = $icon; Detail = $Detail }
    if ($Ok) { $script:PASS++ } else { $script:FAIL++ }
}

function Invoke-Api([string]$Method, [string]$Uri, [string]$Body = $null) {
    $params = @{
        Uri             = $Uri
        Method          = $Method
        ContentType     = "application/json"
        UseBasicParsing = $true
        ErrorAction     = "SilentlyContinue"
    }
    if ($Body) { $params.Body = $Body }
    try { Invoke-RestMethod @params } catch { $null }
}

# ─── 0. Docker Compose Up ────────────────────────────────────────────
if (-not $SkipDockerUp) {
    Write-Host "`n[Step 0] Starting Docker Compose stack..." -ForegroundColor Cyan
    docker compose up -d 2>&1 | Out-Null

    Write-Host "  Waiting 20s for services to initialise..."
    Start-Sleep -Seconds 20
}

# ─── 1. Control-plane health ─────────────────────────────────────────
Write-Host "`n[Step 1] Control-plane health check..." -ForegroundColor Cyan
$health = Invoke-Api "GET" "$BaseUrl/actuator/health"
Write-Result "Actuator /health" ($health -ne $null -and $health.status -eq "UP") ($health.status)

# ─── 2. Create namespace ─────────────────────────────────────────────
Write-Host "`n[Step 2] Create namespace..." -ForegroundColor Cyan
$nsBody  = '{"key":"smoke-ns","name":"Smoke Test Namespace","description":"Local smoke test"}'
$nsRes   = Invoke-Api "POST" "$API_V1/namespaces" $nsBody
$nsId    = if ($nsRes.id) { $nsRes.id } else {
    # may already exist
    $list = Invoke-Api "GET" "$API_V1/namespaces"
    ($list | Where-Object { $_.key -eq "smoke-ns" } | Select-Object -First 1).id
}
Write-Result "Create namespace" ($nsId -ne $null) "nsId=$nsId"

# ─── 3. Create task definition ───────────────────────────────────────
Write-Host "`n[Step 3] Create task definition..." -ForegroundColor Cyan
$taskBody = '{"taskKey":"hello-task","name":"Hello Task","description":"Smoke test task"}'
$taskRes  = Invoke-Api "POST" "$API_V1/tasks?namespaceId=$nsId" $taskBody
$taskId   = $taskRes.id
if (-not $taskId) {
    $taskList = Invoke-Api "GET" "$API_V1/tasks?namespaceId=$nsId&size=100"
    $taskItems = if ($taskList.items) { $taskList.items } else { $taskList.content }
    $taskId   = ($taskItems | Where-Object { $_.taskKey -eq "hello-task" } | Select-Object -First 1).id
}
Write-Result "Create task definition" ($taskId -ne $null) "taskId=$taskId"

# ─── 4. Publish task version ─────────────────────────────────────────
Write-Host "`n[Step 4] Publish task version..." -ForegroundColor Cyan
$verBody = '{"executionType":"JAVA_HANDLER","handlerKey":"hello-task","queueKey":"default","timeoutSeconds":60,"maxRetries":3}'
$verRes  = Invoke-Api "POST" "$API_V1/tasks/$taskId/versions" $verBody
Write-Result "Publish task version" ($verRes.id -ne $null -or $verRes.versionNumber -ne $null) "v$($verRes.versionNumber)"

# ─── 5. Trigger task execution ───────────────────────────────────────
Write-Host "`n[Step 5] Trigger task execution..." -ForegroundColor Cyan
$trigBody = '{"input":"{\"source\":\"smoke-test\"}"}'
$trigRes  = Invoke-Api "POST" "$API_V1/tasks/$taskId/executions" $trigBody
$execId   = $trigRes.executionId
Write-Result "Trigger task execution" ($execId -ne $null) "execId=$execId"

# ─── 6. Workers API ──────────────────────────────────────────────────
Write-Host "`n[Step 6] Workers API..." -ForegroundColor Cyan
$workers = Invoke-Api "GET" "$API_V1/workers"
$workerCount = if ($workers -and $workers.items) { $workers.items.Count } elseif ($workers) { $workers.Count } else { 0 }
Write-Result "Workers API reachable" ($workers -ne $null) "count=$workerCount"

# ─── 7. Dashboard summary ────────────────────────────────────────────
Write-Host "`n[Step 7] Dashboard summary..." -ForegroundColor Cyan
$dash = Invoke-Api "GET" "$API_V1/dashboard/summary?namespaceId=$nsId"
Write-Result "Dashboard summary reachable" ($dash -ne $null) "totalTasks=$($dash.totalTasksCount)"

# ─── Summary ─────────────────────────────────────────────────────────
Write-Host "`n═══════════════════════════════════════" -ForegroundColor Cyan
Write-Host " Smoke Test Summary: $PASS passed, $FAIL failed" -ForegroundColor $(if ($FAIL -eq 0) { "Green" } else { "Yellow" })
Write-Host "═══════════════════════════════════════" -ForegroundColor Cyan

# Write results
$date     = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
$mdLines  = @(
    "# Smoke Test Results",
    "",
    "**Date:** $date",
    "**Base URL:** $BaseUrl",
    "",
    "| Step | Result | Detail |",
    "|------|--------|--------|"
)
foreach ($r in $RESULTS) {
    $mdLines += "| $($r.Step) | $($r.Result) | $($r.Detail) |"
}
$mdLines += ""
$status = if ($FAIL -eq 0) { "## Status: ALL_PASSED" } else { "## Status: ${FAIL}_FAILED" }
$mdLines += $status

$mdLines | Set-Content "docs\performance\SMOKE_TEST_RESULTS.md" -Encoding UTF8
Write-Host "`nResults written to docs/performance/SMOKE_TEST_RESULTS.md"

exit $FAIL
