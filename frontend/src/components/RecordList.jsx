import { useEffect, useState } from 'react';
import api, { getErrorMessage } from '../api/client.js';
import Spinner from './Spinner.jsx';
import Alert from './Alert.jsx';
import { formatDate } from '../utils/format.js';

const vitalLabels = { bloodPressure: 'BP', heartRate: 'Heart rate', temperature: 'Temp (°C)', weightKg: 'Weight (kg)' };

/** Medical records + prescriptions for one patient. */
export default function RecordList({ patientId }) {
  const [records, setRecords] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get(`/records/patient/${patientId}`)
      .then(({ data }) => setRecords(data.records))
      .catch((err) => setError(getErrorMessage(err)));
  }, [patientId]);

  if (error) return <Alert>{error}</Alert>;
  if (!records) return <Spinner />;
  if (!records.length) return <p className="py-10 text-center text-slate-500">No medical records yet.</p>;

  return (
    <div className="space-y-4">
      <div className="no-print flex justify-end">
        <button className="btn-secondary btn-sm" onClick={() => window.print()}>Print / save as PDF</button>
      </div>
      {records.map((r) => (
        <article key={r.id} className="rounded-lg border border-slate-200 p-4">
          <header className="flex flex-wrap justify-between gap-2">
            <div>
              <h3 className="font-semibold text-slate-900">{r.diagnosis}</h3>
              <p className="text-sm text-slate-500">
                Dr. {r.doctor.fullName} · {r.doctor.specialization} · {formatDate(r.appointmentDate)}
              </p>
            </div>
          </header>

          {Object.keys(r.vitals || {}).length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {Object.entries(r.vitals).map(([k, v]) => (
                <span key={k} className="rounded-md bg-slate-100 px-2 py-1 text-xs">
                  {vitalLabels[k] || k}: <strong>{v}</strong>
                </span>
              ))}
            </div>
          )}

          {r.notes && <p className="mt-3 whitespace-pre-line text-sm text-slate-700">{r.notes}</p>}

          {r.prescriptions.length > 0 && (
            <div className="mt-4 overflow-x-auto">
              <p className="mb-1 text-xs font-semibold uppercase text-slate-500">Prescription</p>
              <table className="w-full min-w-[480px] text-sm">
                <thead className="text-left text-xs text-slate-500">
                  <tr><th className="py-1">Medicine</th><th>Dosage</th><th>Frequency</th><th>Days</th><th>Instructions</th></tr>
                </thead>
                <tbody>
                  {r.prescriptions.map((p) => (
                    <tr key={p.id} className="border-t border-slate-100">
                      <td className="py-1 font-medium">{p.medicine}</td>
                      <td>{p.dosage}</td>
                      <td>{p.frequency}</td>
                      <td>{p.durationDays}</td>
                      <td className="text-slate-600">{p.instructions || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
