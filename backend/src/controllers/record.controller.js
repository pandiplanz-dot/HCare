const { query, withTransaction } = require('../db/pool');
const ApiError = require('../utils/ApiError');
const audit = require('../utils/audit');
const { assertCanAccessPatient } = require('../utils/access');

const RECORD_SELECT = `
  SELECT r.id, r.appointment_id, r.patient_id, r.doctor_id, r.diagnosis, r.notes, r.vitals, r.created_at,
         a.appt_date, pu.full_name AS patient_name, du.full_name AS doctor_name, d.specialization,
         COALESCE((
           SELECT json_agg(json_build_object(
                    'id', p.id, 'medicine', p.medicine, 'dosage', p.dosage, 'frequency', p.frequency,
                    'durationDays', p.duration_days, 'instructions', p.instructions) ORDER BY p.id)
           FROM prescriptions p WHERE p.record_id = r.id
         ), '[]'::json) AS prescriptions
  FROM medical_records r
  JOIN appointments a ON a.id      = r.appointment_id
  JOIN users   pu     ON pu.id     = r.patient_id
  JOIN users   du     ON du.id     = r.doctor_id
  JOIN doctors d      ON d.user_id = r.doctor_id`;

const mapRecord = (r) => ({
  id: r.id,
  appointmentId: r.appointment_id,
  appointmentDate: r.appt_date,
  diagnosis: r.diagnosis,
  notes: r.notes,
  vitals: r.vitals,
  createdAt: r.created_at,
  patient: { id: r.patient_id, fullName: r.patient_name },
  doctor: { id: r.doctor_id, fullName: r.doctor_name, specialization: r.specialization },
  prescriptions: r.prescriptions,
});

// POST /api/records   (doctor) - consultation notes + prescriptions, completes the appointment
async function create(req, res) {
  const { appointmentId, diagnosis, notes, vitals, prescriptions } = req.validated.body;

  const { rows } = await query('SELECT * FROM appointments WHERE id = $1', [appointmentId]);
  const appt = rows[0];
  if (!appt || appt.doctor_id !== req.user.id) throw new ApiError(404, 'Appointment not found');
  if (appt.status !== 'booked') {
    throw new ApiError(400, 'Records can only be added to booked (paid) appointments');
  }

  const recordId = await withTransaction(async (client) => {
    const { rows: rec } = await client.query(
      `INSERT INTO medical_records (appointment_id, patient_id, doctor_id, diagnosis, notes, vitals)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [appointmentId, appt.patient_id, req.user.id, diagnosis, notes || null, JSON.stringify(vitals)]
    );
    for (const p of prescriptions) {
      await client.query(
        `INSERT INTO prescriptions (record_id, medicine, dosage, frequency, duration_days, instructions)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [rec[0].id, p.medicine, p.dosage, p.frequency, p.durationDays, p.instructions || null]
      );
    }
    await client.query(`UPDATE appointments SET status = 'completed', updated_at = now() WHERE id = $1`, [appointmentId]);
    await audit(req, 'CREATE', 'medical_record', rec[0].id, client);
    return rec[0].id;
  });

  const { rows: created } = await query(`${RECORD_SELECT} WHERE r.id = $1`, [recordId]);
  res.status(201).json({ record: mapRecord(created[0]) });
}

// GET /api/records/patient/:id
async function listForPatient(req, res) {
  const patientId = req.validated.params.id;
  await assertCanAccessPatient(req.user, patientId);
  const { rows } = await query(`${RECORD_SELECT} WHERE r.patient_id = $1 ORDER BY r.created_at DESC`, [patientId]);
  await audit(req, 'VIEW', 'patient_records', patientId);
  res.json({ records: rows.map(mapRecord) });
}

// GET /api/records/:id
async function getById(req, res) {
  const { rows } = await query(`${RECORD_SELECT} WHERE r.id = $1`, [req.validated.params.id]);
  if (!rows[0]) throw new ApiError(404, 'Record not found');
  await assertCanAccessPatient(req.user, rows[0].patient_id);
  await audit(req, 'VIEW', 'medical_record', rows[0].id);
  res.json({ record: mapRecord(rows[0]) });
}

module.exports = { create, listForPatient, getById };
