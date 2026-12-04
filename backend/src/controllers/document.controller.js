const crypto = require('crypto');
const { query } = require('../db/pool');
const ApiError = require('../utils/ApiError');
const audit = require('../utils/audit');
const { assertCanAccessPatient } = require('../utils/access');
const s3 = require('../services/s3.service');
const { MAX_FILE_BYTES } = require('../validators/schemas');

/** Patients upload for themselves; doctors/admins must say which patient. */
async function resolvePatientId(req, patientId) {
  if (req.user.role === 'patient') return req.user.id;
  if (!patientId) throw new ApiError(400, 'patientId is required');
  await assertCanAccessPatient(req.user, patientId);
  return patientId;
}

const mapDocument = (r) => ({
  id: r.id,
  patientId: r.patient_id,
  fileName: r.file_name,
  contentType: r.content_type,
  sizeBytes: r.size_bytes,
  category: r.category,
  uploadedBy: { id: r.uploaded_by, fullName: r.uploader_name, role: r.uploader_role },
  createdAt: r.created_at,
});

// Step 1 - POST /api/documents/upload-url -> presigned S3 PUT URL
async function createUploadUrl(req, res) {
  const { patientId: bodyPatientId, fileName, contentType } = req.validated.body;
  const patientId = await resolvePatientId(req, bodyPatientId);

  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-100);
  const key = `patients/${patientId}/${crypto.randomUUID()}-${safeName}`;
  const uploadUrl = await s3.createUploadUrl(key, contentType);

  res.json({ uploadUrl, key, expiresIn: s3.URL_EXPIRES_SECONDS });
}

// Step 3 - POST /api/documents  (after the browser PUT the file to S3) -> save metadata
async function confirmUpload(req, res) {
  const { patientId: bodyPatientId, key, fileName, contentType, category } = req.validated.body;
  const patientId = await resolvePatientId(req, bodyPatientId);

  // Never trust the client: the key must be inside this patient's folder...
  if (!key.startsWith(`patients/${patientId}/`)) throw new ApiError(400, 'Invalid file key');
  // ...and the file must really exist in S3 with an allowed size.
  const head = await s3.headObject(key);
  if (!head) throw new ApiError(400, 'File was not uploaded to storage');
  if (head.ContentLength > MAX_FILE_BYTES) {
    await s3.deleteObject(key);
    throw new ApiError(400, 'File must be 10 MB or smaller');
  }

  const { rows } = await query(
    `INSERT INTO documents (patient_id, uploaded_by, s3_key, file_name, content_type, size_bytes, category)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [patientId, req.user.id, key, fileName, contentType, head.ContentLength, category]
  );
  await audit(req, 'UPLOAD', 'document', rows[0].id);
  res.status(201).json({ document: { id: rows[0].id, fileName, category } });
}

// GET /api/documents/patient/:id
async function listForPatient(req, res) {
  const patientId = req.validated.params.id;
  await assertCanAccessPatient(req.user, patientId);
  const { rows } = await query(
    `SELECT doc.*, u.full_name AS uploader_name, u.role AS uploader_role
     FROM documents doc JOIN users u ON u.id = doc.uploaded_by
     WHERE doc.patient_id = $1 ORDER BY doc.created_at DESC`,
    [patientId]
  );
  res.json({ documents: rows.map(mapDocument) });
}

async function findDocumentWithAccess(req) {
  const { rows } = await query('SELECT * FROM documents WHERE id = $1', [req.validated.params.id]);
  if (!rows[0]) throw new ApiError(404, 'Document not found');
  await assertCanAccessPatient(req.user, rows[0].patient_id);
  return rows[0];
}

// GET /api/documents/:id/download -> short-lived presigned GET URL
async function download(req, res) {
  const doc = await findDocumentWithAccess(req);
  const url = await s3.createDownloadUrl(doc.s3_key, doc.file_name);
  await audit(req, 'DOWNLOAD', 'document', doc.id);
  res.json({ url, expiresIn: s3.URL_EXPIRES_SECONDS });
}

// DELETE /api/documents/:id   (uploader, the patient themself, or admin)
async function remove(req, res) {
  const doc = await findDocumentWithAccess(req);
  const allowed =
    req.user.role === 'admin' || doc.uploaded_by === req.user.id || (req.user.role === 'patient' && doc.patient_id === req.user.id);
  if (!allowed) throw new ApiError(403, 'You cannot delete this document');

  await s3.deleteObject(doc.s3_key);
  await query('DELETE FROM documents WHERE id = $1', [doc.id]);
  await audit(req, 'DELETE', 'document', doc.id);
  res.status(204).end();
}

module.exports = { createUploadUrl, confirmUpload, listForPatient, download, remove };
