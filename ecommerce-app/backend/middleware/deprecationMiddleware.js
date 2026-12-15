const { v4: uuidv4 } = require('uuid');

// In-memory store for deprecated API usage telemetry
const deprecationMetrics = new Map();

// Map of deprecated endpoints and their metadata
const deprecatedRoutes = {
  // Example deprecated route
  // '/api/v1/legacy-orders': {
  //   version: 'v1',
  //   deprecationDate: '2026-08-15',
  //   replacementEndpoint: '/api/v1/orders'
  // }
};

function trackDeprecation(req) {
  const path = req.path;
  const deprecatedMeta = Object.keys(deprecatedRoutes).find(route => path.startsWith(route));
  
  if (deprecatedMeta) {
    const meta = deprecatedRoutes[deprecatedMeta];
    const key = `${req.method} ${deprecatedMeta}`;
    
    if (!deprecationMetrics.has(key)) {
      deprecationMetrics.set(key, {
        endpoint: deprecatedMeta,
        version: meta.version,
        deprecationDate: meta.deprecationDate,
        replacementEndpoint: meta.replacementEndpoint,
        currentUsage: 0,
        callingServices: new Set()
      });
    }
    
    const metric = deprecationMetrics.get(key);
    metric.currentUsage++;
    
    // Attempt to identify calling service or user
    const caller = req.headers['user-agent'] || req.user?.sub || 'unknown';
    metric.callingServices.add(caller);
    
    return meta;
  }
  return null;
}

function deprecationMiddleware(req, res, next) {
  const meta = trackDeprecation(req);
  if (meta) {
    res.setHeader('Deprecation', `true`);
    res.setHeader('Link', `<${meta.replacementEndpoint}>; rel="successor-version"`);
    res.setHeader('Warning', `299 - "Deprecated API: This endpoint will be removed after ${meta.deprecationDate}. Use ${meta.replacementEndpoint} instead."`);
  }
  next();
}

function getDeprecationMetrics() {
  return Array.from(deprecationMetrics.values()).map(m => ({
    ...m,
    callingServices: Array.from(m.callingServices)
  }));
}

module.exports = {
  deprecationMiddleware,
  getDeprecationMetrics,
  deprecatedRoutes // Exported to allow dynamic addition if necessary
};
