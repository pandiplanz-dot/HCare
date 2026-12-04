import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import AppointmentList from '../../components/AppointmentList.jsx';
import RecordList from '../../components/RecordList.jsx';
import DocumentManager from '../../components/DocumentManager.jsx';
import Tabs from '../../components/Tabs.jsx';
import Spinner from '../../components/Spinner.jsx';
import Alert from '../../components/Alert.jsx';

const TABS = [
  { id: 'appointments', label: 'Appointments' },
  { id: 'records', label: 'Medical records' },
  { id: 'documents', label: 'Documents' },
];

export default function PatientDashboard() {
  const { user } = useAuth();
  const [tab, setTab] = useState('appointments');
  const [appointments, setAppointments] = useState(null);
  const [error, setError] = useState('');

  const loadAppointments = useCallback(() => {
    api
      .get('/appointments')
      .then(({ data }) => setAppointments(data.appointments))
      .catch((err) => setError(getErrorMessage(err)));
  }, []);

  useEffect(loadAppointments, [loadAppointments]);

  return (
    <main className="container-page">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title mb-0">Hello, {user.fullName.split(' ')[0]} 👋</h1>
        <Link to="/doctors" className="btn-primary">+ Book appointment</Link>
      </div>

      <div className="card">
        <Tabs tabs={TABS} active={tab} onChange={setTab} />
        {tab === 'appointments' && (
          <>
            <Alert>{error}</Alert>
            {appointments ? <AppointmentList appointments={appointments} role="patient" onChanged={loadAppointments} /> : !error && <Spinner />}
          </>
        )}
        {tab === 'records' && <RecordList patientId={user.id} />}
        {tab === 'documents' && <DocumentManager patientId={user.id} />}
      </div>
    </main>
  );
}
