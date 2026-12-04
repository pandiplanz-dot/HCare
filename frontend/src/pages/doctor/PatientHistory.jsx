import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import RecordList from '../../components/RecordList.jsx';
import DocumentManager from '../../components/DocumentManager.jsx';
import Tabs from '../../components/Tabs.jsx';

const TABS = [
  { id: 'records', label: 'Medical history' },
  { id: 'documents', label: 'Documents & reports' },
];

export default function PatientHistory() {
  const { id } = useParams();
  const { state } = useLocation();
  const [tab, setTab] = useState('records');
  const patientId = Number(id);

  return (
    <main className="container-page">
      <Link to="/doctor" className="no-print text-sm text-teal-700">&larr; Back to appointments</Link>
      <h1 className="page-title mt-2">{state?.patientName || 'Patient'} - history</h1>
      <div className="card">
        <Tabs tabs={TABS} active={tab} onChange={setTab} />
        {tab === 'records' && <RecordList patientId={patientId} />}
        {tab === 'documents' && <DocumentManager patientId={patientId} />}
      </div>
    </main>
  );
}
