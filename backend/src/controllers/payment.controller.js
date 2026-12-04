const { query } = require('../db/pool');
const ApiError = require('../utils/ApiError');
const { PAYMENT_HOLD_MINUTES } = require('../services/slot.service');
const stripeService = require('../services/stripe.service');
const paymentService = require('../services/payment.service');

// POST /api/payments/checkout/:id   (patient) - "Pay now" for an unpaid appointment
async function checkout(req, res) {
  const { rows } = await query(
    `SELECT id, patient_id, status, created_at > now() - make_interval(mins => $2) AS within_hold
     FROM appointments WHERE id = $1`,
    [req.validated.params.id, PAYMENT_HOLD_MINUTES]
  );
  const appt = rows[0];
  if (!appt || appt.patient_id !== req.user.id) throw new ApiError(404, 'Appointment not found');
  if (appt.status !== 'pending_payment') throw new ApiError(400, 'This appointment does not need payment');
  if (!appt.within_hold) throw new ApiError(400, 'The payment window has expired. Please book the slot again.');

  const checkoutUrl = await paymentService.createCheckoutForAppointment(appt.id);
  res.json({ checkoutUrl });
}

// GET /api/payments/verify?session_id=   (patient) - called by the success page.
// Means payments still confirm locally even when the webhook isn't reachable.
async function verify(req, res) {
  const sessionId = req.validated.query.session_id;
  const { rows } = await query(
    `SELECT p.appointment_id, a.patient_id FROM payments p
     JOIN appointments a ON a.id = p.appointment_id
     WHERE p.stripe_session_id = $1`,
    [sessionId]
  );
  const payment = rows[0];
  if (!payment || (payment.patient_id !== req.user.id && req.user.role !== 'admin')) {
    throw new ApiError(404, 'Payment not found');
  }

  const session = await stripeService.retrieveSession(sessionId);
  const result = await paymentService.markSessionPaid(session);
  res.json({ status: result.status, appointmentId: payment.appointment_id });
}

// POST /api/payments/webhook   (called by Stripe, verified by signature - no JWT)
async function webhook(req, res) {
  const event = stripeService.constructWebhookEvent(req.body, req.headers['stripe-signature']);

  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded':
      await paymentService.markSessionPaid(event.data.object);
      break;
    case 'checkout.session.expired':
    case 'checkout.session.async_payment_failed':
      await paymentService.markSessionExpired(event.data.object);
      break;
    default:
      break; // ignore other events
  }
  res.json({ received: true });
}

module.exports = { checkout, verify, webhook };
