import { Link } from 'react-router-dom';
import { useAuth, dashboardPath } from '../context/AuthContext.jsx';

const features = [
  { icon: '📅', title: 'Book in minutes', text: 'See real-time slots for every doctor and reserve the time that suits you.' },
  { icon: '💳', title: 'Secure payments', text: 'Pay the consultation fee online with Stripe. Cancel and get refunded automatically.' },
  { icon: '📁', title: 'Your records, one place', text: 'Diagnoses, prescriptions and lab reports, available whenever you need them.' },
];

export default function Home() {
  const { user } = useAuth();
  return (
    <main>
      <section className="bg-gradient-to-br from-teal-600 to-sky-700 text-white">
        <div className="mx-auto max-w-6xl px-4 py-20">
          <h1 className="max-w-2xl text-4xl font-bold leading-tight sm:text-5xl">
            Healthcare that fits your schedule
          </h1>
          <p className="mt-4 max-w-xl text-lg text-teal-50">
            Find the right doctor, book and pay online, and keep every consultation and report in one secure place.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/doctors" className="btn-primary bg-white text-teal-700 hover:bg-teal-50">Find a doctor</Link>
            {user ? (
              <Link to={dashboardPath(user.role)} className="btn-secondary border-white/40 bg-transparent text-white hover:bg-white/10">
                Go to dashboard
              </Link>
            ) : (
              <Link to="/register" className="btn-secondary border-white/40 bg-transparent text-white hover:bg-white/10">
                Create free account
              </Link>
            )}
          </div>
        </div>
      </section>

      <section className="container-page grid gap-6 py-16 md:grid-cols-3">
        {features.map((f) => (
          <div key={f.title} className="card">
            <div className="text-3xl">{f.icon}</div>
            <h3 className="mt-3 font-semibold text-slate-900">{f.title}</h3>
            <p className="mt-1 text-sm text-slate-600">{f.text}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
