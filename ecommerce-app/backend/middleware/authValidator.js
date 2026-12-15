const jwt = require('jsonwebtoken');
const jwksClient = require('jwks-rsa');
const { ApiError } = require('./errorHandler');

const client = jwksClient({
  jwksUri: process.env.JWKS_URI || 'http://localhost:8180/realms/platform-realm/protocol/openid-connect/certs',
  cache: true,
  rateLimit: true,
});

function getKey(header, callback) {
  client.getSigningKey(header.kid, function (err, key) {
    if (err) {
      callback(err, null);
    } else {
      const signingKey = key.getPublicKey();
      callback(null, signingKey);
    }
  });
}

function resolveApiKeyAuth(db, req, token) {
  const configuredWorkerKey = process.env.WORKER_API_KEY || 'worker-internal.secretkey';
  const securityDisabled = process.env.SECURITY_ENABLED === 'false' || process.env.SECURITY_ENABLED === undefined;
  if (token === configuredWorkerKey || securityDisabled) {
    req.user = {
      sub: 'worker-agent',
      realm_access: { roles: ['WORKER', 'PLATFORM_ADMIN', 'OPERATOR'] }
    };
    req.tenantId = req.headers['x-tenant-id'] || process.env.PLATFORM_TENANT_ID || '00000000-0000-0000-0000-000000000001';
    req.namespaceId = req.headers['x-namespace-id'] || process.env.PLATFORM_NAMESPACE_ID || 'afcd4bb1-cc15-4d99-ac8b-b247a4ccf7b0';
    return { ok: true };
  }

  const parts = token.split('.');
  if (parts.length !== 2) {
    return { ok: false, message: 'Invalid API Key format.' };
  }
  const [id, rawKey] = parts;
  const apiKeyRow = db.prepare('SELECT * FROM api_keys WHERE id = ? AND revoked = false').get(id);
  if (!apiKeyRow) {
    return { ok: false, message: 'Invalid or revoked API Key.' };
  }
  const bcrypt = require('bcryptjs');
  if (!bcrypt.compareSync(rawKey, apiKeyRow.hashed_key)) {
    return { ok: false, message: 'Invalid API Key.' };
  }

  req.user = {
    sub: apiKeyRow.created_by,
    realm_access: { roles: apiKeyRow.scopes ? apiKeyRow.scopes.split(',').map(() => 'WORKER') : ['WORKER'] }
  };
  req.tenantId = apiKeyRow.tenant_id;
  req.namespaceId = apiKeyRow.namespace_id;
  db.prepare('UPDATE api_keys SET last_used_at = ? WHERE id = ?').run(new Date().toISOString(), id);
  return { ok: true };
}

function requireAuth(db) {
  return (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      if (process.env.SECURITY_ENABLED === 'false' || process.env.SECURITY_ENABLED === undefined) {
        req.user = {
          sub: 'internal-worker',
          realm_access: { roles: ['PLATFORM_ADMIN', 'WORKER', 'OPERATOR'] }
        };
        req.tenantId = req.headers['x-tenant-id'] || process.env.PLATFORM_TENANT_ID || '00000000-0000-0000-0000-000000000001';
        req.namespaceId = req.headers['x-namespace-id'] || process.env.PLATFORM_NAMESPACE_ID || 'afcd4bb1-cc15-4d99-ac8b-b247a4ccf7b0';
        return next();
      }
      return next(new ApiError(401, 'UNAUTHORIZED', 'Missing Authorization header.', 'UNAUTHORIZED'));
    }

    if (authHeader.startsWith('ApiKey ')) {
      const result = resolveApiKeyAuth(db, req, authHeader.substring(7));
      if (!result.ok) {
        return next(new ApiError(401, 'UNAUTHORIZED', result.message, 'UNAUTHORIZED'));
      }
      return next();
    }

    if (!authHeader.startsWith('Bearer ')) {
      return next(new ApiError(401, 'UNAUTHORIZED', 'Invalid Authorization header.', 'UNAUTHORIZED'));
    }

    const token = authHeader.split(' ')[1];
    
    jwt.verify(token, getKey, {}, (err, decoded) => {
      if (err) {
        return next(new ApiError(401, 'UNAUTHORIZED', 'Invalid or expired token.', 'UNAUTHORIZED'));
      }
      req.user = decoded;
      
      if (decoded.tenantId) req.tenantId = decoded.tenantId;
      if (decoded.namespaceId) req.namespaceId = decoded.namespaceId;
      
      next();
    });
  };
}

