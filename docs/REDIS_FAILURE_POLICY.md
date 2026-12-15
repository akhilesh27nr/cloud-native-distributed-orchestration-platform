# Redis Failure Policy

Redis is critical infrastructure for caching, rate limiting, and live events, but it is **not** the source of truth for execution state. The platform must be resilient to Redis outages.

## Required Behaviour

| Operation | Redis outage behaviour |
|---|---|
| New submission | Fail closed or throttle when quota cannot be verified safely |
| Read-only dashboard summary | Serve stale cache or fall back to bounded PostgreSQL query |
| Worker heartbeat | Must continue through durable worker mechanism |
| Quota enforcement | Fallback to PostgreSQL or temporary circuit break to prevent system overload |
| Live event streams | Disconnect gracefully; clients must fall back to REST polling |

## TTL Strategy
- **Rate limits:** 1-60 seconds.
- **Quota window trackers:** 1-60 minutes.
- **Short-lived caches:** 5-15 minutes.
- **Live event streams (bounded):** Max len 1000, max age 1 hour.

No key may be unbounded without retention.
