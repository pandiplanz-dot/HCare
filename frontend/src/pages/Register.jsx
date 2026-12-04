import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { getErrorMessage } from '../api/client.js';
import Alert from '../components/Alert.jsx';
import { localDate } from '../utils/format.js';

const initial = { fullName: '', email: '', phone: '', dateOfBirth: '', gender: '', password: '', confirmPassword: '' };

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(initial);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirmPassword) return setError('Passwords do not match');
    setError('');
    setSubmitting(true);
    try {
      // eslint-disable-next-line no-unused-vars
      const { confirmPassword, ...payload } = form;
      await register(payload);
      navigate('/patient', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="container-page max-w-lg">
      <div className="card">
        <h1 className="page-title mb-2">Create your patient account</h1>
        <p className="mb-6 text-sm text-slate-500">Book appointments and keep your records in one place.</p>
        <Alert>{error}</Alert>
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="fullName">Full name</label>
            <input id="fullName" required className="input" value={form.fullName} onChange={set('fullName')} />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="email">Email</label>
            <input id="email" type="email" required autoComplete="email" className="input" value={form.email} onChange={set('email')} />
          </div>
          <div>
            <label className="label" htmlFor="phone">Phone</label>
            <input id="phone" className="input" value={form.phone} onChange={set('phone')} />
          </div>
          <div>
            <label className="label" htmlFor="dob">Date of birth</label>
            <input id="dob" type="date" max={localDate()} className="input" value={form.dateOfBirth} onChange={set('dateOfBirth')} />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="gender">Gender</label>
            <select id="gender" className="input" value={form.gender} onChange={set('gender')}>
              <option value="">Prefer not to say</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="password">Password</label>
            <input id="password" type="password" required autoComplete="new-password" className="input" value={form.password} onChange={set('password')} />
          </div>
          <div>
            <label className="label" htmlFor="confirm">Confirm password</label>
            <input id="confirm" type="password" required autoComplete="new-password" className="input" value={form.confirmPassword} onChange={set('confirmPassword')} />
          </div>
          <p className="text-xs text-slate-500 sm:col-span-2">At least 8 characters with an uppercase letter, a lowercase letter and a number.</p>
          <button className="btn-primary sm:col-span-2" disabled={submitting}>
            {submitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>
        <p className="mt-4 text-center text-sm text-slate-500">
          Already registered? <Link to="/login" className="font-medium text-teal-700">Log in</Link>
        </p>
      </div>
    </main>
  );
}
