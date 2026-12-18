const express = require('express');
const c = require('../controllers/contactController');
const { authenticate, requirePermission } = require('../middleware/auth');

const router = express.Router();
router.post('/', c.submit);
router.get('/', authenticate, requirePermission('bookings.manage'), c.list);
module.exports = router;