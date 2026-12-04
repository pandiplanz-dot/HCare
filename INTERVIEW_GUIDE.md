# Interview Guide: How to Explain CarePoint

Read this alongside the code. Each section points to the file where the idea lives, so you can open it and
explain it confidently. Say it in your own words; interviewers can tell when it is memorised.

---

## 1. The 30-second pitch

> "I built CarePoint, a full-stack healthcare appointment platform with React, Node/Express and PostgreSQL.
> Patients search doctors, see live free slots, book and pay through Stripe Checkout, and can upload lab reports
> that are stored privately in AWS S3. Doctors write consultation records and prescriptions, and admins see
> clinic stats and an audit log. The parts I'm most proud of are preventing double bookings at the database
> level, a webhook-driven payment flow that handles edge cases like late payments with automatic refunds,
> and role-based access so a doctor can only see patients they actually treat."

---

## 2. Architecture: draw this on the whiteboard

```
Browser (React) ──HTTPS /api──► Express API ──► PostgreSQL
      │                          │
      └── presigned URL ──► S3   └──► Stripe ──webhook──► Express
```

**Backend layers** (`backend/src`), the request path:
`route → authenticate → authorize(role) → validate(zod) → controller → service/DB → errorHandler`

- **routes/**: only wiring: which middleware and which controller.
- **controllers/**: business rules (e.g. "only booked appointments can get a record").
- **services/**: talk to outside systems (Stripe, S3) or reusable logic (slot generation).
- **middleware/error.js**: one place that turns every error into a clean JSON response.

**Why this split?** Each layer has one job, so it's easy to test and change. For example, swapping S3 for
another storage only touches `s3.service.js`.

---

## 3. Key flows (be ready to walk through these)

### A. Booking + payment (`appointment.controller.js`, `payment.service.js`)
1. Patient picks a slot → `POST /api/appointments`.
2. Server re-checks the slot is valid and free (never trust the frontend).
3. Inserts the appointment with status **`pending_payment`** (this *holds* the slot).
4. Creates a **Stripe Checkout Session** with `appointmentId` in metadata, stores a `payments` row, and returns the URL.
5. Browser redirects to Stripe. Card data never touches our server, which keeps us out of most PCI scope.
6. Stripe calls our **webhook** `checkout.session.completed` → we mark payment `paid` and the appointment `booked`.
7. The success page also calls `/payments/verify` as a backup. Both paths are **idempotent** (a row lock, plus "if already paid, do nothing").

**Edge cases handled:**
- **User never pays** → the hold expires after 35 minutes and the next booking for that slot cancels the stale one. The Stripe `checkout.session.expired` webhook also releases it.
- **User pays after the slot was given to someone else** → the webhook sees the appointment is cancelled and **refunds automatically**.
- **Cancel a paid appointment** → refund through the Stripe API, payment marked `refunded`.

### B. Preventing double booking (`schema.sql`)
```sql
CREATE UNIQUE INDEX uq_appointments_active_slot
  ON appointments (doctor_id, appt_date, appt_time) WHERE status <> 'cancelled';
```
> "Checking 'is the slot free?' in code has a race condition: two requests can both see it as free.
> So I let PostgreSQL enforce it with a **partial unique index**. The second insert fails with error 23505
> and I return HTTP 409 'slot just taken'. Cancelled rows are excluded, so a cancelled slot can be rebooked."

### C. File upload to S3 (`document.controller.js`, `DocumentManager.jsx`)
1. Frontend asks the API for a **presigned PUT URL** (valid 5 minutes, locked to one key and content type).
2. Browser uploads the file **directly to S3**, so large files never load our server.
3. Frontend calls `POST /api/documents`; the server checks with `HeadObject` that the file really exists, verifies its size, and checks that the key is inside that patient's folder. Then it saves the metadata.
4. Downloads use a short-lived **presigned GET URL**. The bucket stays 100% private.

### D. Authentication & authorization (`middleware/auth.js`, `utils/access.js`)
- Passwords hashed with **bcrypt** (cost 12). Login returns a **JWT** (`sub` = user id, `role`).
- `authenticate` verifies the token; `authorize('doctor')` checks the role.
- **Data-level access** (`canAccessPatient`): a patient sees only themselves; a doctor sees a patient only if they have a booked or completed appointment together; an admin sees everyone.
- Login says "Invalid email or password" for both cases, so attackers can't discover which emails exist.

---

## 4. Database design questions

- **Why PostgreSQL?** Relational data (users ↔ appointments ↔ records ↔ prescriptions), transactions,
  constraints (CHECK, UNIQUE, FK), JSONB for flexible vitals, partial indexes.
- **Why `patients` / `doctors` tables with `user_id` as PK?** One login table for auth, plus role-specific profile
  data in separate tables (one-to-one). This avoids lots of NULL columns.
- **Why JSONB for vitals?** Vitals vary (BP, heart rate, temperature, weight...) and are always read together with the record.
- **Why store money as `fee_cents` integers?** Floats cause rounding errors (0.1 + 0.2 ≠ 0.3). Stripe also uses the smallest currency unit.
- **Transactions:** creating a record + prescriptions + completing the appointment happens in `withTransaction`, so it's all or nothing.
- **Indexes:** on `(patient_id, appt_date)` and `(doctor_id, appt_date)` because dashboards query by those.
- **SQL injection:** every query uses parameters (`$1, $2`), never string concatenation.

---

## 5. Security checklist (say these out loud)

| Concern | What I did |
|---|---|
| Passwords | bcrypt hash, strength rules with zod |
| Auth | JWT with expiry; 401 interceptor logs the user out on the frontend |
| Authorization | Role middleware + per-patient access checks |
| Input | zod validation on every body / query / param |
| SQL injection | Parameterized queries only |
| Brute force | Rate limit: 20 auth attempts per 15 min, 500 API calls per 15 min |
| Headers | Helmet (CSP, HSTS, no-sniff...) |
| CORS | Only the configured frontend origin |
| Payments | Stripe hosted checkout + webhook signature verification |
| Files | Private bucket, presigned URLs, type and size limits, server-side existence check |
| Secrets | `.env` git-ignored, `.env.example` committed; IAM role on AWS instead of keys |
| Auditing | `audit_logs` for login, view, upload, download, cancel... |
| Errors | No stack traces leaked in production |

---

## 6. Likely interview questions & good answers

**Q: Why a webhook if the success page already confirms payment?**
The user can close the tab before the redirect, or the network can drop. The webhook is server-to-server and Stripe
retries it, so it's the source of truth. The verify endpoint just makes the UI instant.

**Q: How do you stop someone faking a webhook call?**
`stripe.webhooks.constructEvent` checks the `Stripe-Signature` header using the webhook secret. That's why
the route uses `express.raw()`: the signature is computed over the exact raw bytes.

**Q: Where do you store the JWT and is it safe?**
In `localStorage`, which is simple but readable by JavaScript if there's an XSS bug. An improvement is an
**httpOnly, Secure, SameSite cookie** plus short-lived access tokens and refresh tokens. React's auto-escaping
and Helmet's CSP reduce the XSS risk.

**Q: How would you scale this?**
The API is stateless (JWT), so I can run several instances behind a load balancer. Then I'd add RDS read replicas,
Redis caching for the doctor list and slots, a queue (SQS) for emails and reminders, and a CDN (CloudFront) for the frontend.

**Q: What if two people book the same slot at the same millisecond?**
The partial unique index guarantees only one insert succeeds; the other gets a 409. (See section 3B.)

**Q: Why Express 5?**
It forwards errors from async handlers to the error middleware automatically, so there's no try/catch or
`asyncHandler` wrapper in every controller.

**Q: How do you handle time zones?**
Dates are stored as `DATE` and `TIME` in the clinic's timezone (`CLINIC_TIMEZONE`). I configured `pg` to return
dates as plain strings so the server's timezone never shifts a date. Timestamps like `created_at` use `TIMESTAMPTZ`.

**Q: How did you test it?**
API tests with Node's built-in test runner for auth, roles, validation and error handling, plus GitHub Actions CI that
runs the tests and builds the frontend on every push. Next I'd add integration tests against a test database
and Playwright end-to-end tests for the booking flow.

**Q: What would you improve next?**
- TypeScript on both sides
- Refresh tokens in httpOnly cookies, password reset by email, 2FA for doctors
- Email/SMS reminders (SES/SNS) via a background job
- Video consultation (WebRTC / Twilio / Daily)
- Pagination on list endpoints
- Docker + docker-compose, and Infrastructure as Code (CDK / Terraform)
- An AI feature: summarising consultation notes or a symptom-triage chatbot

**Q: Healthcare data is sensitive. What about compliance?**
I built in role-based access, audit logs, encryption in transit (HTTPS) and at rest (S3 default encryption;
RDS encryption in production), and least-privilege IAM. Real deployment would need PDPA/HIPAA processes:
data retention, breach handling, backups, and agreements with cloud providers.

---

## 7. Demo script (5 minutes)

1. **Patient:** register → Find Doctors → pick a doctor → choose a date and slot → Book & pay → Stripe test card `4242 4242 4242 4242` → success page.
2. Show the appointment as **booked + paid** on the dashboard. Upload a PDF lab report in Documents.
3. **Doctor** login → upcoming list → *Write record* (vitals, diagnosis, 2 medicines) → saved → appointment **completed**.
4. **Patient** → Medical records tab shows the diagnosis and prescription → *Print / save as PDF*.
5. **Admin** → stats (revenue went up) → Audit log shows every action you just did.
6. Bonus: cancel a paid appointment → show the refund in the Stripe dashboard.

---

## 8. Files to read first (in this order)

1. `backend/src/db/schema.sql`: the data model
2. `backend/src/app.js`: middleware order and routes
3. `backend/src/middleware/auth.js` and `utils/access.js`: security
4. `backend/src/controllers/appointment.controller.js`: booking rules
5. `backend/src/services/payment.service.js`: payment state machine
6. `backend/src/controllers/document.controller.js` and `services/s3.service.js`: S3 uploads
7. `frontend/src/context/AuthContext.jsx` and `api/client.js`: frontend auth
8. `frontend/src/pages/DoctorDetail.jsx`: booking UI
