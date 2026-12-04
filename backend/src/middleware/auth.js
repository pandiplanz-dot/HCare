const jwt = require('jsonwebtoken');
const { jwtSecret } = require('../config/env');
const ApiError = require('../utils/ApiError');

/** Verifies "Authorization: Bearer <token>" and puts { id, role } on req.user. */
function authenticate(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) {
    return next(new ApiError(401, 'Authentication required'));
  }
  try {
    const payload = jwt.verify(token, jwtSecret);
    req.user = { id: Number(payload.sub), role: payload.role };
    return next();
  } catch {
    return next(new ApiError(401, 'Invalid or expired token'));
  }
}

/** Role-based access control: authorize('doctor', 'admin') */
const authorize = (...roles) => (req, res, next) =>
  roles.includes(req.user?.role)
    ? next()
    : next(new ApiError(403, 'You do not have permission to perform this action'));

module.exports = { authenticate, authorize };
