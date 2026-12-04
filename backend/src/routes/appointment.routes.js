const { Router } = require('express');
const ctrl = require('../controllers/appointment.controller');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const s = require('../validators/schemas');

const router = Router();
router.use(authenticate);

router.post('/', authorize('patient'), validate(s.createAppointment), ctrl.create);
router.get('/', validate(s.appointmentListQuery, 'query'), ctrl.list);
router.get('/:id', validate(s.idParam, 'params'), ctrl.getById);
router.patch('/:id/cancel', validate(s.idParam, 'params'), ctrl.cancel);

module.exports = router;
