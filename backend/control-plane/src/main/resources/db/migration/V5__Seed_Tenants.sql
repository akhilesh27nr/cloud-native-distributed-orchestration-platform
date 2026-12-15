-- Seed Tenants
INSERT INTO tenants (id, key, display_name, status, home_region) 
VALUES ('${platformTenantId}', 'tenant-alpha', 'Alpha Corp', 'ACTIVE', 'us-east-1');

INSERT INTO tenants (id, key, display_name, status, home_region) 
VALUES ('22222222-2222-2222-2222-222222222222', 'tenant-beta', 'Beta Inc', 'ACTIVE', 'eu-west-1');

-- Seed Quotas
INSERT INTO tenant_quotas (tenant_id) VALUES ('${platformTenantId}');
INSERT INTO tenant_quotas (tenant_id) VALUES ('22222222-2222-2222-2222-222222222222');

-- Seed Memberships (using a dummy test user "testuser" for local dev)
INSERT INTO tenant_memberships (id, tenant_id, identity_subject, role) 
VALUES ('33333333-3333-3333-3333-333333333331', '${platformTenantId}', 'testuser', 'ADMIN');

INSERT INTO tenant_memberships (id, tenant_id, identity_subject, role) 
VALUES ('33333333-3333-3333-3333-333333333332', '22222222-2222-2222-2222-222222222222', 'testuser', 'VIEWER');

-- Seed sample namespace for Alpha
INSERT INTO namespaces (id, key, name, description, created_by, tenant_id)
VALUES ('44444444-4444-4444-4444-444444444444', 'alpha-default', 'Alpha Default', 'Default namespace', 'system', '${platformTenantId}');
