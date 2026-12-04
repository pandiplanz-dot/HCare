const { query, withTransaction } = require('../db/pool');
const ApiError = require('../utils/ApiError');
const audit = require('../utils/audit');
const { nowInClinic } = require('../utils/time');
const { getSlots, PAYMENT_HOLD_MINUTES } = require('../services/slot.service');
const stripeService = require('../services/stripe.service');
const { createCheckoutForAppointment } = require('../services/payment.service');

const MAX_DAYS_AHEAD = 90;

const APPOINTMENT_SELECT = `
  SELECT a.id, a.appt_date, to_char(a.appt_time, 'HH24:MI') AS appt_time, a.status, a.reason,
         a.created_at, a.patient_id, pu.full_name AS patient_name, pu.phone AS patient_phone,
         a.doctor_id, du.full_name AS doctor_name, d.specialization, d.fee_cents,
         (SELECT p.status FROM payments p WHERE p.appointment_id = a.id
          ORDER BY p.created_at DESC LIMIT 1) AS payment_status,
         EXISTS (SELECT 1 FROM medical_records r WHERE r.appointment_id = a.id) AS has_record
  FROM appointments a
  JOIN users   pu ON pu.id     = a.patient_id
  JOIN doctors d  ON d.user_id = a.doctor_id
  JOIN users   du ON du.id     = a.doctor_id`;

const mapAppointment = (r) => ({
  id: r.id,
  date: r.appt_date,
  time: r.appt_time,
  status: r.status,
  reason: r.reason,
  createdAt: r.created_at,
  patient: { id: r.patient_id, fullName: r.patient_name, phone: r.patient_phone },
  doctor: { id: r.doctor_id, fullName: r.doctor_name, specialization: r.specialization },
  feeCents: r.fee_cents,
  paymentStatus: r.payment_status,
  hasRecord: r.has_record,
});

function canSeeAppointment(user, appt) {
  return user.role === 'admin' || appt.patient_id === user.id || appt.doctor_id === user.id;
}

async function findAppointment(id) {
  const { rows } = await query(`${APPOINTMENT_SELECT} WHERE a.id = $1`, [id]);
  return rows[0];
}

