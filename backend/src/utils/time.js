const { clinicTimezone } = require('../config/env');

/** Current date ('YYYY-MM-DD') and time ('HH:MM') in the clinic's timezone. */
function nowInClinic() {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: clinicTimezone,
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    })
      .formatToParts(new Date())
      .map((p) => [p.type, p.value])
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

const toHHMM = (minutes) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** 0 = Sunday ... 6 = Saturday, for a 'YYYY-MM-DD' string (timezone-safe). */
const dayOfWeek = (date) => new Date(`${date}T00:00:00Z`).getUTCDay();

module.exports = { nowInClinic, toMinutes, toHHMM, dayOfWeek };
