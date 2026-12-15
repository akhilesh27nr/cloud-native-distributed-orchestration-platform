class ApiError extends Error {
  constructor(status, errorName, message, code, details = {}) {
    super(message);
    this.status = status;
    this.errorName = errorName; // Not strictly used in standard format but kept for compatibility
    this.code = code || errorName; 
    this.details = details;
  }
}

function errorHandler(err, req, res, next) {
  console.error('[Error]', err.message, err.stack);
  
  const status = err.status || 500;
  const errorCode = err.code || (status === 400 ? 'VALIDATION_FAILED' : 'INTERNAL_SERVER_ERROR');
  const message = status === 500 && !err.isOperational ? 'An unexpected error occurred.' : err.message;
  
  res.status(status).json({
    status,
    errorCode,
    message,
    details: err.details || {},
    correlationId: req.correlationId || null,
    timestamp: new Date().toISOString(),
    path: req.originalUrl
  });
}

module.exports = {
  ApiError,
  errorHandler
};
