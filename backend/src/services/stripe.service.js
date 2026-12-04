const Stripe = require('stripe');
const config = require('../config/env');
const ApiError = require('../utils/ApiError');

let stripe = null;

/** Lazily creates the Stripe client so the app still starts without Stripe keys. */
function getStripe() {
  if (!config.stripe.secretKey || config.stripe.secretKey === 'sk_test_xxx') {
    throw new ApiError(503, 'Payments are not configured. Set STRIPE_SECRET_KEY in backend/.env');
  }
  if (!stripe) stripe = new Stripe(config.stripe.secretKey);
  return stripe;
}

/** Hosted Stripe Checkout page: card details never touch our server (PCI-friendly). */
function createCheckoutSession({ appointmentId, amountCents, doctorName, specialization, date, time, patientEmail }) {
  return getStripe().checkout.sessions.create({
    mode: 'payment',
    customer_email: patientEmail,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: config.stripe.currency,
          unit_amount: amountCents,
          product_data: {
            name: `Consultation with Dr. ${doctorName}`,
            description: `${specialization} - ${date} at ${time}`,
          },
        },
      },
    ],
    metadata: { appointmentId: String(appointmentId) },
    payment_intent_data: { metadata: { appointmentId: String(appointmentId) } },
    success_url: `${config.clientUrls[0]}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${config.clientUrls[0]}/payment/cancel?appointment_id=${appointmentId}`,
    expires_at: Math.floor(Date.now() / 1000) + 30 * 60, // Stripe minimum is 30 minutes
  });
}

const retrieveSession = (sessionId) => getStripe().checkout.sessions.retrieve(sessionId);

const refund = (paymentIntentId) => getStripe().refunds.create({ payment_intent: paymentIntentId });

/** Best effort: stop an open Checkout page from being paid (e.g. appointment cancelled). */
async function expireSession(sessionId) {
  try {
    await getStripe().checkout.sessions.expire(sessionId);
  } catch {
    // already expired / completed - nothing to do
  }
}

function constructWebhookEvent(rawBody, signature) {
  if (!config.stripe.webhookSecret || config.stripe.webhookSecret === 'whsec_xxx') {
    throw new ApiError(503, 'Stripe webhook secret is not configured');
  }
  try {
    return getStripe().webhooks.constructEvent(rawBody, signature, config.stripe.webhookSecret);
  } catch {
    throw new ApiError(400, 'Webhook signature verification failed');
  }
}

module.exports = { getStripe, createCheckoutSession, retrieveSession, refund, expireSession, constructWebhookEvent };
