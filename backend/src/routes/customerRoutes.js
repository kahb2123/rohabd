const express = require('express');
const c = require('../controllers/customerController');
const { authenticate, requirePermission } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);
router.get('/', c.list);
router.get('/:id', c.getOne);
router.post('/', requirePermission('customers.manage'), c.create);
router.put('/:id', requirePermission('customers.manage'), c.update);
router.delete('/:id', requirePermission('customers.manage'), c.remove);
module.exports = router;