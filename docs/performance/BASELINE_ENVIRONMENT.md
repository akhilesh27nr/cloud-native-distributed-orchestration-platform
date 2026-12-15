# Baseline Environment

**Purpose:** Documents the exact hardware and software environment used for Phase A baseline measurements. All performance comparisons must reference this document to be valid.

---

## Capture Date

2026-07-14

## Git Commit

Run `git rev-parse HEAD` at time of benchmark to record the exact commit.

---

## Host Hardware

| Property | Value |
|----------|-------|
| Operating System | Microsoft Windows 11 Home Single Language |
| CPU Model | AMD Ryzen 5 5600H with Radeon Graphics |
| Logical CPU Count | 12 (6 cores × 2 threads) |
| Physical Memory | 15.34 GB |

---

## Docker Environment

| Property | Value |
|----------|-------|
| Docker Engine | 29.2.1 |
| Docker Compose | v5.0.2 |
| Container Runtime | containerd v1.18.0 |
| Docker Desktop Memory Limit | ≥8 GB recommended (set in Docker Desktop → Resources) |
| Docker Desktop CPU Limit | ≥6 vCPUs recommended |

> [!NOTE]
> Docker Desktop on Windows allocates memory from WSL2. To view actual limits:  
> Docker Desktop → Settings → Resources → Advanced → Memory / CPUs

---

## Runtime Versions

| Runtime | Version |
|---------|---------|
| Java (JDK) | OpenJDK 21.0.10 (2026-01-20 LTS) |
| Maven Wrapper | 3.9.6 (via `backend/mvnw`) |
| Node.js | v24.14.0 |
| npm | 11.9.0 |
| k6 | ≥ 0.49.0 (install via `choco install k6` or from k6.io) |

---

## Database Versions (Docker)

| Service | Image | Version |
|---------|-------|---------|
| PostgreSQL | `postgres:16-alpine` | 16.x |
| RabbitMQ | `rabbitmq:3.12-management-alpine` | 3.12.x |
| Redis | `redis:7.2-alpine` | 7.2.x |
| Keycloak | `quay.io/keycloak/keycloak:24.0.1` | 24.0.1 |
| MinIO | `minio/minio:RELEASE.2024-01-28T22-35-50Z` | Jan 2024 |

---

## Control-Plane Configuration (Baseline)

| Setting | Value |
|---------|-------|
| Server port | 8081 |
| PostgreSQL connection pool | max=10, min-idle=2 |
| Hikari connection timeout | 20,000 ms |
| RabbitMQ publisher confirms | correlated |
| RabbitMQ template retries | 3 × exponential (1s→10s) |
| Outbox scan interval | 1,000 ms |
| Lease duration | 30 s |
| Reaper interval | 10,000 ms |
| Queue shards | 32 |
| Queue priorities | 3 (default, high, low) |
| Total RabbitMQ queues | 96 sharded + 1 DLQ |
| Quartz thread pool | 5 threads |
| Quartz clustering | enabled (JDBC store) |
| Dashboard refresh | 10,000 ms |
| Security | configurable (`SECURITY_ENABLED`) |

---

## Worker Agent Configuration (Baseline)

| Setting | Value |
|---------|-------|
| Max concurrency | 5 (default) |
| Heartbeat interval | 10,000 ms |
| Lease renewal | every 10 s |
| Log flush interval | every 2 s |
| Supported task types | hello-task, progress-task, failure-task, flaky-task, slow-task, timeout-task, artifact-task, cpu-demo-task, file-processing-task, notification-simulation-task |

---

## Test Environment Constraints

> [!IMPORTANT]
> These benchmarks are **local single-machine measurements** only.
> They cannot be extrapolated to production cluster scale without hardware evidence.

- All services run in the **same Docker network** on a single host.
- k6 runs **on the same machine** as the services (adds CPU competition).
- PostgreSQL, RabbitMQ, Redis all share **Docker memory limits**.
- No network latency between components (all localhost).
- Windows WSL2 networking adds ~1–2 ms overhead vs bare-metal Linux.

**Scale classification:**
```
ARCHITECTURE_READY
LOCALLY_VALIDATED
UNVERIFIED_AT_TARGET_SCALE
```

---

## How to Reproduce This Environment

```powershell
# 1. Start the stack
docker compose up -d

# 2. Verify all services healthy
docker compose ps

# 3. Seed test data
node -e "console.log('Use k6 run tests/performance/scripts/setup-seed-data.js')"
k6 run tests/performance/scripts/setup-seed-data.js -e BASE_URL=http://localhost:8081

# 4. Run baseline suite
k6 run tests/performance/baseline/api-read-baseline.js -e BASE_URL=http://localhost:8081
k6 run tests/performance/baseline/task-submission-baseline.js -e BASE_URL=http://localhost:8081 -e TASK_ID=<uuid>
k6 run tests/performance/baseline/execution-status-baseline.js -e BASE_URL=http://localhost:8081 -e NAMESPACE_ID=<uuid>
```

---

## Notes on Comparing Future Results

1. Always re-run baseline after major hardware/config changes.
2. Record Docker memory allocated at time of each test run.
3. Record number of active worker replicas.
4. Do not compare numbers from different machines without documenting the difference.
5. Use Git commit SHA as the primary version identifier, not timestamps.
