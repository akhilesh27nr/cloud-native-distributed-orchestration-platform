# Baseline k6 Test Suite

This folder contains the **Phase A Baseline** k6 scripts.  
They measure the platform's raw performance **before** any hyperscale changes.  
All thresholds are set as warnings, not certifications.

## Prerequisites

- k6 v0.49+ installed (`brew install k6` / `choco install k6`)
- Control-plane running at `http://localhost:8081`
- Security disabled (`SECURITY_ENABLED=false`) **or** a valid Bearer token available
- Seed data created (see `../scripts/setup-seed-data.js`)

## Quick Start

```bash
# 1. Seed test data (run once)
k6 run ../scripts/setup-seed-data.js \
    -e BASE_URL=http://localhost:8081

# 2. API read baseline
k6 run api-read-baseline.js \
    -e BASE_URL=http://localhost:8081 \
    -e NAMESPACE_ID=<uuid-from-step-1>

# 3. Task submission baseline
k6 run task-submission-baseline.js \
    -e BASE_URL=http://localhost:8081 \
    -e NAMESPACE_ID=<uuid> \
    -e TASK_ID=<hello-task-uuid>

# 4. Execution status polling baseline
k6 run execution-status-baseline.js \
    -e BASE_URL=http://localhost:8081 \
    -e NAMESPACE_ID=<uuid>
```

## What Each Script Measures

| Script | Endpoint(s) | Key Metric |
|--------|-------------|------------|
| `api-read-baseline.js` | `GET /namespaces`, `GET /workers`, `GET /dashboard/summary` | p95 < 250 ms |
| `task-submission-baseline.js` | `POST /tasks/{id}/executions` | p95 < 500 ms |
| `execution-status-baseline.js` | `GET /task-executions`, `GET /task-executions/{id}`, `GET /workflow-executions` | p95 < 300 ms |

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `BASE_URL` | `http://localhost:8081` | Control-plane base URL |
| `TENANT_ID` | _(empty)_ | UUID of the tenant (set when security is enabled) |
| `NAMESPACE_ID` | _(empty)_ | UUID of the seeded namespace |
| `TASK_ID` | _(empty)_ | UUID of the hello-task definition |

## Interpreting Results

Results are **comparative only**.  
Record them in `docs/performance/BASELINE_RESULTS.md` before making any hyperscale changes.  
Do **not** use these numbers as production-scale certifications.

```
ARCHITECTURE_READY
LOCALLY_VALIDATED
UNVERIFIED_AT_TARGET_SCALE
```
