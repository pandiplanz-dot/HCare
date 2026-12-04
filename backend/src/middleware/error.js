const ApiError = require('../utils/ApiError');
const { isProd } = require('../config/env');

function notFound(req, res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

// Express recognises error handlers by their 4 arguments - keep `next`.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let status = err.statusCode || err.status || 500;
  let message = err.message;

  // Translate common PostgreSQL errors into friendly 4xx responses
  if (err.code === '23505') { status = 409; message = 'This record already exists'; }
  if (err.code === '23503') { status = 400; message = 'A referenced record does not exist'; }
  if (err.code === '22P02') { status = 400; message = 'Invalid input format'; }
  if (err.type === 'entity.parse.failed') { status = 400; message = 'Invalid JSON body'; }

  if (status >= 500) {
    console.error('[error]', err);
    if (isProd) message = 'Internal server error'; // never leak internals in production
  }

  res.status(status).json({ error: { message, ...(err.details && { details: err.details }) } });
}

module.exports = { notFound, errorHandler };
