const bcrypt = require('bcryptjs');
const { query, withTransaction } = require('../db/pool');
const ApiError = require('../utils/ApiError');
const audit = require('../utils/audit');
const { nowInClinic } = require('../utils/time');

// GET /api/admin/stats
async function stats(req, res) {
  const { rows } = await query(
    `SELECT
       (SELECT count(*) FROM users WHERE role = 'patient')::int                         AS patients,
       (SELECT count(*) FROM users WHERE role = 'doctor')::int                          AS doctors,
       (SELECT count(*) FROM appointments WHERE status = 'booked')::int                 AS upcoming,
       (SELECT count(*) FROM appointments WHERE status = 'completed')::int              AS completed,
       (SELECT count(*) FROM appointments WHERE status = 'cancelled')::int              AS cancelled,
       (SELECT count(*) FROM appointments
          WHERE appt_date = $1 AND status IN ('booked', 'completed'))::int              AS today,
       (SELECT COALESCE(sum(amount_cents), 0) FROM payments WHERE status = 'paid')::bigint AS revenue_cents`,
    [nowInClinic().date]
  );
  const s = rows[0];
  res.json({ stats: { ...s, revenueCents: Number(s.revenue_cents), revenue_cents: undefined } });
}

// GET /api/admin/users?role=
async function listUsers(req, res) {
  const { role } = req.validated.query;
  const { rows } = await query(
    `SELECT id, email, full_name, phone, role, is_active, created_at FROM users
     WHERE ($1::text IS NULL OR role = $1) ORDER BY created_at DESC LIMIT 500`,
    [role ?? null]
  );
  res.json({
    users: rows.map((u) => ({
      id: u.id, email: u.email, fullName: u.full_name, phone: u.phone, role: u.role, isActive: u.is_active, createdAt: u.created_at,
    })),
  });
}

// POST /api/admin/doctors   - creates the login + doctor profile + default Mon-Fri 9-5 schedule
async function createDoctor(req, res) {
  const b = req.validated.body;
  const exists = await query('SELECT 1 FROM users WHERE email = $1', [b.email]);
  if (exists.rowCount) throw new ApiError(409, 'An account with this email already exists');

  const passwordHash = await bcrypt.hash(b.password, 12);
  const doctorId = await withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO users (email, password_hash, full_name, phone, role)
       VALUES ($1, $2, $3, $4, 'doctor') RETURNING id`,
      [b.email, passwordHash, b.fullName, b.phone || null]
    );
    const id = rows[0].id;
    await client.query(
      `INSERT INTO doctors (user_id, specialization, license_no, experience_years, fee_cents, bio)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [id, b.specialization, b.licenseNo, b.experienceYears, Math.round(b.fee * 100), b.bio || null]
    );
    for (let day = 1; day <= 5; day++) {
      await client.query(
        `INSERT INTO doctor_availability (doctor_id, day_of_week, start_time, end_time, slot_minutes)
         VALUES ($1, $2, '09:00', '17:00', 30)`,
        [id, day]
      );
    }
    return id;
  });

  await audit(req, 'CREATE', 'doctor', doctorId);
  res.status(201).json({ doctor: { id: doctorId, email: b.email, fullName: b.fullName } });
}

// PATCH /api/admin/users/:id/status   { isActive }
async function setUserStatus(req, res) {
  const id = req.validated.params.id;
  if (id === req.user.id) throw new ApiError(400, 'You cannot deactivate your own account');
  const { rowCount } = await query('UPDATE users SET is_active = $2 WHERE id = $1', [id, req.validated.body.isActive]);
  if (!rowCount) throw new ApiError(404, 'User not found');
  await audit(req, req.validated.body.isActive ? 'ACTIVATE' : 'DEACTIVATE', 'user', id);
  res.json({ message: 'User status updated' });
}

// GET /api/admin/audit-logs
async function auditLogs(req, res) {
  const { rows } = await query(
    `SELECT l.id, l.action, l.entity, l.entity_id, l.ip, l.created_at, u.full_name, u.role
     FROM audit_logs l LEFT JOIN users u ON u.id = l.user_id
     ORDER BY l.created_at DESC LIMIT 100`
  );
  res.json({
    logs: rows.map((l) => ({
      id: l.id, action: l.action, entity: l.entity, entityId: l.entity_id, ip: l.ip, createdAt: l.created_at,
      user: l.full_name ? { fullName: l.full_name, role: l.role } : null,
    })),
  });
}

module.exports = { stats, listUsers, createDoctor, setUserStatus, auditLogs };
