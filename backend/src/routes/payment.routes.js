const { Router } = require('express');
const ctrl = require('../controllers/payment.controller');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const s = require('../validators/schemas');

// Note: POST /api/payments/webhook is registered in app.js (it needs the raw body).
const router = Router();
router.use(authenticate);

router.post('/checkout/:id', authorize('patient'), validate(s.idParam, 'params'), ctrl.checkout);
router.get('/verify', validate(s.verifyPaymentQuery, 'query'), ctrl.verify);

module.exports = router;
