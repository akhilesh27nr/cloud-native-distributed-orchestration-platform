# Performance Testing Harness

This directory contains k6 load testing scripts for validating the platform's performance at scale.

## Running Tests

To run a test, install [k6](https://k6.io/) and execute:

```bash
k6 run submissions/task-submission.js
```

## Profiles

You can control test load via environment variables:

```bash
# Local regression profile
VUS=5 DURATION=30s k6 run submissions/task-submission.js

# Stress profile
VUS=50 DURATION=5m k6 run submissions/task-submission.js
```

## Available Scripts

- `api/api-read.js`: Baseline API read throughput
- `submissions/task-submission.js`: Single task submission
- `submissions/bulk-submission.js`: High-throughput bulk submission
- `quotas/tenant-rate-limit.js`: Validate 429 responses under load
- `quotas/tenant-quota.js`: Validate max active execution quotas
- `sse/sse-connections.js`: Validates 10k+ concurrent SSE connections
- `sse/sse-reconnect.js`: Reconnect storms
- `workers/worker-throughput.js`: Agent polling and claim rate
- `queues/queue-backlog.js`: Scale out under deep queue backlog
- `retries/retry-storm.js`: Induce intentional failure to test backoff bounds
