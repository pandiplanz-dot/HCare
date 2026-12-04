const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const config = require('./config/env');
const { pool } = require('./db/pool');
const { notFound, errorHandler } = require('./middleware/error');
const paymentController = require('./controllers/payment.controller');

const app = express();

app.set('trust proxy', 1); // correct client IP behind a load balancer / reverse proxy
app.use(helmet());
app.use(cors({ origin: config.clientUrls }));

// Stripe webhook needs the RAW body to verify the signature,
// so it is registered BEFORE express.json().
app.post('/api/payments/webhook', express.raw({ type: 'application/json' }), paymentController.webhook);

app.use(express.json({ limit: '1mb' }));
if (config.nodeEnv !== 'test') app.use(morgan(config.isProd ? 'combined' : 'dev'));

app.use(
  '/api',
  rateLimit({ windowMs: 15 * 60 * 1000, limit: 500, standardHeaders: 'draft-7', legacyHeaders: false })
);

// Liveness: is the process up?
app.get('/api/health', (req, res) => res.json({ status: 'ok', uptime: process.uptime() }));
// Readiness: can we reach the database?
app.get('/api/health/db', async (req, res) => {
  await pool.query('SELECT 1');
  res.json({ status: 'ok', database: 'connected' });
});

app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/doctors', require('./routes/doctor.routes'));
app.use('/api/appointments', require('./routes/appointment.routes'));
app.use('/api/records', require('./routes/record.routes'));
app.use('/api/documents', require('./routes/document.routes'));
app.use('/api/payments', require('./routes/payment.routes'));
app.use('/api/admin', require('./routes/admin.routes'));

// Optional: serve the built React app from the same server (single-service deploy).
const clientDist = path.join(__dirname, '..', '..', 'frontend', 'dist');
if (config.serveClient && fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  // Any non-API GET returns index.html so React Router can handle the URL.
  app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

app.use(notFound);
app.use(errorHandler);

module.exports = app;
