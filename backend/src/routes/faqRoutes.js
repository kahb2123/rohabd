const express = require('express');
const c = require('../controllers/faqController');
const { authenticate, requirePermission } = require('../middleware/auth');

const router = express.Router();
router.get('/public', c.listPublic);
router.get('/', authenticate, c.listAll);
router.post('/', authenticate, requirePermission('faqs.manage'), c.create);
router.put('/:id', authenticate, requirePermission('faqs.manage'), c.update);
router.delete('/:id', authenticate, requirePermission('faqs.manage'), c.remove);
module.exports = router;