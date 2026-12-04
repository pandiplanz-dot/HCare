import { useCallback, useEffect, useRef, useState } from 'react';
import api, { getErrorMessage } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import Spinner from './Spinner.jsx';
import Alert from './Alert.jsx';
import { formatBytes, formatDateTime } from '../utils/format.js';

const ALLOWED = ['application/pdf', 'image/jpeg', 'image/png'];
const MAX_BYTES = 10 * 1024 * 1024;
const CATEGORIES = { lab_report: 'Lab report', scan: 'Scan / X-ray', prescription: 'Prescription', other: 'Other' };

/**
 * Upload / list / download patient documents stored in AWS S3.
 * Upload flow: ask API for a presigned URL -> PUT the file straight to S3 -> confirm with API.
 */
export default function DocumentManager({ patientId }) {
  const { user } = useAuth();
  const [documents, setDocuments] = useState(null);
  const [file, setFile] = useState(null);
  const [category, setCategory] = useState('lab_report');
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const fileInput = useRef(null);

  const load = useCallback(() => {
    api
      .get(`/documents/patient/${patientId}`)
      .then(({ data }) => setDocuments(data.documents))
      .catch((err) => { setDocuments([]); setMessage({ type: 'error', text: getErrorMessage(err) }); });
  }, [patientId]);

  useEffect(load, [load]);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) return;
    if (!ALLOWED.includes(file.type)) return setMessage({ type: 'error', text: 'Only PDF, JPG and PNG files are allowed' });
    if (file.size > MAX_BYTES) return setMessage({ type: 'error', text: 'File must be 10 MB or smaller' });

    setUploading(true);
    setMessage({ type: '', text: '' });
    try {
      const meta = { patientId, fileName: file.name, contentType: file.type, sizeBytes: file.size, category };
      // 1) presigned URL from our API
      const { data } = await api.post('/documents/upload-url', meta);
      // 2) upload directly to S3 (plain fetch - no auth header, the URL itself is the permission)
      const s3Res = await fetch(data.uploadUrl, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file });
      if (!s3Res.ok) throw new Error('Upload to storage failed. Check the S3 bucket CORS settings.');
      // 3) tell our API the upload finished
      await api.post('/documents', { ...meta, key: data.key });

      setMessage({ type: 'success', text: `${file.name} uploaded` });
      setFile(null);
      if (fileInput.current) fileInput.current.value = '';
      load();
    } catch (err) {
      setMessage({ type: 'error', text: getErrorMessage(err) });
    } finally {
      setUploading(false);
    }
  };

  const openDocument = async (id) => {
    try {
      const { data } = await api.get(`/documents/${id}/download`);
      window.open(data.url, '_blank', 'noopener');
    } catch (err) {
      setMessage({ type: 'error', text: getErrorMessage(err) });
    }
  };

  const remove = async (doc) => {
    if (!window.confirm(`Delete ${doc.fileName}? This cannot be undone.`)) return;
    try {
      await api.delete(`/documents/${doc.id}`);
      load();
    } catch (err) {
      setMessage({ type: 'error', text: getErrorMessage(err) });
    }
  };

  const canDelete = (doc) =>
    user.role === 'admin' || doc.uploadedBy.id === user.id || (user.role === 'patient' && doc.patientId === user.id);

  return (
    <div>
      <Alert type={message.type}>{message.text}</Alert>

      <form onSubmit={handleUpload} className="mb-6 flex flex-col gap-3 rounded-lg border border-dashed border-slate-300 p-4 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label className="label" htmlFor="file">File (PDF, JPG, PNG · max 10 MB)</label>
          <input id="file" ref={fileInput} type="file" accept=".pdf,.jpg,.jpeg,.png" className="input"
            onChange={(e) => setFile(e.target.files?.[0] || null)} />
        </div>
        <div>
          <label className="label" htmlFor="category">Type</label>
          <select id="category" className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
            {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <button className="btn-primary" disabled={!file || uploading}>{uploading ? 'Uploading...' : 'Upload'}</button>
      </form>

      {!documents ? (
        <Spinner />
      ) : documents.length === 0 ? (
        <p className="py-6 text-center text-slate-500">No documents uploaded yet.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {documents.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="font-medium">{d.contentType === 'application/pdf' ? '📄' : '🖼️'} {d.fileName}</p>
                <p className="text-xs text-slate-500">
                  {CATEGORIES[d.category]} · {formatBytes(d.sizeBytes)} · {formatDateTime(d.createdAt)} · by {d.uploadedBy.fullName}
                </p>
              </div>
              <div className="flex gap-2">
                <button className="btn-secondary btn-sm" onClick={() => openDocument(d.id)}>View</button>
                {canDelete(d) && <button className="btn-danger btn-sm" onClick={() => remove(d)}>Delete</button>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
