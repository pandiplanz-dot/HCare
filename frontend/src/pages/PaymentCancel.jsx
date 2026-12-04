import { Link } from 'react-router-dom';

export default function PaymentCancel() {
  return (
    <main className="container-page max-w-lg">
      <div className="card text-center">
        <div className="text-5xl">💳</div>
        <h1 className="mt-4 text-2xl font-bold">Payment not completed</h1>
        <p className="mt-2 text-slate-600">
          Your slot is held for about 30 minutes. You can finish paying from your dashboard with the
          <strong> Pay now</strong> button, or cancel the appointment.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link to="/patient" className="btn-primary">My appointments</Link>
          <Link to="/doctors" className="btn-secondary">Find another doctor</Link>
        </div>
      </div>
    </main>
  );
}
