import { useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client.js';
import StatusBadge from './StatusBadge.jsx';
import Alert from './Alert.jsx';
import { formatDate, formatMoney, formatTime } from '../utils/format.js';

/** Shared table for patients and doctors. `role` decides which actions are shown. */
export default function AppointmentList({ appointments, role, onChanged }) {
  const [busyId, setBusyId] = useState(null);
  const [message, setMessage] = useState({ type: '', text: '' });

  const payNow = async (id) => {
    setBusyId(id);
    try {
      const { data } = await api.post(`/payments/checkout/${id}`);
      window.location.href = data.checkoutUrl;
    } catch (err) {
      setMessage({ type: 'error', text: getErrorMessage(err) });
      setBusyId(null);
    }
  };

  const cancel = async (a) => {
    const refundNote = a.paymentStatus === 'paid' ? ' The payment will be refunded.' : '';
    if (!window.confirm(`Cancel this appointment on ${formatDate(a.date)} at ${formatTime(a.time)}?${refundNote}`)) return;
    setBusyId(a.id);
    try {
      const { data } = await api.patch(`/appointments/${a.id}/cancel`);
      setMessage({ type: 'success', text: data.message });
      onChanged?.();
    } catch (err) {
      setMessage({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setBusyId(null);
    }
  };

  if (!appointments.length) {
    return <p className="py-10 text-center text-slate-500">No appointments yet.</p>;
  }

  return (
    <>
      <Alert type={message.type}>{message.text}</Alert>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="py-2 pr-4">Date &amp; time</th>
              <th className="py-2 pr-4">{role === 'doctor' ? 'Patient' : 'Doctor'}</th>
              <th className="py-2 pr-4">Reason</th>
              <th className="py-2 pr-4">Status</th>
              <th className="py-2 pr-4">Payment</th>
              <th className="py-2 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {appointments.map((a) => (
              <tr key={a.id} className="align-top">
                <td className="py-3 pr-4 whitespace-nowrap">
                  <div className="font-medium">{formatDate(a.date)}</div>
                  <div className="text-slate-500">{formatTime(a.time)}</div>
                </td>
                <td className="py-3 pr-4">
                  {role === 'doctor' ? (
                    <div className="font-medium">{a.patient.fullName}</div>
                  ) : (
                    <>
                      <div className="font-medium">Dr. {a.doctor.fullName}</div>
                      <div className="text-slate-500">{a.doctor.specialization}</div>
                    </>
                  )}
                </td>
                <td className="max-w-xs py-3 pr-4 text-slate-600">{a.reason || '-'}</td>
                <td className="py-3 pr-4"><StatusBadge status={a.status} /></td>
                <td className="py-3 pr-4">
                  <StatusBadge status={a.paymentStatus} />
                  <div className="text-xs text-slate-500">{formatMoney(a.feeCents)}</div>
                </td>
                <td className="py-3">
                  <div className="flex flex-wrap justify-end gap-2">
                    {role === 'patient' && a.status === 'pending_payment' && (
                      <button className="btn-primary btn-sm" disabled={busyId === a.id} onClick={() => payNow(a.id)}>Pay now</button>
                    )}
                    {role === 'doctor' && a.status === 'booked' && (
                      <Link to={`/doctor/appointments/${a.id}/record`} className="btn-primary btn-sm">Write record</Link>
                    )}
                    {role === 'doctor' && a.status !== 'pending_payment' && a.status !== 'cancelled' && (
                      <Link to={`/doctor/patients/${a.patient.id}`} state={{ patientName: a.patient.fullName }} className="btn-secondary btn-sm">
                        History
                      </Link>
                    )}
                    {['pending_payment', 'booked'].includes(a.status) && (
                      <button className="btn-danger btn-sm" disabled={busyId === a.id} onClick={() => cancel(a)}>Cancel</button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
