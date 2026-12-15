const { ApiError } = require('./errorHandler');

// Simple in-memory token bucket rate limiter
// For enterprise grade, this would be backed by Redis.
const rateLimits = new Map();

function getClientIp(req) {
  return req.headers['x-forwarded-for'] || req.socket.remoteAddress;
}

function rateLimiter({ windowMs, max, message }) {
  return (req, res, next) => {
    const ip = getClientIp(req);
    const tenantId = req.tenantId || req.headers['x-tenant-id'] || 'default';
    // Limit per tenant + IP to prevent cross-tenant resource exhaustion
    const key = `${tenantId}:${ip}:${req.originalUrl}`;
    
    if (!rateLimits.has(key)) {
      rateLimits.set(key, { count: 1, resetTime: Date.now() + windowMs });
    } else {
      const limit = rateLimits.get(key);
      
      // If the window has expired, reset it
      if (Date.now() > limit.resetTime) {
        limit.count = 1;
        limit.resetTime = Date.now() + windowMs;
      } else {
        limit.count++;
      }
      
      if (limit.count > max) {
        // Exceeded limit
        res.setHeader('Retry-After', Math.ceil((limit.resetTime - Date.now()) / 1000));
        return next(new ApiError(429, 'TOO_MANY_REQUESTS', message || 'Too many requests, please try again later.', 'RATE_LIMITED'));
      }
    }
    
    // Set headers
    const limit = rateLimits.get(key);
    res.setHeader('X-RateLimit-Limit', max);
    res.setHeader('X-RateLimit-Remaining', Math.max(0, max - limit.count));
    res.setHeader('X-RateLimit-Reset', Math.ceil(limit.resetTime / 1000));
    
    next();
  };
}

module.exports = { rateLimiter, rateLimits };
