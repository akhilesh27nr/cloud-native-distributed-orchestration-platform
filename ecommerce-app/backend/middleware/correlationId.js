const crypto = require('crypto');

function correlationIdMiddleware(req, res, next) {
  const correlationId = req.headers['x-correlation-id'] || crypto.randomUUID();
  const traceId = req.headers['x-trace-id'] || crypto.randomUUID();
  
  req.correlationId = correlationId;
  req.traceId = traceId;
  
  res.setHeader('X-Correlation-ID', correlationId);
  res.setHeader('X-Trace-ID', traceId);
  next();
}

module.exports = correlationIdMiddleware;
