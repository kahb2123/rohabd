const express = require('express');
const c = require('../controllers/notificationController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);
router.get('/', c.list);
router.put('/read-all', c.markAllRead);
router.put('/:id/read', c.markRead);
module.exports = router;