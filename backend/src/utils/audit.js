const { query } = require('../db/pool');

/**
 * Record who viewed or changed sensitive data. Audit failures are logged
 * but never break the user's request.
 */
async function audit(req, action, entity, entityId, db = { query }) {
  try {
    await db.query(
      'INSERT INTO audit_logs (user_id, action, entity, entity_id, ip) VALUES ($1, $2, $3, $4, $5)',
      [req.user?.id ?? null, action, entity, entityId ?? null, req.ip]
    );
  } catch (err) {
    console.error('[audit] Failed to write audit log:', err.message);
  }
}

module.exports = audit;
