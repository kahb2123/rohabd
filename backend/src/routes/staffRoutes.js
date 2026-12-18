const express = require('express');
const c = require('../controllers/staffController');
const { authenticate, requirePermission } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);
router.get('/', c.list);
router.get('/availability', c.availabilityOverview);
router.get('/:id', c.getOne);
router.post('/', requirePermission('staff.manage'), c.create);
router.put('/:id', requirePermission('staff.manage'), c.update);
router.delete('/:id', requirePermission('staff.manage'), c.remove);
router.post('/:id/leave', requirePermission('staff.manage'), c.addLeave);
module.exports = router;