const express = require('express');
const c = require('../controllers/paymentController');
const { authenticate, requirePermission } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);
router.get('/', requirePermission('payments.manage'), c.list);
router.post('/', requirePermission('payments.manage'), c.create);
router.get('/summary', requirePermission('payments.manage'), c.summary);
router.delete('/:id', requirePermission('payments.manage'), c.remove);

router.get('/invoices', requirePermission('payments.manage'), c.listInvoices);
router.post('/invoices', requirePermission('payments.manage'), c.createInvoice);
module.exports = router;