const cache = new Map();

/**
 * Middleware to enforce idempotency based on the Idempotency-Key header.
 * Stores the response in memory for 24 hours.
 */
function idempotencyMiddleware(req, res, next) {
    if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS' || req.path.startsWith('/api/v1/checkout')) {
        return next();
    }

    const idempotencyKey = req.header('Idempotency-Key');
    if (!idempotencyKey) {
        return next();
    }

    const tenantId = req.header('X-Tenant-ID') || 'default';
    const key = `${tenantId}:${idempotencyKey}`;

    if (cache.has(key)) {
        const cachedResponse = cache.get(key);
        return res.status(cachedResponse.status).json(cachedResponse.body);
    }

    // Intercept res.json to cache the response
    const originalJson = res.json.bind(res);
    res.json = (body) => {
        if (res.statusCode >= 200 && res.statusCode < 400) {
            cache.set(key, {
                status: res.statusCode,
                body: body
            });
            
            // Basic cleanup after 24 hours (86400000 ms)
            setTimeout(() => {
                cache.delete(key);
            }, 86400000).unref();
        }
        return originalJson(body);
    };

    next();
}

module.exports = idempotencyMiddleware;
