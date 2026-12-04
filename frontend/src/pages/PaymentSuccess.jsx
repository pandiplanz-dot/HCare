import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { getErrorMessage } from '../api/client.js';
import Spinner from '../components/Spinner.jsx';

const messages = {
  paid: { icon: '✅', title: 'Appointment confirmed', text: 'Your payment was successful and your appointment is booked.' },
  refunded: { icon: '↩️', title: 'Payment refunded', text: 'This slot was no longer available, so your payment has been refunded automatically.' },
  unpaid: { icon: '⏳', title: 'Payment processing', text: 'We have not received confirmation yet. Check your dashboard in a minute.' },
};

export default function PaymentSuccess() {
  const [params] = useSearchParams();
  const [status, setStatus] = useState(null);
  const [error, setError] = useState('');
  const called = useRef(false); // avoid double call in React StrictMode (dev)

  useEffect(() => {
    if (called.current) return;
    called.current = true;
    api
      .get('/payments/verify', { params: { session_id: params.get('session_id') } })
      .then(({ data }) => setStatus(data.status))
      .catch((err) => setError(getErrorMessage(err)));
  }, [params]);

  if (!status && !error) return <Spinner label="Confirming your payment..." />;
  const m = messages[status] || { icon: '⚠️', title: 'Could not confirm payment', text: error };

  return (
    <main className="container-page max-w-lg">
      <div className="card text-center">
        <div className="text-5xl">{m.icon}</div>
        <h1 className="mt-4 text-2xl font-bold">{m.title}</h1>
        <p className="mt-2 text-slate-600">{m.text}</p>
        <Link to="/patient" className="btn-primary mt-6">Go to my appointments</Link>
      </div>
    </main>
  );
}
