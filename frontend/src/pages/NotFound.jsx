import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <main className="container-page text-center">
      <h1 className="text-5xl font-bold text-slate-300">404</h1>
      <p className="mt-2 text-slate-600">This page does not exist.</p>
      <Link to="/" className="btn-primary mt-6">Go home</Link>
    </main>
  );
}
