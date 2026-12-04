const app = require('./app');
const config = require('./config/env');
const { pool } = require('./db/pool');

const server = app.listen(config.port, () => {
  console.log(`[server] API running on http://localhost:${config.port} (${config.nodeEnv})`);
});

// Graceful shutdown: finish in-flight requests, then close DB connections.
function shutdown(signal) {
  console.log(`[server] ${signal} received, shutting down...`);
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
