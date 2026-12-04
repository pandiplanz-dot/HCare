const { Router } = require('express');
const ctrl = require('../controllers/doctor.controller');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const s = require('../validators/schemas');

const router = Router();

// Fixed paths must come BEFORE '/:id', otherwise "me" would be treated as an id.
router.get('/', validate(s.doctorListQuery, 'query'), ctrl.list);
router.get('/specializations', ctrl.specializations);
router.get('/me/availability', authenticate, authorize('doctor'), ctrl.getMyAvailability);
router.put('/me/availability', authenticate, authorize('doctor'), validate(s.availability), ctrl.updateMyAvailability);
router.get('/:id', validate(s.idParam, 'params'), ctrl.getById);
router.get('/:id/slots', validate(s.idParam, 'params'), validate(s.slotsQuery, 'query'), ctrl.slots);

module.exports = router;
