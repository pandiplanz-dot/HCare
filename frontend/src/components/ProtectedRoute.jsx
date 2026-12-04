import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth, dashboardPath } from '../context/AuthContext.jsx';
import Spinner from './Spinner.jsx';

/** Blocks a route unless the user is logged in AND has one of the allowed roles. */
export default function ProtectedRoute({ roles }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to={dashboardPath(user.role)} replace />;
  return <Outlet />;
}
