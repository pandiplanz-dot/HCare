const { Router } = require('express');
const ctrl = require('../controllers/document.controller');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const s = require('../validators/schemas');

const router = Router();
router.use(authenticate);

// Upload flow: 1) get presigned URL  2) browser PUTs file to S3  3) confirm -> metadata saved
router.post('/upload-url', validate(s.uploadUrl), ctrl.createUploadUrl);
router.post('/', validate(s.confirmUpload), ctrl.confirmUpload);
router.get('/patient/:id', validate(s.idParam, 'params'), ctrl.listForPatient);
router.get('/:id/download', validate(s.idParam, 'params'), ctrl.download);
router.delete('/:id', validate(s.idParam, 'params'), ctrl.remove);

module.exports = router;
