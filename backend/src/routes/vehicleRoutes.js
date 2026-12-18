const express = require('express');
const c = require('../controllers/vehicleController');
const { authenticate, requirePermission } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);
router.get('/', c.list);
router.post('/', requirePermission('vehicles.manage'), c.create);
router.put('/:id', requirePermission('vehicles.manage'), c.update);
router.delete('/:id', requirePermission('vehicles.manage'), c.remove);

router.get('/assignments', c.listAssignments);
router.post('/assignments', requirePermission('vehicles.manage'), c.assignVehicle);
router.put('/assignments/:id', requirePermission('vehicles.manage'), c.updateAssignmentStatus);
router.delete('/assignments/:id', requirePermission('vehicles.manage'), c.removeAssignment);
module.exports = router;