// Demo data for local development ONLY. Never run against production.
// All demo accounts use the password below.
const bcrypt = require('bcryptjs');
const { pool, withTransaction } = require('./pool');
const config = require('../config/env');

const DEMO_PASSWORD = 'Password@123';

const doctors = [
  { email: 'dr.sarah@demo.com', fullName: 'Sarah Tan', specialization: 'Cardiology', licenseNo: 'MCR-10001', experienceYears: 12, feeCents: 8000, bio: 'Heart health, hypertension and preventive cardiology.' },
  { email: 'dr.arjun@demo.com', fullName: 'Arjun Kumar', specialization: 'General Practice', licenseNo: 'MCR-10002', experienceYears: 8, feeCents: 5000, bio: 'Family medicine, fever, chronic disease follow-ups.' },
  { email: 'dr.meilin@demo.com', fullName: 'Mei Lin Wong', specialization: 'Dermatology', licenseNo: 'MCR-10003', experienceYears: 10, feeCents: 6500, bio: 'Skin, hair and nail conditions; acne and eczema care.' },
];

async function upsertUser(client, { email, fullName, role, phone }, passwordHash) {
  const { rows } = await client.query(
    `INSERT INTO users (email, password_hash, full_name, role, phone)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
     RETURNING id`,
    [email, passwordHash, fullName, role, phone || null]
  );
  return rows[0].id;
}

async function main() {
  if (config.isProd) throw new Error('Refusing to seed demo data in production');
  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);

  await withTransaction(async (client) => {
    await upsertUser(client, { email: 'admin@demo.com', fullName: 'Clinic Admin', role: 'admin' }, hash);

    const patientId = await upsertUser(client, { email: 'patient@demo.com', fullName: 'Ravi Shankar', role: 'patient', phone: '+65 9000 0001' }, hash);
    await client.query(
      `INSERT INTO patients (user_id, date_of_birth, gender, blood_group, address)
       VALUES ($1, '1992-05-14', 'male', 'O+', 'Singapore')
       ON CONFLICT (user_id) DO NOTHING`,
      [patientId]
    );

    for (const d of doctors) {
      const id = await upsertUser(client, { ...d, role: 'doctor' }, hash);
      await client.query(
        `INSERT INTO doctors (user_id, specialization, license_no, experience_years, fee_cents, bio)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (user_id) DO NOTHING`,
        [id, d.specialization, d.licenseNo, d.experienceYears, d.feeCents, d.bio]
      );
      const { rowCount } = await client.query('SELECT 1 FROM doctor_availability WHERE doctor_id = $1', [id]);
      if (!rowCount) {
        // Mon-Fri, 09:00-12:00 and 14:00-17:00, 30-minute slots
        for (let day = 1; day <= 5; day++) {
          await client.query(
            `INSERT INTO doctor_availability (doctor_id, day_of_week, start_time, end_time, slot_minutes)
             VALUES ($1, $2, '09:00', '12:00', 30), ($1, $2, '14:00', '17:00', 30)`,
            [id, day]
          );
        }
      }
    }
  });

  console.log('[db:seed] Demo data ready. Accounts (password: %s):', DEMO_PASSWORD);
  console.log('  admin@demo.com | patient@demo.com | dr.sarah@demo.com | dr.arjun@demo.com | dr.meilin@demo.com');
}

main()
  .catch((err) => {
    console.error('[db:seed] Failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
