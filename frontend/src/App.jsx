import { Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Home from './pages/Home.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Doctors from './pages/Doctors.jsx';
import DoctorDetail from './pages/DoctorDetail.jsx';
import PaymentSuccess from './pages/PaymentSuccess.jsx';
import PaymentCancel from './pages/PaymentCancel.jsx';
import NotFound from './pages/NotFound.jsx';
import PatientDashboard from './pages/patient/PatientDashboard.jsx';
import DoctorDashboard from './pages/doctor/DoctorDashboard.jsx';
import WriteRecord from './pages/doctor/WriteRecord.jsx';
import Availability from './pages/doctor/Availability.jsx';
import PatientHistory from './pages/doctor/PatientHistory.jsx';
import AdminDashboard from './pages/admin/AdminDashboard.jsx';
import AddDoctor from './pages/admin/AddDoctor.jsx';

export default function App() {
  return (
    <div className="min-h-screen">
      <Navbar />
      <Routes>
        {/* Public */}
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/doctors" element={<Doctors />} />
        <Route path="/doctors/:id" element={<DoctorDetail />} />

        {/* Patient */}
        <Route element={<ProtectedRoute roles={['patient']} />}>
          <Route path="/patient" element={<PatientDashboard />} />
          <Route path="/payment/success" element={<PaymentSuccess />} />
          <Route path="/payment/cancel" element={<PaymentCancel />} />
        </Route>

        {/* Doctor */}
        <Route element={<ProtectedRoute roles={['doctor']} />}>
          <Route path="/doctor" element={<DoctorDashboard />} />
          <Route path="/doctor/availability" element={<Availability />} />
          <Route path="/doctor/appointments/:id/record" element={<WriteRecord />} />
          <Route path="/doctor/patients/:id" element={<PatientHistory />} />
        </Route>

        {/* Admin */}
        <Route element={<ProtectedRoute roles={['admin']} />}>
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/doctors/new" element={<AddDoctor />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </div>
  );
}