// POST /api/appointments   (patient) -> creates a held appointment + Stripe Checkout URL
async function create(req, res) {
  const { doctorId, date, time, reason } = req.validated.body;
  stripeService.getStripe(); // fail fast if payments are not configured

  const today = nowInClinic().date;
  const maxDate = new Date(`${today}T00:00:00Z`);
  maxDate.setUTCDate(maxDate.getUTCDate() + MAX_DAYS_AHEAD);
  if (date < today) throw new ApiError(400, 'Date cannot be in the past');
  if (date > maxDate.toISOString().slice(0, 10)) throw new ApiError(400, `You can book up to ${MAX_DAYS_AHEAD} days ahead`);

  const doctor = await query(
    'SELECT 1 FROM doctors d JOIN users u ON u.id = d.user_id WHERE d.user_id = $1 AND u.is_active',
    [doctorId]
  );
  if (!doctor.rowCount) throw new ApiError(404, 'Doctor not found');

  const slot = (await getSlots(doctorId, date)).find((s) => s.time === time);
  if (!slot) throw new ApiError(400, 'The doctor is not available at this time');
  if (!slot.available) throw new ApiError(409, 'This slot is already taken. Please choose another time.');

  const appointmentId = await withTransaction(async (client) => {
    // Release this slot if an earlier patient started paying but never finished.
    await client.query(
      `UPDATE appointments SET status = 'cancelled', updated_at = now()
       WHERE doctor_id = $1 AND appt_date = $2 AND appt_time = $3 AND status = 'pending_payment'
         AND created_at <= now() - make_interval(mins => $4)`,
      [doctorId, date, time, PAYMENT_HOLD_MINUTES]
    );
    try {
      const { rows } = await client.query(
        `INSERT INTO appointments (patient_id, doctor_id, appt_date, appt_time, reason)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [req.user.id, doctorId, date, time, reason || null]
      );
      return rows[0].id;
    } catch (err) {
      // Unique index hit = someone booked the same slot a moment ago (race condition).
      if (err.code === '23505') throw new ApiError(409, 'This slot was just taken. Please choose another time.');
      throw err;
    }
  });

  let checkoutUrl;
  try {
    checkoutUrl = await createCheckoutForAppointment(appointmentId);
  } catch (err) {
    // Couldn't start payment -> free the slot again.
    await query(`UPDATE appointments SET status = 'cancelled', updated_at = now() WHERE id = $1`, [appointmentId]);
    throw err;
  }

  await audit(req, 'CREATE', 'appointment', appointmentId);
  res.status(201).json({ appointment: mapAppointment(await findAppointment(appointmentId)), checkoutUrl });
}

// GET /api/appointments?status=   patient: own | doctor: own | admin: all
async function list(req, res) {
  const { status } = req.validated.query;
  const patientId = req.user.role === 'patient' ? req.user.id : null;
  const doctorId = req.user.role === 'doctor' ? req.user.id : null;
  const { rows } = await query(
    `${APPOINTMENT_SELECT}
     WHERE ($1::int IS NULL OR a.patient_id = $1)
       AND ($2::int IS NULL OR a.doctor_id = $2)
       AND ($3::text IS NULL OR a.status = $3)
     ORDER BY a.appt_date DESC, a.appt_time DESC
     LIMIT 200`,
    [patientId, doctorId, status ?? null]
  );
  res.json({ appointments: rows.map(mapAppointment) });
}

// GET /api/appointments/:id
async function getById(req, res) {
  const appt = await findAppointment(req.validated.params.id);
  if (!appt || !canSeeAppointment(req.user, appt)) throw new ApiError(404, 'Appointment not found');
  res.json({ appointment: mapAppointment(appt) });
}

// PATCH /api/appointments/:id/cancel  -> refunds automatically if already paid
async function cancel(req, res) {
  const id = req.validated.params.id;
  const appt = await findAppointment(id);
  if (!appt || !canSeeAppointment(req.user, appt)) throw new ApiError(404, 'Appointment not found');
  if (!['pending_payment', 'booked'].includes(appt.status)) {
    throw new ApiError(400, `A ${appt.status} appointment cannot be cancelled`);
  }
  const now = nowInClinic();
  const isPast = appt.appt_date < now.date || (appt.appt_date === now.date && appt.appt_time <= now.time);
  if (req.user.role === 'patient' && appt.status === 'booked' && isPast) {
    throw new ApiError(400, 'Past appointments cannot be cancelled');
  }

  const { rows: payments } = await query(
    `SELECT id, status, stripe_session_id, stripe_payment_intent_id FROM payments
     WHERE appointment_id = $1 AND status IN ('pending', 'paid')`,
    [id]
  );
  for (const p of payments) {
    if (p.status === 'paid') {
      await stripeService.refund(p.stripe_payment_intent_id);
      await query(`UPDATE payments SET status = 'refunded', updated_at = now() WHERE id = $1`, [p.id]);
    } else {
      await stripeService.expireSession(p.stripe_session_id);
      await query(`UPDATE payments SET status = 'expired', updated_at = now() WHERE id = $1`, [p.id]);
    }
  }

  await query(`UPDATE appointments SET status = 'cancelled', updated_at = now() WHERE id = $1`, [id]);
  await audit(req, 'CANCEL', 'appointment', id);
  res.json({
    message: payments.some((p) => p.status === 'paid') ? 'Appointment cancelled and payment refunded' : 'Appointment cancelled',
    appointment: mapAppointment(await findAppointment(id)),
  });
}

module.exports = { create, list, getById, cancel, findAppointment, mapAppointment };
