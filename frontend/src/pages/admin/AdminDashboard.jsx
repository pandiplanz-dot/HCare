import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../../api/client.js';
import Tabs from '../../components/Tabs.jsx';
import Spinner from '../../components/Spinner.jsx';
import Alert from '../../components/Alert.jsx';
import AppointmentList from '../../components/AppointmentList.jsx';
import { formatDateTime, formatMoney } from '../../utils/format.js';

const TABS = [
  { id: 'users', label: 'Users' },
  { id: 'appointments', label: 'Appointments' },
  { id: 'audit', label: 'Audit log' },
];

function StatCard({ label, value }) {
  return (
    <div className="card">
      <p className="text-xs font-medium uppercase text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-slate-900">{value}</p>
    </div>
  );
}

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [tab, setTab] = useState('users');
  const [roleFilter, setRoleFilter] = useState('');
  const [users, setUsers] = useState(null);
  const [appointments, setAppointments] = useState(null);
  const [logs, setLogs] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/admin/stats').then(({ data }) => setStats(data.stats)).catch((err) => setError(getErrorMessage(err)));
  }, []);

  const loadUsers = useCallback(() => {
    api.get('/admin/users', { params: { role: roleFilter || undefined } }).then(({ data }) => setUsers(data.users)).catch((err) => setError(getErrorMessage(err)));
  }, [roleFilter]);

  const loadAppointments = useCallback(() => {
    api.get('/appointments').then(({ data }) => setAppointments(data.appointments)).catch((err) => setError(getErrorMessage(err)));
  }, []);

  useEffect(() => {
    if (tab === 'users') loadUsers();
    if (tab === 'appointments') loadAppointments();
    if (tab === 'audit') api.get('/admin/audit-logs').then(({ data }) => setLogs(data.logs)).catch((err) => setError(getErrorMessage(err)));
  }, [tab, loadUsers, loadAppointments]);

  const toggleUser = async (u) => {
    if (!window.confirm(`${u.isActive ? 'Deactivate' : 'Activate'} ${u.fullName}?`)) return;
    try {
      await api.patch(`/admin/users/${u.id}/status`, { isActive: !u.isActive });
      loadUsers();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <main className="container-page">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title mb-0">Admin dashboard</h1>
        <Link to="/admin/doctors/new" className="btn-primary">+ Add doctor</Link>
      </div>
      <Alert>{error}</Alert>

      {stats && (
        <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
          <StatCard label="Patients" value={stats.patients} />
          <StatCard label="Doctors" value={stats.doctors} />
          <StatCard label="Today" value={stats.today} />
          <StatCard label="Upcoming" value={stats.upcoming} />
          <StatCard label="Completed" value={stats.completed} />
          <StatCard label="Revenue" value={formatMoney(stats.revenueCents)} />
        </div>
      )}

      <div className="card">
        <Tabs tabs={TABS} active={tab} onChange={setTab} />

        {tab === 'users' && (
          <>
            <select className="input mb-4 max-w-xs" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
              <option value="">All roles</option>
              <option value="patient">Patients</option>
              <option value="doctor">Doctors</option>
              <option value="admin">Admins</option>
            </select>
            {!users ? <Spinner /> : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-sm">
                  <thead className="border-b text-xs uppercase text-slate-500">
                    <tr><th className="py-2">Name</th><th>Email</th><th>Role</th><th>Joined</th><th>Status</th><th /></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td className="py-2 font-medium">{u.fullName}</td>
                        <td>{u.email}</td>
                        <td className="capitalize">{u.role}</td>
                        <td>{formatDateTime(u.createdAt)}</td>
                        <td>{u.isActive ? <span className="text-green-700">Active</span> : <span className="text-slate-400">Inactive</span>}</td>
                        <td className="text-right">
                          {u.role !== 'admin' && (
                            <button className={u.isActive ? 'btn-danger btn-sm' : 'btn-secondary btn-sm'} onClick={() => toggleUser(u)}>
                              {u.isActive ? 'Deactivate' : 'Activate'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {tab === 'appointments' && (appointments ? <AppointmentList appointments={appointments} role="admin" onChanged={loadAppointments} /> : <Spinner />)}

        {tab === 'audit' && (!logs ? <Spinner /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="border-b text-xs uppercase text-slate-500">
                <tr><th className="py-2">When</th><th>User</th><th>Action</th><th>Entity</th><th>IP</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2 whitespace-nowrap">{formatDateTime(l.createdAt)}</td>
                    <td>{l.user ? `${l.user.fullName} (${l.user.role})` : '-'}</td>
                    <td className="font-mono text-xs">{l.action}</td>
                    <td>{l.entity} #{l.entityId}</td>
                    <td className="text-slate-500">{l.ip}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
    </main>
  );
}
