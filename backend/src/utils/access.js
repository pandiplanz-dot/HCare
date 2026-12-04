const { query } = require('../db/pool');
const ApiError = require('./ApiError');

/**
 * Who may see a patient's medical data?
 *  - admin: yes
 *  - patient: only themselves
 *  - doctor: only patients they have a booked/completed appointment with
 */
async function canAccessPatient(user, patientId) {
  if (user.role === 'admin') return true;
  if (user.role === 'patient') return user.id === patientId;
  if (user.role === 'doctor') {
    const { rowCount } = await query(
      `SELECT 1 FROM appointments
       WHERE doctor_id = $1 AND patient_id = $2 AND status IN ('booked', 'completed')
       LIMIT 1`,
      [user.id, patientId]
    );
    return rowCount > 0;
  }
  return false;
}

async function assertCanAccessPatient(user, patientId) {
  if (!(await canAccessPatient(user, patientId))) {
    throw new ApiError(403, "You do not have access to this patient's data");
  }
}

module.exports = { canAccessPatient, assertCanAccessPatient };
