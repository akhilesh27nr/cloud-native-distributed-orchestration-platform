# Cloud-Native Distributed Task Orchestration Platform & ShopSphere

Distributed task and DAG workflow orchestration platform (**Spring Boot 3.4 / Java 21**, **PostgreSQL**, **RabbitMQ**, **Redis**, **Keycloak**) paired with **ShopSphere**, a full-stack e-commerce storefront (**React 19 / TypeScript / Vite** + **Node.js / Express / SQLite**), and **SHOPSPHERE SOC**, a real-time Security & Operations Dashboard streaming live customer, order, workflow, worker, and telemetry events via Server-Sent Events (SSE).

---

## Architecture Overview

| Service | Tech Stack | Default Port | Directory |
| :--- | :--- | :--- | :--- |
| **Control Plane** | Java 21, Spring Boot 3.4, Flyway, Quartz | `8081` | `backend/control-plane` |
| **Worker Agent** | Java 21, Spring Boot, RabbitMQ, Resilience4j | `8082` | `backend/worker-agent` |
| **Cell Router** | Java 21, Spring Cloud Gateway, Redis | `8083` | `backend/cell-router` |
| **Global Dashboard Aggregator** | Java 21, Spring Boot, Redis | `8084` | `backend/global-dashboard-aggregator` |
| **ShopSphere API** | Node.js 20, Express, SQLite (`better-sqlite3`) | `3001` | `ecommerce-app/backend` |
| **ShopSphere Storefront** | React 19, TypeScript, Vite | `5174` | `ecommerce-app/frontend` |
| **SHOPSPHERE SOC Dashboard** | React 19, TypeScript, MUI, Vite | `5173` | `frontend` |
| **PostgreSQL (Primary / Beta)** | PostgreSQL 16 | `5434` / `5433` | `docker-compose.yml` |
| **RabbitMQ (Primary / Beta)** | RabbitMQ 3.12 Management | `5672` (`15672`) / `5673` (`15673`) | `docker-compose.yml` |
| **Redis** | Redis 7.2 | `6379` | `docker-compose.yml` |
| **Keycloak** | Keycloak 24 (`platform-realm`) | `8180` | `deploy/keycloak/realm-export.json` |
| **MinIO** | MinIO Object Storage | `9000` / `9001` | `docker-compose.yml` |

See [ARCHITECTURE.md](./ARCHITECTURE.md) for service ownership and domain boundaries.

---

## Prerequisites

- **Docker & Docker Compose**
- For local non-Docker builds/runs:
  - **Java 21+** (JDK)
  - **Node.js 20+** and **npm**
  - Maven Wrapper (`./backend/mvnw` / `.\backend\mvnw.cmd`) downloads Apache Maven `3.9.6` automatically if Maven is not installed globally.

---

## Quick Start

### Option A — Full Docker Stack (`single-cell` profile)

1. Copy environment variables at the repo root:
   ```bash
   cp .env.example .env
   ```
2. Launch all infrastructure, Control Plane, 4 Worker Agents, ShopSphere API & UI, and the SOC Dashboard:
   - **Windows (PowerShell):**
     ```powershell
     .\start-platform.ps1
     ```
   - **macOS / Linux:**
     ```bash
     chmod +x start-platform.sh ecommerce-app/backend/docker-entrypoint.sh
     ./start-platform.sh
     ```

`ecommerce-backend` automatically waits for `control-plane` health and runs `setup-orchestrator-v2.js` if `orchestrator-config.json` is missing.

---

### Option B — Local Development (Docker Infra + Local Java/Node Apps)

On **Windows**, run the automated multi-window launcher:

```powershell
.\start-all.ps1
```

Or run manually on **macOS / Linux / Windows**:

1. **Configure env files:**
   ```bash
   cp .env.example .env
   cp ecommerce-app/backend/.env.example ecommerce-app/backend/.env
   cp frontend/.env.example frontend/.env
   cp ecommerce-app/frontend/.env.example ecommerce-app/frontend/.env
   ```
