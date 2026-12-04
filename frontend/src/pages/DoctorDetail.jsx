import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import Spinner from '../components/Spinner.jsx';
import Alert from '../components/Alert.jsx';
import { formatMoney, formatTime, localDate } from '../utils/format.js';

export default function DoctorDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [doctor, setDoctor] = useState(null);
  const [date, setDate] = useState(localDate());
  const [slots, setSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [selected, setSelected] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [booking, setBooking] = useState(false);

  useEffect(() => {
    api.get(`/doctors/${id}`).then(({ data }) => setDoctor(data.doctor)).catch((err) => setError(getErrorMessage(err)));
  }, [id]);

  useEffect(() => {
    setSelected('');
    setSlotsLoading(true);
    api
      .get(`/doctors/${id}/slots`, { params: { date } })
      .then(({ data }) => setSlots(data.slots))
      .catch((err) => { setSlots([]); setError(getErrorMessage(err)); })
      .finally(() => setSlotsLoading(false));
  }, [id, date]);

  const handleBook = async () => {
    if (!user) return navigate('/login', { state: { from: `/doctors/${id}` } });
    setError('');
    setBooking(true);
    try {
      const { data } = await api.post('/appointments', { doctorId: Number(id), date, time: selected, reason });
      window.location.href = data.checkoutUrl; // go to Stripe's hosted payment page
    } catch (err) {
      setError(getErrorMessage(err));
      setBooking(false);
    }
  };

  if (!doctor && !error) return <Spinner />;
  if (!doctor) return <main className="container-page"><Alert>{error}</Alert></main>;

  const canBook = !user || user.role === 'patient';

  return (
    <main className="container-page grid gap-6 lg:grid-cols-3">
      <section className="card lg:col-span-1">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-teal-100 text-2xl font-bold text-teal-700">
          {doctor.fullName.charAt(0)}
        </div>
        <h1 className="mt-4 text-xl font-bold">Dr. {doctor.fullName}</h1>
        <p className="text-teal-700">{doctor.specialization}</p>
        <p className="mt-3 text-sm text-slate-600">{doctor.bio}</p>
        <dl className="mt-4 space-y-1 text-sm">
          <div className="flex justify-between"><dt className="text-slate-500">Experience</dt><dd>{doctor.experienceYears} years</dd></div>
          <div className="flex justify-between"><dt className="text-slate-500">License</dt><dd>{doctor.licenseNo}</dd></div>
          <div className="flex justify-between"><dt className="text-slate-500">Consultation fee</dt><dd className="font-semibold">{formatMoney(doctor.feeCents)}</dd></div>
        </dl>
      </section>

      <section className="card lg:col-span-2">
        <h2 className="mb-4 text-lg font-semibold">Book an appointment</h2>
        <Alert>{error}</Alert>
        {!canBook && <Alert type="info">Only patient accounts can book appointments.</Alert>}

        <label className="label" htmlFor="date">Date</label>
        <input id="date" type="date" className="input max-w-xs" value={date}
          min={localDate()} max={localDate(90)} onChange={(e) => setDate(e.target.value)} />

        <p className="label mt-5">Available times</p>
        {slotsLoading ? (
          <Spinner label="Loading slots..." />
        ) : slots.length === 0 ? (
          <p className="text-sm text-slate-500">No slots on this day. Try another date.</p>
        ) : (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {slots.map((s) => (
              <button key={s.time} type="button" disabled={!s.available}
                onClick={() => setSelected(s.time)}
                className={`rounded-lg border px-2 py-2 text-sm transition ${
                  selected === s.time
                    ? 'border-teal-600 bg-teal-600 text-white'
                    : s.available
                      ? 'border-slate-300 hover:border-teal-500'
                      : 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 line-through'
                }`}>
                {formatTime(s.time)}
              </button>
            ))}
          </div>
        )}

        <label className="label mt-5" htmlFor="reason">Reason for visit (optional)</label>
        <textarea id="reason" rows={3} maxLength={500} className="input" value={reason} onChange={(e) => setReason(e.target.value)} />

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button className="btn-primary" disabled={!selected || booking || !canBook} onClick={handleBook}>
            {booking ? 'Redirecting to payment...' : `Book & pay ${formatMoney(doctor.feeCents)}`}
          </button>
          <Link to="/doctors" className="btn-secondary">Back</Link>
        </div>
        <p className="mt-3 text-xs text-slate-500">Your slot is held for 30 minutes while you complete payment on Stripe.</p>
      </section>
    </main>
  );
}
