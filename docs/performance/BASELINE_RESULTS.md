# Baseline Performance Results

**Phase:** A — Baseline Verification  
**Date:** 2026-07-14  
**Environment:** See [BASELINE_ENVIRONMENT.md](BASELINE_ENVIRONMENT.md)

---

## Purpose

This document records the **pre-hyperscale baseline** performance of the platform before any Phase B or later optimisations are applied. All numbers here serve as the **comparison point** for future improvements.

---

## Test Commands

```powershell
# Prerequisites: docker compose up -d, security disabled, seed data created

# 1. API Read Baseline (10 VUs, 50s)
k6 run tests/performance/baseline/api-read-baseline.js `
    -e BASE_URL=http://localhost:8081 `
    -e NAMESPACE_ID=<uuid>

# 2. Task Submission Baseline (10 VUs, 60s)
k6 run tests/performance/baseline/task-submission-baseline.js `
    -e BASE_URL=http://localhost:8081 `
    -e NAMESPACE_ID=<uuid> `
    -e TASK_ID=<uuid>

# 3. Execution Status Polling Baseline (10 VUs, 50s)
k6 run tests/performance/baseline/execution-status-baseline.js `
    -e BASE_URL=http://localhost:8081 `
    -e NAMESPACE_ID=<uuid>
```

---

## Test Environment at Time of Run

| Parameter | Value |
|-----------|-------|
| Machine | AMD Ryzen 5 5600H, 15.34 GB RAM |
| Docker Memory | Docker Desktop default |
| k6 Location | Same host as services |
| Security | Disabled (`SECURITY_ENABLED=false`) |
| Worker replicas | 1 (local dev) |
| Task duration profile | hello-task (~100 ms), progress-task (~5 s) |
| Git commit | _(populate with `git rev-parse HEAD` at run time)_ |

---

## Results

> [!IMPORTANT]
> These results are **to be populated after running the k6 baseline suite** against the running stack.  
> The template below shows the metrics to capture for each test.

### API Read Baseline

| Metric | Value |
|--------|-------|
| Test duration | 50 s |
| Virtual users | 10 |
| Total requests | _TBD_ |
| Requests/sec | _TBD_ |
| p50 latency | _TBD_ ms |
| p95 latency | _TBD_ ms |
| p99 latency | _TBD_ ms |
| Max latency | _TBD_ ms |
| HTTP error rate | _TBD_ % |

### Task Submission Baseline

| Metric | Value |
|--------|-------|
| Test duration | 60 s |
| Virtual users | 10 |
| Total submissions | _TBD_ |
| Submissions/sec | _TBD_ |
| p50 latency | _TBD_ ms |
| p95 latency | _TBD_ ms |
| p99 latency | _TBD_ ms |
| Max latency | _TBD_ ms |
| HTTP error rate | _TBD_ % |

### Execution Status Polling Baseline

| Metric | Value |
|--------|-------|
| Test duration | 50 s |
| Virtual users | 10 |
| Total requests | _TBD_ |
| p50 latency | _TBD_ ms |
| p95 latency | _TBD_ ms |
| p99 latency | _TBD_ ms |
| HTTP error rate | _TBD_ % |

---

## Infrastructure Metrics

> Collect these from Prometheus / Docker stats during the test run.

| Metric | Value |
|--------|-------|
| PostgreSQL active connections | _TBD_ |
| PostgreSQL query latency (avg) | _TBD_ ms |
| RabbitMQ queue depth (peak) | _TBD_ |
| Redis memory used | _TBD_ MB |
| JVM heap used (peak) | _TBD_ MB |
| JVM GC pause (max) | _TBD_ ms |
| Worker active slot utilisation | _TBD_ % |
| Task start delay (dispatch→claim) | _TBD_ ms |
| Execution completion rate | _TBD_ exec/min |

---

## Bottlenecks Observed

_To be filled in after running the baseline suite._

Likely candidates based on architecture review:
1. **Single-thread PostgreSQL write path** for outbox events on high submission rates
2. **Quartz thread pool** (5 threads) may become a bottleneck for many concurrent schedules
3. **JVM heap** under default Spring Boot sizing with 96 RabbitMQ listeners

---

## Confidence Limits

- Results from a **single local machine** running all services simultaneously
- k6 VU thread competes with service CPU on the same host
- Numbers should be treated as **relative comparison points only**
- Not valid for extrapolation to production-scale cluster claims

---

## Conclusions

_To be filled in after baseline run._

---

## Status

```
BASELINE_PARTIAL
```

The test scripts are ready and the environment is documented.  
Results will be recorded here after running the k6 suite against the live stack.  
Update status to `BASELINE_ESTABLISHED` once all three scripts have been run and results recorded.
