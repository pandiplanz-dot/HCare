const { Router } = require('express');
const ctrl = require('../controllers/admin.controller');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const s = require('../validators/schemas');

const router = Router();
router.use(authenticate, authorize('admin')); // every admin route needs an admin

router.get('/stats', ctrl.stats);
router.get('/users', validate(s.userListQuery, 'query'), ctrl.listUsers);
router.patch('/users/:id/status', validate(s.idParam, 'params'), validate(s.userStatus), ctrl.setUserStatus);
router.post('/doctors', validate(s.createDoctor), ctrl.createDoctor);
router.get('/audit-logs', ctrl.auditLogs);

module.exports = router;
