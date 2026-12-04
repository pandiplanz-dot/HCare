const { Router } = require('express');
const ctrl = require('../controllers/record.controller');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const s = require('../validators/schemas');

const router = Router();
router.use(authenticate);

router.post('/', authorize('doctor'), validate(s.createRecord), ctrl.create);
router.get('/patient/:id', validate(s.idParam, 'params'), ctrl.listForPatient);
router.get('/:id', validate(s.idParam, 'params'), ctrl.getById);

module.exports = router;
