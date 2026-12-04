// Applies schema.sql. Every statement is idempotent, so it is safe to re-run.
const fs = require('fs');
const path = require('path');
const { pool } = require('./pool');

async function main() {
  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(sql);
  console.log('[db:migrate] Schema applied');
}

main()
  .catch((err) => {
    console.error('[db:migrate] Failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
