require('dotenv').config();

const nodeEnv = process.env.NODE_ENV || 'development';
const isProd = nodeEnv === 'production';

// Fail fast in production if something critical is missing.
const required = ['DATABASE_URL', 'JWT_SECRET'];
const missing = required.filter((key) => !process.env[key]);
if (missing.length && isProd) {
  throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
}
if (missing.length && nodeEnv !== 'test') {
  console.warn(`[config] Missing env vars: ${missing.join(', ')} - copy .env.example to .env`);
}

module.exports = {
  nodeEnv,
  isProd,
  port: Number(process.env.PORT) || 5000,
  clientUrls: (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map((u) => u.trim()),
  clinicTimezone: process.env.CLINIC_TIMEZONE || 'Asia/Singapore',
  serveClient: process.env.SERVE_CLIENT === 'true',

  databaseUrl: process.env.DATABASE_URL,
  dbSsl: process.env.DB_SSL === 'true',

  jwtSecret: process.env.JWT_SECRET || (isProd ? undefined : 'dev-only-insecure-secret'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',

  stripe: {
    secretKey: process.env.STRIPE_SECRET_KEY,
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
    currency: (process.env.STRIPE_CURRENCY || 'sgd').toLowerCase(),
  },

  aws: {
    region: process.env.AWS_REGION || 'ap-southeast-1',
    bucket: process.env.AWS_S3_BUCKET,
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
};
