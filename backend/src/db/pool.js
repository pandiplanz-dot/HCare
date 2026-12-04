const { Pool, types } = require('pg');
const config = require('../config/env');

// Return DATE columns as plain 'YYYY-MM-DD' strings instead of JS Date objects,
// so appointment dates never shift because of server timezone.
types.setTypeParser(1082, (value) => value);

const pool = new Pool({
  connectionString: config.databaseUrl,
  ssl: config.dbSsl ? { rejectUnauthorized: false } : false,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => console.error('[db] Unexpected idle client error', err));

const query = (text, params) => pool.query(text, params);

/**
 * Run several queries atomically. If fn throws, everything is rolled back.
 * Usage: await withTransaction(async (client) => { await client.query(...) })
 */
async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { pool, query, withTransaction };
