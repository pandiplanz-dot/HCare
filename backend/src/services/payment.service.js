const { query, withTransaction } = require('../db/pool');
const ApiError = require('../utils/ApiError');
const stripeService = require('./stripe.service');

/** Creates a Stripe Checkout session for an appointment and stores a pending payment row. */
async function createCheckoutForAppointment(appointmentId) {
  const { rows } = await query(
    `SELECT a.id, a.appt_date, to_char(a.appt_time, 'HH24:MI') AS appt_time,
            d.fee_cents, d.specialization, du.full_name AS doctor_name, pu.email AS patient_email
     FROM appointments a
     JOIN doctors d  ON d.user_id  = a.doctor_id
     JOIN users   du ON du.id      = a.doctor_id
     JOIN users   pu ON pu.id      = a.patient_id
     WHERE a.id = $1`,
    [appointmentId]
  );
  const a = rows[0];
  if (!a) throw new ApiError(404, 'Appointment not found');

  const session = await stripeService.createCheckoutSession({
    appointmentId: a.id,
    amountCents: a.fee_cents,
    doctorName: a.doctor_name,
    specialization: a.specialization,
    date: a.appt_date,
    time: a.appt_time,
    patientEmail: a.patient_email,
  });

  await query(
    `INSERT INTO payments (appointment_id, stripe_session_id, amount_cents, currency)
     VALUES ($1, $2, $3, $4)`,
    [a.id, session.id, session.amount_total ?? a.fee_cents, session.currency]
  );
  return session.url;
}

/**
 * Called by the webhook AND by the success-page verify endpoint.
 * Idempotent: running it twice for the same session changes nothing the second time.
 */
async function markSessionPaid(session) {
  if (session.payment_status !== 'paid') return { status: 'unpaid' };
  const paymentIntentId =
    typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id;

  const result = await withTransaction(async (client) => {
    // FOR UPDATE locks the row so webhook + verify running together can't double-process.
    const { rows } = await client.query('SELECT * FROM payments WHERE stripe_session_id = $1 FOR UPDATE', [session.id]);
    const payment = rows[0];
    if (!payment) return { status: 'unknown' };
    if (payment.status === 'paid' || payment.status === 'refunded') {
      return { status: payment.status, appointmentId: payment.appointment_id };
    }

    await client.query(
      `UPDATE payments SET status = 'paid', stripe_payment_intent_id = $2, updated_at = now() WHERE id = $1`,
      [payment.id, paymentIntentId]
    );
    const { rows: appts } = await client.query('SELECT status FROM appointments WHERE id = $1 FOR UPDATE', [payment.appointment_id]);

    if (appts[0]?.status === 'pending_payment') {
      await client.query(`UPDATE appointments SET status = 'booked', updated_at = now() WHERE id = $1`, [payment.appointment_id]);
      return { status: 'paid', appointmentId: payment.appointment_id };
    }
    // Paid too late (appointment was cancelled / slot released) -> refund automatically.
    return { status: 'needs_refund', appointmentId: payment.appointment_id, paymentId: payment.id };
  });

  if (result.status === 'needs_refund') {
    await stripeService.refund(paymentIntentId);
    await query(`UPDATE payments SET status = 'refunded', updated_at = now() WHERE id = $1`, [result.paymentId]);
    return { status: 'refunded', appointmentId: result.appointmentId };
  }
  return result;
}

/** Checkout page expired without payment -> release the slot. */
async function markSessionExpired(session) {
  await withTransaction(async (client) => {
    const { rows } = await client.query(
      `UPDATE payments SET status = 'expired', updated_at = now()
       WHERE stripe_session_id = $1 AND status = 'pending'
       RETURNING appointment_id`,
      [session.id]
    );
    if (rows[0]) {
      await client.query(
        `UPDATE appointments SET status = 'cancelled', updated_at = now()
         WHERE id = $1 AND status = 'pending_payment'
           AND NOT EXISTS (SELECT 1 FROM payments WHERE appointment_id = $1 AND status = 'pending')`,
        [rows[0].appointment_id]
      );
    }
  });
}

module.exports = { createCheckoutForAppointment, markSessionPaid, markSessionExpired };
