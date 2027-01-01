const express = require('express');
const c = require('../controllers/userController');
const { authenticate, requirePermission } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);
router.get('/roles', c.listRoles);
router.get('/permissions', requirePermission('roles.manage'), c.listPermissions);
router.post('/roles', requirePermission('roles.manage'), c.createRole);
router.get('/', requirePermission('users.manage'), c.list);
router.post('/', requirePermission('users.manage'), c.create);
router.put('/:id', requirePermission('users.manage'), c.update);
router.delete('/:id', requirePermission('users.manage'), c.remove);
module.exports = router;