const express = require('express');
const c = require('../controllers/quotationController');
const { authenticate, requirePermission } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);
router.get('/', c.list);
router.get('/:id', c.getOne);
router.post('/', requirePermission('bookings.manage'), c.create);
router.put('/:id', requirePermission('bookings.manage'), c.update);
router.delete('/:id', requirePermission('bookings.manage'), c.remove);
module.exports = router;