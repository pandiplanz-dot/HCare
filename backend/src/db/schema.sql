-- Healthcare app schema. Safe to run multiple times (IF NOT EXISTS everywhere).

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT         NOT NULL,
  full_name     VARCHAR(150) NOT NULL,
  phone         VARCHAR(30),
  role          VARCHAR(20)  NOT NULL CHECK (role IN ('patient', 'doctor', 'admin')),
  is_active     BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- One-to-one profile tables. user_id is both PK and FK.
CREATE TABLE IF NOT EXISTS patients (
  user_id       INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  date_of_birth DATE,
  gender        VARCHAR(20),
  blood_group   VARCHAR(5),
  address       TEXT
);

CREATE TABLE IF NOT EXISTS doctors (
  user_id          INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  specialization   VARCHAR(100) NOT NULL,
  license_no       VARCHAR(50)  NOT NULL UNIQUE,
  experience_years INT          NOT NULL DEFAULT 0 CHECK (experience_years >= 0),
  fee_cents        INT          NOT NULL CHECK (fee_cents >= 0),
  bio              TEXT
);

-- Weekly working hours. day_of_week: 0 = Sunday ... 6 = Saturday
CREATE TABLE IF NOT EXISTS doctor_availability (
  id           SERIAL PRIMARY KEY,
  doctor_id    INT      NOT NULL REFERENCES doctors(user_id) ON DELETE CASCADE,
  day_of_week  SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  start_time   TIME     NOT NULL,
  end_time     TIME     NOT NULL,
  slot_minutes SMALLINT NOT NULL DEFAULT 30 CHECK (slot_minutes BETWEEN 10 AND 120),
  CHECK (end_time > start_time)
);
CREATE INDEX IF NOT EXISTS idx_availability_doctor_day ON doctor_availability (doctor_id, day_of_week);

CREATE TABLE IF NOT EXISTS appointments (
  id          SERIAL PRIMARY KEY,
  patient_id  INT  NOT NULL REFERENCES patients(user_id),
  doctor_id   INT  NOT NULL REFERENCES doctors(user_id),
  appt_date   DATE NOT NULL,
  appt_time   TIME NOT NULL,
  reason      TEXT,
  status      VARCHAR(20) NOT NULL DEFAULT 'pending_payment'
              CHECK (status IN ('pending_payment', 'booked', 'completed', 'cancelled')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- The database itself guarantees no double booking:
-- only ONE non-cancelled appointment per doctor + date + time.
CREATE UNIQUE INDEX IF NOT EXISTS uq_appointments_active_slot
  ON appointments (doctor_id, appt_date, appt_time)
  WHERE status <> 'cancelled';
CREATE INDEX IF NOT EXISTS idx_appointments_patient ON appointments (patient_id, appt_date DESC);
CREATE INDEX IF NOT EXISTS idx_appointments_doctor  ON appointments (doctor_id, appt_date DESC);

CREATE TABLE IF NOT EXISTS payments (
  id                       SERIAL PRIMARY KEY,
  appointment_id           INT          NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  stripe_session_id        VARCHAR(255) NOT NULL UNIQUE,
  stripe_payment_intent_id VARCHAR(255),
  amount_cents             INT          NOT NULL,
  currency                 VARCHAR(10)  NOT NULL,
  status                   VARCHAR(20)  NOT NULL DEFAULT 'pending'
                           CHECK (status IN ('pending', 'paid', 'failed', 'refunded', 'expired')),
  created_at               TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at               TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_payments_appointment ON payments (appointment_id);

CREATE TABLE IF NOT EXISTS medical_records (
  id             SERIAL PRIMARY KEY,
  appointment_id INT  NOT NULL UNIQUE REFERENCES appointments(id),
  patient_id     INT  NOT NULL REFERENCES patients(user_id),
  doctor_id      INT  NOT NULL REFERENCES doctors(user_id),
  diagnosis      TEXT NOT NULL,
  notes          TEXT,
  vitals         JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_records_patient ON medical_records (patient_id, created_at DESC);

CREATE TABLE IF NOT EXISTS prescriptions (
  id            SERIAL PRIMARY KEY,
  record_id     INT          NOT NULL REFERENCES medical_records(id) ON DELETE CASCADE,
  medicine      VARCHAR(150) NOT NULL,
  dosage        VARCHAR(100) NOT NULL,
  frequency     VARCHAR(100) NOT NULL,
  duration_days INT          NOT NULL CHECK (duration_days > 0),
  instructions  TEXT
);
CREATE INDEX IF NOT EXISTS idx_prescriptions_record ON prescriptions (record_id);

-- Files live in S3; the DB only stores metadata + the S3 object key.
CREATE TABLE IF NOT EXISTS documents (
  id           SERIAL PRIMARY KEY,
  patient_id   INT          NOT NULL REFERENCES patients(user_id) ON DELETE CASCADE,
  uploaded_by  INT          NOT NULL REFERENCES users(id),
  s3_key       TEXT         NOT NULL UNIQUE,
  file_name    VARCHAR(255) NOT NULL,
  content_type VARCHAR(100) NOT NULL,
  size_bytes   INT          NOT NULL,
  category     VARCHAR(30)  NOT NULL DEFAULT 'other'
               CHECK (category IN ('lab_report', 'scan', 'prescription', 'other')),
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_documents_patient ON documents (patient_id, created_at DESC);

-- Who viewed / changed sensitive data, and when.
CREATE TABLE IF NOT EXISTS audit_logs (
  id         BIGSERIAL PRIMARY KEY,
  user_id    INT REFERENCES users(id) ON DELETE SET NULL,
  action     VARCHAR(50) NOT NULL,
  entity     VARCHAR(50) NOT NULL,
  entity_id  INT,
  ip         VARCHAR(64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs (created_at DESC);
