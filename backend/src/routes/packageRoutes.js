const express = require('express');
const c = require('../controllers/packageController');
const { authenticate, requirePermission } = require('../middleware/auth');

const router = express.Router();
router.get('/public', c.listPublic);
router.get('/', authenticate, c.listAll);
router.get('/:id', c.getOne);
router.post('/', authenticate, requirePermission('services.manage'), c.create);
router.put('/:id', authenticate, requirePermission('services.manage'), c.update);
router.delete('/:id', authenticate, requirePermission('services.manage'), c.remove);
module.exports = router;
