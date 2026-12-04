const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query, withTransaction } = require('../db/pool');
const { jwtSecret, jwtExpiresIn } = require('../config/env');
const ApiError = require('../utils/ApiError');
const audit = require('../utils/audit');

const signToken = (user) =>
  jwt.sign({ role: user.role }, jwtSecret, { subject: String(user.id), expiresIn: jwtExpiresIn });

const toPublicUser = (row) => ({
  id: row.id,
  email: row.email,
  fullName: row.full_name,
  phone: row.phone,
  role: row.role,
});

// POST /api/auth/register  (public sign-up is for patients only; admins create doctors)
async function register(req, res) {
  const { email, password, fullName, phone, dateOfBirth, gender } = req.validated.body;

  const exists = await query('SELECT 1 FROM users WHERE email = $1', [email]);
  if (exists.rowCount) throw new ApiError(409, 'An account with this email already exists');

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO users (email, password_hash, full_name, phone, role)
       VALUES ($1, $2, $3, $4, 'patient') RETURNING *`,
      [email, passwordHash, fullName, phone || null]
    );
    await client.query(
      'INSERT INTO patients (user_id, date_of_birth, gender) VALUES ($1, $2, $3)',
      [rows[0].id, dateOfBirth || null, gender || null]
    );
    return rows[0];
  });

  req.user = { id: user.id, role: user.role };
  await audit(req, 'REGISTER', 'user', user.id);
  res.status(201).json({ token: signToken(user), user: toPublicUser(user) });
}

// POST /api/auth/login
async function login(req, res) {
  const { email, password } = req.validated.body;
  const { rows } = await query('SELECT * FROM users WHERE email = $1', [email]);
  const user = rows[0];

  // Same message for "no user" and "wrong password" so attackers can't discover emails.
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    throw new ApiError(401, 'Invalid email or password');
  }
  if (!user.is_active) throw new ApiError(403, 'This account has been deactivated');

  req.user = { id: user.id, role: user.role };
  await audit(req, 'LOGIN', 'user', user.id);
  res.json({ token: signToken(user), user: toPublicUser(user) });
}

// GET /api/auth/me
async function me(req, res) {
  const { rows } = await query(
    `SELECT u.*, p.date_of_birth, p.gender, p.blood_group, p.address,
            d.specialization, d.license_no, d.experience_years, d.fee_cents, d.bio
     FROM users u
     LEFT JOIN patients p ON p.user_id = u.id
     LEFT JOIN doctors  d ON d.user_id = u.id
     WHERE u.id = $1`,
    [req.user.id]
  );
  const u = rows[0];
  if (!u || !u.is_active) throw new ApiError(401, 'Account not found or deactivated');

  const profile =
    u.role === 'patient'
      ? { dateOfBirth: u.date_of_birth, gender: u.gender, bloodGroup: u.blood_group, address: u.address }
      : u.role === 'doctor'
        ? { specialization: u.specialization, licenseNo: u.license_no, experienceYears: u.experience_years, feeCents: u.fee_cents, bio: u.bio }
        : {};
  res.json({ user: { ...toPublicUser(u), profile } });
}

module.exports = { register, login, me };