2. **Start core infrastructure:**
   ```bash
   docker compose up -d postgres rabbitmq redis minio keycloak
   ```
3. **Install shared Java modules once:**
   ```bash
   cd backend
   ./mvnw install -DskipTests   # Windows: .\mvnw.cmd install -DskipTests
   cd ..
   ```
4. **Start Control Plane (`8081`):**
   ```bash
   cd backend/control-plane
   ../mvnw spring-boot:run -DskipTests
   ```
5. **Provision ShopSphere namespace, 14 tasks & workflow DAG (wait until `:8081/actuator/health` is UP):**
   ```bash
   cd ecommerce-app/backend
   npm install
   node setup-orchestrator-v2.js
   ```
6. **Start Worker Agent (`8082`) and edge services (`8083`, `8084`) in separate terminals:**
   ```bash
   cd backend/worker-agent && ../mvnw spring-boot:run -DskipTests
   cd backend/cell-router && ../mvnw spring-boot:run -DskipTests
   cd backend/global-dashboard-aggregator && ../mvnw spring-boot:run -DskipTests
   ```
7. **Start ShopSphere API (`3001`), Storefront (`5174`), and SOC Dashboard (`5173`):**
   ```bash
   # Terminal A — ShopSphere Backend
   cd ecommerce-app/backend && npm run dev

   # Terminal B — ShopSphere Storefront
   cd ecommerce-app/frontend && npm install && npm run dev

   # Terminal C — SHOPSPHERE SOC Dashboard
   cd frontend && npm install && npm run dev
   ```

---

## URLs & Demo Credentials

- **ShopSphere Storefront:** `http://localhost:5174`  
  Customers can register and sign in directly via ShopSphere account registration (`/register`, `/login`).
- **SHOPSPHERE SOC Dashboard:** `http://localhost:5173` (Command Center: `/operations/command-center`)
- **Keycloak Admin & Realm (`platform-realm`):** `http://localhost:8180`  
  Imported local dev accounts from `deploy/keycloak/realm-export.json`:
  - `admin` / `admin`
  - `operator` / `operator`
  - `viewer` / `viewer`
- **RabbitMQ Management:** `http://localhost:15672` (`guest` / `guest`)
- **MinIO Console:** `http://localhost:9001` (`minioadmin` / `minioadmin`)

---

## Running Checks & Tests

- **SOC Dashboard (`frontend`):**
  ```bash
  cd frontend
  npm ci
  npx tsc -b
  npm run lint
  npm run build
  npm test
  ```
- **ShopSphere Storefront (`ecommerce-app/frontend`):**
  ```bash
  cd ecommerce-app/frontend
  npm ci
  npx tsc --noEmit
  npm run build
  npx vitest run
  ```
- **ShopSphere Backend (`ecommerce-app/backend`):**
  > **Note:** `checkout.test.js` runs against `shopsphere.db`; back up `ecommerce-app/backend/shopsphere.db*` first if preserving local orders/sessions.
  ```bash
  cd ecommerce-app/backend
  npm test
  ```
- **Java Multi-Module Backend (`backend`):**
  ```bash
  cd backend
  ./mvnw test -B
  ```

---

## Security Notes for Production Deployment

All defaults in `.env.example`, `docker-compose.yml`, and `deploy/keycloak/realm-export.json` are for **local development only**. Before deploying in any shared or production environment:

1. Set `SECURITY_ENABLED=true` so Control Plane enforces Keycloak JWT & API key validation on `/api/v1/**` and `/internal/v1/**`.
2. Set a strong random `CUSTOMER_JWT_SECRET` (32+ bytes) for `ecommerce-app/backend`.
3. Rotate PostgreSQL (`DB_PASSWORD`), RabbitMQ (`RABBITMQ_PASSWORD`), Redis (`SPRING_REDIS_PASSWORD`), MinIO (`MINIO_PASSWORD`), Keycloak (`KEYCLOAK_PASSWORD` + realm user passwords), and `WORKER_API_KEY`.
