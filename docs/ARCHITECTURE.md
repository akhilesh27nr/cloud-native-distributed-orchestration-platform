# Architecture Design Document

This document outlines the architecture, data flow, sequences, and structural decisions for the **Cloud-Native Distributed Task Orchestration and Monitoring Platform**.

---

## 1. System Topology & Component Layout

```mermaid
flowchart TD
    U["Operator / Developer Browser"] --> I["Ingress / Reverse Proxy"]
    I --> F["React TypeScript Operations Dashboard"]
    I --> A["Spring Boot Control Plane API"]

    A --> P[("PostgreSQL")]
    A --> Q[("RabbitMQ")]
    A --> O[("S3-Compatible Object Storage / MinIO")]
    A --> K["Scheduler + Workflow Orchestrator"]
    A --> R["Recovery + Lease Reaper"]
    A --> E["SSE Live Event Gateway"]

    K --> P
    K --> Q
    R --> P
    R --> Q

    Q --> W1["Worker Agent 1"]
    Q --> W2["Worker Agent 2"]
    Q --> WN["Worker Agent N"]

    W1 --> T1["Approved Handler / Process / Container Task"]
    W2 --> T2["Approved Handler / Process / Container Task"]
    WN --> TN["Approved Handler / Process / Kubernetes Job"]

    W1 --> O
    W2 --> O
    WN --> O

    A --> M["Prometheus Metrics / Structured Logs"]
    W1 --> M
    W2 --> M
    WN --> M

    E --> F
```

---

## 2. Key Sequence Flows

### 2.1 Task Submission & Dispatch
1. The user submits a task run via HTTP API.
2. The Control Plane validates the request inputs against the Task Definition's JSON schema.
3. The Control Plane inserts an Execution record (`CREATED`) and an Outbox message in a single database transaction.
4. The Outbox Scanner reads the pending message and publishes it to RabbitMQ with publisher confirms.
5. The message is marked as sent.

```mermaid
sequenceDiagram
    autonumber
    actor User as Operator / API
    participant CP as Control Plane API
    participant DB as PostgreSQL
    participant OB as Outbox Scanner
    participant RMQ as RabbitMQ

    User->>CP: POST /api/v1/tasks/{id}/executions (with payload)
    Note over CP: Validate JSON Schema
    CP->>DB: Begin Transaction
    CP->>DB: Insert task_executions (Status: CREATED)
    CP->>DB: Insert outbox_messages (Payload: Dispatch Task)
    CP->>DB: Commit Transaction
    CP-->>User: Return Execution ID (Status: 202 Accepted)

    loop Every 100ms
        OB->>DB: Query unsent outbox_messages
        OB->>RMQ: Publish message (durable, persistent)
        RMQ-->>OB: Publisher Confirm (ACK)
        OB->>DB: Update outbox_messages (published = true)
    end
```

### 2.2 Worker Claim & Lease Protocol
1. Worker receives a dispatch message from RabbitMQ.
2. Worker calls `/internal/v1/task-executions/{id}/claim` on the Control Plane.
3. The Control Plane performs a Compare-and-Swap (CAS) update, setting status to `CLAIMED` and establishing a lease.
4. If the claim succeeds, the worker starts execution, transitions the state to `RUNNING`, and heartbeats periodically to renew the lease.
5. Once completed, the worker reports the result. The Control Plane releases the lease and updates the status.

```mermaid
sequenceDiagram
    autonumber
    participant W as Worker Agent
    participant CP as Control Plane API
    participant DB as PostgreSQL
    participant RMQ as RabbitMQ

    RMQ->>W: Deliver Task (Task ID)
    W->>CP: POST /internal/v1/task-executions/{id}/claim
    CP->>DB: CAS transition status to CLAIMED & set worker_id, lease_expires_at
    DB-->>CP: Success / Row Affected
    CP-->>W: Claim Approved (Payload & Configuration)
    W->>RMQ: BasicAck (manual acknowledge)
    
    W->>CP: POST /internal/v1/task-executions/{id}/started
    CP->>DB: Update status to RUNNING
    
    loop Every 10s (Lease Heartbeat)
        W->>CP: POST /internal/v1/task-executions/{id}/lease/renew
        CP->>DB: Extend lease_expires_at
    end

    W->>CP: POST /internal/v1/task-executions/{id}/completed (with artifacts metadata)
    CP->>DB: Set status to SUCCEEDED / FAILED & release lease
    CP-->>W: Acknowledge
```

### 2.3 Worker Loss & SRE Recovery
1. The Control Plane runs a scheduled recovery process (e.g., every 30s).
2. It queries for active executions whose lease expiration time is in the past.
3. It transitions the task to `LOST` and checks the task definition's retry policy.
4. If retries are remaining, a new execution attempt is queued.

```mermaid
sequenceDiagram
    autonumber
    participant R as Lease Reaper
    participant DB as PostgreSQL
    participant OB as Outbox Scanner
    participant RMQ as RabbitMQ

    loop Every 30s
        R->>DB: Query executions where status in (CLAIMED, RUNNING) AND lease_expires_at < UTC_NOW
        DB-->>R: List of Lost Task Executions
        Note over R: For each lost task:
        R->>DB: Begin Transaction
        R->>DB: CAS transition status to LOST
        alt Retries Remaining
            R->>DB: Insert new task_executions (attempt_number = attempt_number + 1)
            R->>DB: Insert outbox_messages (Payload: Dispatch Task)
        end
        R->>DB: Commit Transaction
    end
```

---

## 3. Architecture Decision Records (ADR Summary)

### ADR 01: Modular Monolith Control Plane
* **Decision:** We use a modular monolith for the control plane instead of multiple microservices.
* **Rationale:** Reduces deployment complexity, ensures transactional integrity across domains (e.g. outbox, schedules, executions), and keeps the workspace easy to run locally while maintaining clean package/module boundaries.

### ADR 02: RabbitMQ and At-Least-Once Delivery
* **Decision:** RabbitMQ handles message queuing with durable exchanges/queues, persistent messages, manual acknowledgments, and publisher confirms.
* **Rationale:** Fulfills the at-least-once delivery requirement, ensuring that no message is lost in transit. Guarded state machines and worker claim validation protect against duplicate message execution.

### ADR 03: Transactional Outbox Pattern
* **Decision:** Use an outbox table in PostgreSQL. State transitions and dispatch entries are committed in the same database transaction.
* **Rationale:** Prevents situations where database changes are rolled back but the broker message is sent, or messages are lost because the broker is briefly offline.

### ADR 04: Lease-Based Lost Worker Recovery
* **Decision:** Tasks are claimed using short leases (e.g., 30s). Workers renew them via heartbeats.
* **Rationale:** In a cloud environment, workers can crash, lose network, or get rescheduled. A polling reaper recovers these tasks automatically.

### ADR 05: Server-Sent Events (SSE) for Monitoring
* **Decision:** Use SSE to stream log events and status updates to the browser.
* **Rationale:** SSE runs natively over HTTP/S, automatically handles reconnection with standard headers (e.g., `Last-Event-ID`), and is simpler and lighter than WebSockets for uni-directional streaming.