function requireRole(allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'UNAUTHORIZED', 'User not authenticated.', 'UNAUTHORIZED'));
    }
    
    const realmAccess = req.user.realm_access || { roles: [] };
    const userRoles = realmAccess.roles;
    
    // RBAC Hierarchy: PLATFORM_ADMIN > OPERATOR > DEVELOPER > VIEWER
    const hierarchy = {
      'PLATFORM_ADMIN': ['PLATFORM_ADMIN', 'OPERATOR', 'DEVELOPER', 'VIEWER'],
      'OPERATOR': ['OPERATOR', 'VIEWER'],
      'DEVELOPER': ['DEVELOPER', 'VIEWER'],
      'VIEWER': ['VIEWER'],
      'WORKER': ['WORKER']
    };

    let hasRole = false;
    for (const userRole of userRoles) {
      if (hierarchy[userRole]) {
        if (allowedRoles.some(r => hierarchy[userRole].includes(r))) {
          hasRole = true;
          break;
        }
      } else {
        if (allowedRoles.includes(userRole)) {
           hasRole = true;
           break;
        }
      }
    }
    
    if (!hasRole) {
      return next(new ApiError(403, 'FORBIDDEN', 'Insufficient permissions to perform this action.', 'FORBIDDEN'));
    }
    next();
  };
}

function enforceTenantBoundary(req, res, next) {
  const platformNamespaceId = process.env.PLATFORM_NAMESPACE_ID || 'afcd4bb1-cc15-4d99-ac8b-b247a4ccf7b0';

  let effectiveTenantId = req.tenantId || req.headers['x-tenant-id'] || process.env.PLATFORM_TENANT_ID;
  let effectiveNamespaceId = req.namespaceId || req.headers['x-namespace-id'];

  if (!effectiveTenantId) {
    return next(new ApiError(403, 'FORBIDDEN', 'Access denied. Invalid or missing tenant ID context.', 'FORBIDDEN'));
  }
  
  if (req.tenantId && req.headers['x-tenant-id'] && req.tenantId !== req.headers['x-tenant-id']) {
    return next(new ApiError(403, 'FORBIDDEN', 'Access denied. Tenant ID mismatch.', 'FORBIDDEN'));
  }

  if (req.headers['x-namespace-id'] && req.headers['x-namespace-id'] !== platformNamespaceId) {
    return next(new ApiError(403, 'FORBIDDEN', 'Access denied. Invalid namespace ID context.', 'FORBIDDEN'));
  }

  req.tenantId = effectiveTenantId;
  req.namespaceId = effectiveNamespaceId || platformNamespaceId;
  next();
}

function optionalAuth(db) {
  return (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return next();
    }

    if (authHeader.startsWith('ApiKey ')) {
      try {
        resolveApiKeyAuth(db, req, authHeader.substring(7));
      } catch (e) {}
      return next();
    }

    if (!authHeader.startsWith('Bearer ')) {
      return next();
    }

    const token = authHeader.split(' ')[1];
    
    jwt.verify(token, getKey, {}, (err, decoded) => {
      if (!err && decoded) {
        req.user = decoded;
        if (decoded.tenantId) req.tenantId = decoded.tenantId;
        if (decoded.namespaceId) req.namespaceId = decoded.namespaceId;
      }
      next();
    });
  };
}

module.exports = {
  requireAuth,
  requireRole,
  enforceTenantBoundary,
  optionalAuth
};
