import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { getErrorMessage } from '../../api/client.js';
import Alert from '../../components/Alert.jsx';

const initial = {
  fullName: '', email: '', phone: '', password: '', specialization: '', licenseNo: '', experienceYears: 0, fee: 50, bio: '',
};

export default function AddDoctor() {
  const navigate = useNavigate();
  const [form, setForm] = useState(initial);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await api.post('/admin/doctors', form);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
      setSaving(false);
    }
  };

  return (
    <main className="container-page max-w-2xl">
      <Link to="/admin" className="text-sm text-teal-700">&larr; Back to dashboard</Link>
      <h1 className="page-title mt-2">Add a doctor</h1>
      <div className="card">
        <Alert>{error}</Alert>
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="fullName">Full name (without "Dr.")</label><input id="fullName" required className="input" value={form.fullName} onChange={set('fullName')} /></div>
          <div><label className="label" htmlFor="email">Login email</label><input id="email" type="email" required className="input" value={form.email} onChange={set('email')} /></div>
          <div><label className="label" htmlFor="phone">Phone</label><input id="phone" className="input" value={form.phone} onChange={set('phone')} /></div>
          <div><label className="label" htmlFor="password">Temporary password</label><input id="password" type="password" required autoComplete="new-password" className="input" value={form.password} onChange={set('password')} /></div>
          <div><label className="label" htmlFor="spec">Specialization</label><input id="spec" required className="input" value={form.specialization} onChange={set('specialization')} /></div>
          <div><label className="label" htmlFor="license">License number</label><input id="license" required className="input" value={form.licenseNo} onChange={set('licenseNo')} /></div>
          <div><label className="label" htmlFor="exp">Experience (years)</label><input id="exp" type="number" min={0} className="input" value={form.experienceYears} onChange={set('experienceYears')} /></div>
          <div><label className="label" htmlFor="fee">Consultation fee ($)</label><input id="fee" type="number" min={1} step="0.01" required className="input" value={form.fee} onChange={set('fee')} /></div>
          <div className="sm:col-span-2"><label className="label" htmlFor="bio">Bio</label><textarea id="bio" rows={3} className="input" value={form.bio} onChange={set('bio')} /></div>
          <p className="text-xs text-slate-500 sm:col-span-2">The doctor gets a default Mon-Fri 9:00-17:00 schedule, which they can change after logging in.</p>
          <button className="btn-primary sm:col-span-2" disabled={saving}>{saving ? 'Creating...' : 'Create doctor'}</button>
        </form>
      </div>
    </main>
  );
}
