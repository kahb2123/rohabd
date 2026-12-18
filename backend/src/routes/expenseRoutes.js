const express = require('express');
const c = require('../controllers/expenseController');
const { authenticate, requirePermission } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);
router.get('/', requirePermission('expenses.manage'), c.list);
router.post('/', requirePermission('expenses.manage'), c.create);
router.get('/summary', requirePermission('expenses.manage'), c.summary);
router.put('/:id', requirePermission('expenses.manage'), c.update);
router.delete('/:id', requirePermission('expenses.manage'), c.remove);
module.exports = router;