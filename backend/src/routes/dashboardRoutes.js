const express = require('express');
const { overview } = require('../controllers/dashboardController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.get('/', authenticate, overview);
module.exports = router;