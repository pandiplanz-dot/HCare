# CarePoint: Healthcare Appointment Platform

A full-stack healthcare app where patients find doctors, book and **pay online (Stripe)**, and keep their
medical records and lab reports (**AWS S3**) in one place. Doctors manage their schedule and write
consultation notes and prescriptions. Admins manage doctors, users and see clinic stats and audit logs.

**Stack:** React 19 (Vite, Tailwind CSS v4, React Router) · Node.js + Express 5 · PostgreSQL · Stripe Checkout · AWS S3 · JWT auth · zod validation

---

## Features

| Role | What they can do |
|---|---|
| **Patient** | Sign up / log in · search doctors · see live free slots · book & pay with Stripe · cancel (auto refund) · view diagnoses & prescriptions · upload lab reports / scans to S3 |
| **Doctor** | See upcoming appointments · write consultation record (vitals, diagnosis, notes, prescriptions) · view patient history & documents · set weekly availability |
| **Admin** | Dashboard stats (patients, doctors, today, revenue) · add doctors · activate / deactivate users · view all appointments · audit log |

**Engineering highlights:**
- No double booking, guaranteed by a **partial unique index** in PostgreSQL (not just app code)
- Unpaid bookings **hold the slot for 35 minutes**, then free it automatically
- Stripe **webhook with signature verification**, plus an idempotent verify endpoint
- Late payment for a slot that was released is **refunded automatically**
- Files upload **directly from the browser to S3 with presigned URLs**; the bucket stays private
- **Role-based access control**: doctors only see patients they actually treat
- **Audit log** of every view, upload and change of medical data
- Helmet, CORS, rate limiting, bcrypt, parameterized SQL, zod validation, central error handler
- API tests (Node's built-in test runner) and a GitHub Actions CI workflow

---

## Architecture

```
 React (Vite)  ──/api──►  Express API  ──SQL──►  PostgreSQL
     │                     │    │
     │ presigned PUT/GET   │    └──►  Stripe API  (Checkout, refunds)
     └──────────────►  AWS S3 ◄───┘
                                   Stripe ──webhook──► /api/payments/webhook
```

```
healthcare-app/
├── backend/
│   ├── src/
│   │   ├── config/env.js          # all environment config in one place
│   │   ├── db/                    # pool, schema.sql, create-db, migrate, seed
│   │   ├── middleware/            # auth (JWT + roles), validate (zod), error handler
│   │   ├── validators/schemas.js  # request validation rules
│   │   ├── routes/                # URL → middleware → controller
│   │   ├── controllers/           # request handling / business rules
│   │   ├── services/              # Stripe, S3, payments, slot generation
│   │   ├── utils/                 # ApiError, audit log, access checks, time helpers
│   │   ├── app.js                 # Express app (exported for tests)
│   │   └── server.js              # starts the server, graceful shutdown
│   └── tests/app.test.js
├── frontend/
│   └── src/
│       ├── api/client.js          # axios + JWT interceptor
│       ├── context/AuthContext.jsx
│       ├── components/            # Navbar, ProtectedRoute, AppointmentList, RecordList, DocumentManager...
│       └── pages/                 # public, patient/, doctor/, admin/
├── INTERVIEW_GUIDE.md             # how to explain this project in interviews
└── .github/workflows/ci.yml
```

---

## Run locally (Windows / PowerShell)

**Requirements:** Node.js 20+, PostgreSQL 14+ running locally.

### 1. Backend

```powershell
cd C:\projects\healthcare-app\backend
npm install
Copy-Item .env.example .env
```

Edit `backend/.env`. At minimum set `DATABASE_URL` (your postgres password) and `JWT_SECRET`.
Generate a secret with:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Create the database, tables and demo data, then start the API:

```powershell
npm run db:setup
npm run dev
```

Check http://localhost:5000/api/health and http://localhost:5000/api/health/db.

### 2. Frontend (new terminal)

```powershell
cd C:\projects\healthcare-app\frontend
npm install
npm run dev
```

Open http://localhost:5173. Demo accounts are printed by `npm run db:seed` (see `backend/src/db/seed.js`).

### 3. Tests

```powershell
cd C:\projects\healthcare-app\backend
npm test
```

---

## Stripe setup (test mode, free)

1. Create a Stripe account → **Developers → API keys** (test mode) → copy the secret key into `STRIPE_SECRET_KEY`.
2. Forward webhooks locally with the [Stripe CLI](https://docs.stripe.com/stripe-cli):
   ```powershell
   stripe listen --forward-to localhost:5000/api/payments/webhook
   ```
   Copy the printed `whsec_...` into `STRIPE_WEBHOOK_SECRET` and restart the backend.
3. Pay with test card **4242 4242 4242 4242**, any future expiry date, any CVC.

> Without the CLI, payments still confirm: the success page calls `/api/payments/verify`.
> The webhook is the reliable path in production, for example when the user closes the tab before the redirect.

**Production:** Stripe Dashboard → Webhooks → add endpoint `https://YOUR_DOMAIN/api/payments/webhook`
with events `checkout.session.completed`, `checkout.session.expired`,
`checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`.

---

## AWS S3 setup

1. **Create bucket** (e.g. `carepoint-docs-<yourname>`, region `ap-southeast-1`). Keep **Block all public access ON**.
2. **CORS** (Bucket → Permissions → CORS) so the browser can upload directly:
   ```json
   [
     {
       "AllowedOrigins": ["http://localhost:5173", "https://your-domain.com"],
       "AllowedMethods": ["PUT", "GET"],
       "AllowedHeaders": ["*"],
       "ExposeHeaders": ["ETag"],
       "MaxAgeSeconds": 3000
     }
   ]
   ```
3. **IAM user or role** with least-privilege access to that bucket only:
   ```json
   {
     "Version": "2012-10-17",
     "Statement": [{
       "Effect": "Allow",
       "Action": ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"],
       "Resource": "arn:aws:s3:::carepoint-docs-<yourname>/*"
     }]
   }
   ```
4. Fill `AWS_REGION`, `AWS_S3_BUCKET`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` in `backend/.env`.
   On EC2 / Elastic Beanstalk, leave the keys empty and attach the IAM role to the instance instead.

S3 encrypts every new object at rest by default (SSE-S3).

---

## API reference

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/register` · `/api/auth/login` | public |
| GET | `/api/auth/me` | logged in |
| GET | `/api/doctors` · `/api/doctors/specializations` · `/api/doctors/:id` · `/api/doctors/:id/slots?date=` | public |
| GET / PUT | `/api/doctors/me/availability` | doctor |
| POST | `/api/appointments` → returns Stripe `checkoutUrl` | patient |
| GET | `/api/appointments` · `/api/appointments/:id` | own (admin: all) |
| PATCH | `/api/appointments/:id/cancel` (auto refund if paid) | owner / doctor / admin |
| POST | `/api/payments/checkout/:id` · GET `/api/payments/verify?session_id=` | patient |
| POST | `/api/payments/webhook` | Stripe (signature verified) |
| POST | `/api/records` | doctor |
| GET | `/api/records/patient/:id` · `/api/records/:id` | patient self / treating doctor / admin |
| POST | `/api/documents/upload-url` → `PUT` to S3 → `POST /api/documents` | patient / treating doctor |
| GET | `/api/documents/patient/:id` · `/api/documents/:id/download` | patient self / treating doctor / admin |
| DELETE | `/api/documents/:id` | uploader / patient / admin |
| GET | `/api/admin/stats` · `/api/admin/users` · `/api/admin/audit-logs` | admin |
| POST / PATCH | `/api/admin/doctors` · `/api/admin/users/:id/status` | admin |

Errors always look like `{ "error": { "message": "...", "details": [{ "field", "message" }] } }`.

---

## Deploy (AWS)

**Simple single-server option**: Express serves the built React app.

1. **Database:** create an **Amazon RDS for PostgreSQL** instance (not publicly accessible; security group allows only the app server). Set `DATABASE_URL` and `DB_SSL=true`.
2. **Build frontend:** `cd frontend; npm ci; npm run build`.
3. **App server:** EC2 or Elastic Beanstalk (Node 22). Set environment variables from `.env.example` with
   `NODE_ENV=production`, `SERVE_CLIENT=true`, `CLIENT_URL=https://your-domain.com`.
   Run `npm run db:migrate` once (do **not** run `db:seed` in production), then `npm start`. Use PM2 or the platform's process manager.
4. **HTTPS:** put it behind an Application Load Balancer + ACM certificate (or Nginx + Let's Encrypt).
5. **Stripe:** add the production webhook endpoint (see above). Switch to live keys only when you are ready to take real payments.

**Split option:** host `frontend/dist` on S3 + CloudFront, set `VITE_API_URL=https://api.your-domain.com/api`
at build time, and add that frontend origin to `CLIENT_URL` and the S3 CORS rules.

---

## Push to GitHub

```powershell
cd C:\projects\healthcare-app
git init
git add .
git status          # make sure no .env file is listed!
git commit -m "Initial commit: healthcare app (React, Express, PostgreSQL, Stripe, S3)"
git branch -M main
git remote add origin https://github.com/<your-username>/healthcare-app.git
git push -u origin main
```

---

## Compliance note

This is a portfolio / learning project. Use **only fake data**. A real deployment handling patient data must
meet local law (e.g. **PDPA** in Singapore, **HIPAA** in the US): encryption at rest (RDS + S3), backups,
data-retention policy, breach procedures, signed agreements with cloud providers, and access reviews.
