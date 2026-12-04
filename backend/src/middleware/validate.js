const ApiError = require('../utils/ApiError');

/**
 * Validates req[source] with a zod schema. Parsed (clean, typed) data is put on
 * req.validated[source]. In Express 5 req.query is read-only, so we never overwrite it.
 */
const validate = (schema, source = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[source] ?? {});
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    return next(new ApiError(400, 'Validation failed', details));
  }
  req.validated = { ...(req.validated || {}), [source]: result.data };
  return next();
};

module.exports = validate;
