import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../../api/client.js';
import Spinner from '../../components/Spinner.jsx';
import Alert from '../../components/Alert.jsx';
import { DAYS } from '../../utils/format.js';

export default function Availability() {
  const [slots, setSlots] = useState(null);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/doctors/me/availability').then(({ data }) => setSlots(data.slots)).catch((err) => setMessage({ type: 'error', text: getErrorMessage(err) }));
  }, []);

  const update = (i, field, value) => setSlots((list) => list.map((s, j) => (j === i ? { ...s, [field]: value } : s)));
  const add = () => setSlots([...slots, { dayOfWeek: 1, startTime: '09:00', endTime: '17:00', slotMinutes: 30 }]);

  const save = async () => {
    setSaving(true);
    try {
      await api.put('/doctors/me/availability', { slots });
      setMessage({ type: 'success', text: 'Availability saved' });
    } catch (err) {
      setMessage({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  if (!slots) return <Spinner />;

  return (
    <main className="container-page max-w-3xl">
      <Link to="/doctor" className="text-sm text-teal-700">&larr; Back to appointments</Link>
      <h1 className="page-title mt-2">Weekly availability</h1>
      <Alert type={message.type}>{message.text}</Alert>

      <div className="card space-y-3">
        {slots.length === 0 && <p className="text-sm text-slate-500">No working hours set; patients cannot book you yet.</p>}
        {slots.map((s, i) => (
          <div key={i} className="grid items-end gap-2 sm:grid-cols-5">
            <div><label className="label">Day</label>
              <select className="input" value={s.dayOfWeek} onChange={(e) => update(i, 'dayOfWeek', Number(e.target.value))}>
                {DAYS.map((d, n) => <option key={d} value={n}>{d}</option>)}
              </select></div>
            <div><label className="label">From</label>
              <input type="time" className="input" value={s.startTime} onChange={(e) => update(i, 'startTime', e.target.value)} /></div>
            <div><label className="label">To</label>
              <input type="time" className="input" value={s.endTime} onChange={(e) => update(i, 'endTime', e.target.value)} /></div>
            <div><label className="label">Slot (min)</label>
              <select className="input" value={s.slotMinutes} onChange={(e) => update(i, 'slotMinutes', Number(e.target.value))}>
                {[15, 20, 30, 45, 60].map((m) => <option key={m} value={m}>{m}</option>)}
              </select></div>
            <button className="btn-danger" onClick={() => setSlots(slots.filter((_, j) => j !== i))}>Remove</button>
          </div>
        ))}
        <div className="flex gap-3 pt-2">
          <button className="btn-secondary" onClick={add}>+ Add hours</button>
          <button className="btn-primary" onClick={save} disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
        </div>
      </div>
    </main>
  );
}
