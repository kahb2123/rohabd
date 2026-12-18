const express = require('express');
const c = require('../controllers/eventController');
const { authenticate, requirePermission } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);
router.get('/', c.list);
router.get('/:id', c.getOne);
router.post('/', requirePermission('events.manage'), c.create);
router.post('/from-booking/:bookingId', requirePermission('events.manage'), c.convertFromBooking);
router.put('/:id', requirePermission('events.manage'), c.update);
router.delete('/:id', requirePermission('events.manage'), c.remove);
module.exports = router;