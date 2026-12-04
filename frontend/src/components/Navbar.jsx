import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth, dashboardPath } from '../context/AuthContext.jsx';

const linkClass = ({ isActive }) =>
  `text-sm font-medium ${isActive ? 'text-teal-700' : 'text-slate-600 hover:text-slate-900'}`;

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <nav className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link to="/" className="text-lg font-bold text-teal-700">🩺 CarePoint</Link>
        <div className="flex flex-wrap items-center gap-4">
          <NavLink to="/doctors" className={linkClass}>Find Doctors</NavLink>
          {user ? (
            <>
              <NavLink to={dashboardPath(user.role)} className={linkClass}>Dashboard</NavLink>
              <span className="hidden text-sm text-slate-500 sm:inline">
                {user.role === 'doctor' ? 'Dr. ' : ''}{user.fullName}
              </span>
              <button onClick={handleLogout} className="btn-secondary btn-sm">Logout</button>
            </>
          ) : (
            <>
              <NavLink to="/login" className={linkClass}>Login</NavLink>
              <Link to="/register" className="btn-primary btn-sm">Sign up</Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
