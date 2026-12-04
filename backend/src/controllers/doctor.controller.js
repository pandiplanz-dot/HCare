const { query, withTransaction } = require('../db/pool');
const ApiError = require('../utils/ApiError');
const { getSlots } = require('../services/slot.service');
const { nowInClinic } = require('../utils/time');

const mapDoctor = (r) => ({
  id: r.user_id,
  fullName: r.full_name,
  email: r.email,
  phone: r.phone,
  specialization: r.specialization,
  licenseNo: r.license_no,
  experienceYears: r.experience_years,
  feeCents: r.fee_cents,
  bio: r.bio,
});

const DOCTOR_SELECT = `
  SELECT d.*, u.full_name, u.email, u.phone
  FROM doctors d JOIN users u ON u.id = d.user_id
  WHERE u.is_active = TRUE`;

// GET /api/doctors?specialization=&search=
async function list(req, res) {
  const { specialization, search } = req.validated.query;
  const { rows } = await query(
    `${DOCTOR_SELECT}
       AND ($1::text IS NULL OR d.specialization = $1)
       AND ($2::text IS NULL OR u.full_name ILIKE '%' || $2 || '%' OR d.specialization ILIKE '%' || $2 || '%')
     ORDER BY u.full_name`,
    [specialization ?? null, search ?? null]
  );
  res.json({ doctors: rows.map(mapDoctor) });
}

// GET /api/doctors/specializations
async function specializations(req, res) {
  const { rows } = await query('SELECT DISTINCT specialization FROM doctors ORDER BY specialization');
  res.json({ specializations: rows.map((r) => r.specialization) });
}

// GET /api/doctors/:id
async function getById(req, res) {
  const { rows } = await query(`${DOCTOR_SELECT} AND d.user_id = $1`, [req.validated.params.id]);
  if (!rows[0]) throw new ApiError(404, 'Doctor not found');
  res.json({ doctor: mapDoctor(rows[0]) });
}

// GET /api/doctors/:id/slots?date=YYYY-MM-DD
async function slots(req, res) {
  const { date } = req.validated.query;
  if (date < nowInClinic().date) throw new ApiError(400, 'Date cannot be in the past');
  const slotList = await getSlots(req.validated.params.id, date);
  res.json({ date, slots: slotList });
}

// GET /api/doctors/me/availability   (doctor)
async function getMyAvailability(req, res) {
  const { rows } = await query(
    `SELECT day_of_week, to_char(start_time, 'HH24:MI') AS start_time,
            to_char(end_time, 'HH24:MI') AS end_time, slot_minutes
     FROM doctor_availability WHERE doctor_id = $1 ORDER BY day_of_week, start_time`,
    [req.user.id]
  );
  res.json({
    slots: rows.map((r) => ({ dayOfWeek: r.day_of_week, startTime: r.start_time, endTime: r.end_time, slotMinutes: r.slot_minutes })),
  });
}

// PUT /api/doctors/me/availability   (doctor) - replaces the whole weekly schedule
async function updateMyAvailability(req, res) {
  const { slots: newSlots } = req.validated.body;
  await withTransaction(async (client) => {
    await client.query('DELETE FROM doctor_availability WHERE doctor_id = $1', [req.user.id]);
    for (const s of newSlots) {
      await client.query(
        `INSERT INTO doctor_availability (doctor_id, day_of_week, start_time, end_time, slot_minutes)
         VALUES ($1, $2, $3, $4, $5)`,
        [req.user.id, s.dayOfWeek, s.startTime, s.endTime, s.slotMinutes]
      );
    }
  });
  res.json({ message: 'Availability updated', slots: newSlots });
}

module.exports = { list, specializations, getById, slots, getMyAvailability, updateMyAvailability };
