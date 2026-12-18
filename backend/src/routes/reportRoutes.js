const express = require('express');
const c = require('../controllers/reportController');
const { authenticate, requirePermission } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate, requirePermission('reports.view'));
router.get('/bookings', c.bookings);
router.get('/events', c.events);
router.get('/inventory', c.inventory);
router.get('/staff', c.staff);
router.get('/work-progress', c.workProgress);
router.get('/financial', c.financial);
module.exports = router;