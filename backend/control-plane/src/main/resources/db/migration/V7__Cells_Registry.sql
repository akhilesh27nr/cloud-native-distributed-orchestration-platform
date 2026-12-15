CREATE TABLE cells (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cell_id       VARCHAR(100) UNIQUE NOT NULL,
    cell_url      VARCHAR(512) NOT NULL,
    region        VARCHAR(100) NOT NULL,
    status        VARCHAR(50)  NOT NULL DEFAULT 'ACTIVE',
    tenant_count  INT          NOT NULL DEFAULT 0,
    registered_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    last_heartbeat_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO cells (cell_id, cell_url, region, status)
VALUES ('cell-alpha', 'http://localhost:8081', 'local', 'ACTIVE');
