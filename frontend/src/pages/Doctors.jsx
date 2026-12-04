import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client.js';
import Spinner from '../components/Spinner.jsx';
import Alert from '../components/Alert.jsx';
import { formatMoney } from '../utils/format.js';

export default function Doctors() {
  const [doctors, setDoctors] = useState([]);
  const [specializations, setSpecializations] = useState([]);
  const [filters, setFilters] = useState({ search: '', specialization: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/doctors/specializations').then(({ data }) => setSpecializations(data.specializations)).catch(() => {});
  }, []);

  // Debounce the search box so we don't call the API on every keystroke.
  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(true);
      api
        .get('/doctors', { params: { search: filters.search || undefined, specialization: filters.specialization || undefined } })
        .then(({ data }) => { setDoctors(data.doctors); setError(''); })
        .catch((err) => setError(getErrorMessage(err)))
        .finally(() => setLoading(false));
    }, 300);
    return () => clearTimeout(timer);
  }, [filters]);

  return (
    <main className="container-page">
      <h1 className="page-title">Find a doctor</h1>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row">
        <input className="input sm:max-w-sm" placeholder="Search by name or specialty"
          value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} />
        <select className="input sm:max-w-xs" value={filters.specialization}
          onChange={(e) => setFilters({ ...filters, specialization: e.target.value })}>
          <option value="">All specializations</option>
          {specializations.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      <Alert>{error}</Alert>
      {loading ? (
        <Spinner />
      ) : doctors.length === 0 ? (
        <p className="py-12 text-center text-slate-500">No doctors match your search.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {doctors.map((d) => (
            <div key={d.id} className="card flex flex-col">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-teal-100 text-lg font-bold text-teal-700">
                  {d.fullName.charAt(0)}
                </div>
                <div>
                  <h2 className="font-semibold text-slate-900">Dr. {d.fullName}</h2>
                  <p className="text-sm text-teal-700">{d.specialization}</p>
                </div>
              </div>
              <p className="mt-3 line-clamp-2 flex-1 text-sm text-slate-600">{d.bio}</p>
              <div className="mt-4 flex items-center justify-between">
                <span className="text-sm text-slate-500">{d.experienceYears} yrs · {formatMoney(d.feeCents)}</span>
                <Link to={`/doctors/${d.id}`} className="btn-primary btn-sm">Book</Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
