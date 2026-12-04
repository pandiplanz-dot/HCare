import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import AppointmentList from '../../components/AppointmentList.jsx';
import Spinner from '../../components/Spinner.jsx';
import Alert from '../../components/Alert.jsx';
import { localDate } from '../../utils/format.js';

export default function DoctorDashboard() {
  const { user } = useAuth();
  const [status, setStatus] = useState('booked');
  const [appointments, setAppointments] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setAppointments(null);
    api
      .get('/appointments', { params: { status: status || undefined } })
      .then(({ data }) => {
        // Upcoming list reads better oldest-first.
        const list = status === 'booked' ? [...data.appointments].reverse() : data.appointments;
        setAppointments(list);
      })
      .catch((err) => setError(getErrorMessage(err)));
  }, [status]);

  useEffect(load, [load]);

  const today = localDate();
  const todayCount = appointments?.filter((a) => a.date === today && a.status === 'booked').length ?? 0;

  return (
    <main className="container-page">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="page-title mb-1">Dr. {user.fullName}</h1>
          {status === 'booked' && appointments && (
            <p className="text-sm text-slate-500">{todayCount} appointment{todayCount === 1 ? '' : 's'} today</p>
          )}
        </div>
        <Link to="/doctor/availability" className="btn-secondary">🗓 Manage availability</Link>
      </div>

      <div className="card">
        <div className="mb-4 flex items-center gap-3">
          <label className="label mb-0" htmlFor="status">Show</label>
          <select id="status" className="input max-w-xs" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="booked">Upcoming (paid)</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
            <option value="">All</option>
          </select>
        </div>
        <Alert>{error}</Alert>
        {appointments ? <AppointmentList appointments={appointments} role="doctor" onChanged={load} /> : !error && <Spinner />}
      </div>
    </main>
  );
}
