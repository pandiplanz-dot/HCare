import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { getErrorMessage } from '../../api/client.js';
import Spinner from '../../components/Spinner.jsx';
import Alert from '../../components/Alert.jsx';
import { formatDate, formatTime } from '../../utils/format.js';

const emptyRx = { medicine: '', dosage: '', frequency: '', durationDays: 5, instructions: '' };

export default function WriteRecord() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [appointment, setAppointment] = useState(null);
  const [form, setForm] = useState({ diagnosis: '', notes: '' });
  const [vitals, setVitals] = useState({ bloodPressure: '', heartRate: '', temperature: '', weightKg: '' });
  const [prescriptions, setPrescriptions] = useState([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get(`/appointments/${id}`).then(({ data }) => setAppointment(data.appointment)).catch((err) => setError(getErrorMessage(err)));
  }, [id]);

  const updateRx = (index, field, value) =>
    setPrescriptions((list) => list.map((p, i) => (i === index ? { ...p, [field]: value } : p)));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    // Only send vitals the doctor actually filled in.
    const filledVitals = Object.fromEntries(Object.entries(vitals).filter(([, v]) => v !== ''));
    try {
      await api.post('/records', { appointmentId: Number(id), ...form, vitals: filledVitals, prescriptions });
      navigate('/doctor', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
      setSaving(false);
    }
  };

  if (!appointment && !error) return <Spinner />;

  return (
    <main className="container-page max-w-3xl">
      <Link to="/doctor" className="text-sm text-teal-700">&larr; Back to appointments</Link>
      <h1 className="page-title mt-2">Consultation record</h1>
      <Alert>{error}</Alert>

      {appointment && (
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="card">
            <p className="font-semibold">{appointment.patient.fullName}</p>
            <p className="text-sm text-slate-500">
              {formatDate(appointment.date)} at {formatTime(appointment.time)} · Reason: {appointment.reason || 'not given'}
            </p>
            {appointment.status !== 'booked' && (
              <p className="mt-2 text-sm text-amber-700">This appointment is {appointment.status}; a record can only be added to a booked appointment.</p>
            )}
          </div>

          <div className="card grid gap-4 sm:grid-cols-4">
            <h2 className="font-semibold sm:col-span-4">Vitals</h2>
            <div><label className="label" htmlFor="bp">Blood pressure</label>
              <input id="bp" className="input" placeholder="120/80" value={vitals.bloodPressure} onChange={(e) => setVitals({ ...vitals, bloodPressure: e.target.value })} /></div>
            <div><label className="label" htmlFor="hr">Heart rate</label>
              <input id="hr" type="number" className="input" placeholder="72" value={vitals.heartRate} onChange={(e) => setVitals({ ...vitals, heartRate: e.target.value })} /></div>
            <div><label className="label" htmlFor="temp">Temp (°C)</label>
              <input id="temp" type="number" step="0.1" className="input" placeholder="36.8" value={vitals.temperature} onChange={(e) => setVitals({ ...vitals, temperature: e.target.value })} /></div>
            <div><label className="label" htmlFor="wt">Weight (kg)</label>
              <input id="wt" type="number" step="0.1" className="input" value={vitals.weightKg} onChange={(e) => setVitals({ ...vitals, weightKg: e.target.value })} /></div>
          </div>

          <div className="card space-y-4">
            <div><label className="label" htmlFor="diagnosis">Diagnosis *</label>
              <input id="diagnosis" required minLength={2} className="input" value={form.diagnosis} onChange={(e) => setForm({ ...form, diagnosis: e.target.value })} /></div>
            <div><label className="label" htmlFor="notes">Clinical notes</label>
              <textarea id="notes" rows={4} className="input" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
          </div>

          <div className="card space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Prescription</h2>
              <button type="button" className="btn-secondary btn-sm" onClick={() => setPrescriptions([...prescriptions, { ...emptyRx }])}>+ Add medicine</button>
            </div>
            {prescriptions.length === 0 && <p className="text-sm text-slate-500">No medicines added.</p>}
            {prescriptions.map((p, i) => (
              <div key={i} className="grid gap-2 rounded-lg bg-slate-50 p-3 sm:grid-cols-6">
                <input required placeholder="Medicine" className="input sm:col-span-2" value={p.medicine} onChange={(e) => updateRx(i, 'medicine', e.target.value)} />
                <input required placeholder="Dosage (500mg)" className="input" value={p.dosage} onChange={(e) => updateRx(i, 'dosage', e.target.value)} />
                <input required placeholder="Frequency (2x/day)" className="input" value={p.frequency} onChange={(e) => updateRx(i, 'frequency', e.target.value)} />
                <input required type="number" min={1} max={365} placeholder="Days" className="input" value={p.durationDays} onChange={(e) => updateRx(i, 'durationDays', e.target.value)} />
                <button type="button" className="btn-danger btn-sm" onClick={() => setPrescriptions(prescriptions.filter((_, j) => j !== i))}>Remove</button>
                <input placeholder="Instructions (after food...)" className="input sm:col-span-6" value={p.instructions} onChange={(e) => updateRx(i, 'instructions', e.target.value)} />
              </div>
            ))}
          </div>

          <button className="btn-primary" disabled={saving || appointment.status !== 'booked'}>
            {saving ? 'Saving...' : 'Save record & complete appointment'}
          </button>
        </form>
      )}
    </main>
  );
}
