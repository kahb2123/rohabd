const express = require('express');
const c = require('../controllers/inventoryController');
const { authenticate, requireAnyPermission, requirePermission } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

router.get('/summary', c.summary);
router.get('/categories', c.listCategories);
router.post('/categories', requirePermission('inventory.manage'), c.createCategory);

router.get('/items', c.listItems);
router.get('/items/:id', c.getItem);
router.post('/items', requirePermission('inventory.manage'), c.createItem);
router.put('/items/:id', requirePermission('inventory.manage'), c.updateItem);
router.delete('/items/:id', requirePermission('inventory.manage'), c.removeItem);

router.get('/transactions', c.listTransactions);
router.post('/movements', requireAnyPermission(['inventory.manage', 'stock.manage']), c.recordMovement);

router.get('/reservations', c.listReservations);
router.post('/reservations', requireAnyPermission(['inventory.manage', 'events.manage']), c.reserveEquipment);
router.post('/reservations/:reservationId/return', requireAnyPermission(['inventory.manage', 'stock.manage']), c.returnEquipment);

module.exports = router;