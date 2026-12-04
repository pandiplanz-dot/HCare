const { query } = require('../db/pool');
const { nowInClinic, toMinutes, toHHMM, dayOfWeek } = require('../utils/time');

// An unpaid appointment holds its slot for this long. Stripe Checkout sessions
// expire after 30 minutes, so 35 gives a small safety margin.
const PAYMENT_HOLD_MINUTES = 35;

/**
 * Builds the list of bookable time slots for a doctor on a date:
 * weekly availability -> split into slots -> remove past times and taken slots.
 */
async function getSlots(doctorId, date) {
  const now = nowInClinic();
  if (date < now.date) return [];

  const { rows: ranges } = await query(
    `SELECT to_char(start_time, 'HH24:MI') AS start_time,
            to_char(end_time,   'HH24:MI') AS end_time,
            slot_minutes
     FROM doctor_availability
     WHERE doctor_id = $1 AND day_of_week = $2
     ORDER BY start_time`,
    [doctorId, dayOfWeek(date)]
  );
  if (!ranges.length) return [];

  const { rows: taken } = await query(
    `SELECT to_char(appt_time, 'HH24:MI') AS time
     FROM appointments
     WHERE doctor_id = $1 AND appt_date = $2
       AND (status IN ('booked', 'completed')
            OR (status = 'pending_payment' AND created_at > now() - make_interval(mins => $3)))`,
    [doctorId, date, PAYMENT_HOLD_MINUTES]
  );
  const takenSet = new Set(taken.map((r) => r.time));

  const slots = new Map();
  for (const r of ranges) {
    const end = toMinutes(r.end_time);
    for (let m = toMinutes(r.start_time); m + r.slot_minutes <= end; m += r.slot_minutes) {
      const time = toHHMM(m);
      if (date === now.date && time <= now.time) continue; // already passed today
      slots.set(time, { time, available: !takenSet.has(time) });
    }
  }
  return [...slots.values()].sort((a, b) => a.time.localeCompare(b.time));
}

module.exports = { getSlots, PAYMENT_HOLD_MINUTES };
