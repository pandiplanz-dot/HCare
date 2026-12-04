// Creates the database named in DATABASE_URL if it does not exist yet.
const { Client } = require('pg');
const config = require('../config/env');

async function main() {
  const url = new URL(config.databaseUrl);
  const dbName = decodeURIComponent(url.pathname.slice(1));
  if (!/^[a-zA-Z0-9_]+$/.test(dbName)) {
    throw new Error(`Invalid database name "${dbName}" (letters, numbers, underscore only)`);
  }

  url.pathname = '/postgres'; // connect to the default maintenance DB
  const client = new Client({
    connectionString: url.toString(),
    ssl: config.dbSsl ? { rejectUnauthorized: false } : false,
  });
  await client.connect();
  try {
    const { rowCount } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
    if (rowCount) {
      console.log(`[db:create] Database "${dbName}" already exists`);
    } else {
      await client.query(`CREATE DATABASE "${dbName}"`);
      console.log(`[db:create] Created database "${dbName}"`);
    }
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error('[db:create] Failed:', err.message);
  process.exit(1);
});
