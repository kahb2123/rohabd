const express = require('express');
const c = require('../controllers/settingsController');
const { authenticate, requirePermission } = require('../middleware/auth');

const router = express.Router();
router.get('/public', c.publicSettings);
router.get('/', authenticate, c.getAll);
router.put('/', authenticate, requirePermission('settings.manage'), c.update);
module.exports = router;