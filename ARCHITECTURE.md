# Cloud-Native Task Orchestration - Architecture & Service Ownership

This document formally defines the architectural boundaries and ownership semantics for the various services within the Cloud-Native Task Orchestration platform. 

Strict adherence to these boundaries is required to maintain domain separation, security, and scalability.

## 1. ShopSphere Backend (Node.js)
**Ownership:** 
- Customers and Authentication state
- Customer Sessions
- Products and Inventory (Catalog)
- Shopping Carts
- Orders
- Packages and Logistics processing
- Deliveries and Tracking

**Responsibilities:**
- Exposes public APIs (`/api/v1/*`) to the frontend for e-commerce actions.
- Exposes internal APIs (`/internal/v1/*`) for authorized workers to update domain status (e.g., packing completion, delivery updates).
- Directly manages and mutates the ShopSphere PostgreSQL database.

## 2. Control Plane (Java Spring Boot)
**Ownership:**
- Workflow Definitions and Versions
- Workflow Executions and Graph state
- Task Definitions and Versions
- Task Executions and Scheduling
- Workers and Worker Agents registration
- Execution Logs and Orchestration Events

**Responsibilities:**
- Manages the entire lifecycle of workflows and distributed tasks.
- Exposes APIs to workers for fetching tasks and reporting task completion.
- Must **never** directly mutate the ShopSphere database.

## 3. Operations Backend
**Ownership:**
- Queue metrics and message brokering (RabbitMQ).
- Infrastructure health monitoring.
- Historical metrics and telemetry data aggregation.

## 4. Frontends (React / Vite)
**Ownership:**
- User Interface (E-Commerce Storefront, Operations Command Center, Dashboards).
- Presentation logic.

**Responsibilities:**
- Display data fetched securely from the backend.
- Submit authorized user actions via strictly versioned APIs.
- Maintain UI state and preferences.

## 5. Worker Agents (Java / External)
**Responsibilities:**
- Execute discrete tasks defined in the Control Plane.
- **Rule of Engagement:** Workers must call secured backend APIs (via `/internal/v1/*`) to mutate domain state.
- **Strict Prohibition:** Workers must **not** directly connect to or modify the ShopSphere or any other service's internal databases.
