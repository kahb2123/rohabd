const express = require('express');
const c = require('../controllers/bomController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

// Staff: my assigned events with BoM counts
router.get('/my-events', c.myEvents);
// Inventory list staff can pick materials from
router.get('/inventory', c.inventoryList);
// BoM for one event (assigned staff or manager/admin)
router.get('/events/:eventId', c.listByEvent);
router.post('/events/:eventId/items', c.addItem);
router.post('/events/:eventId/items/batch', c.addBatchItems);
// Bulk add: all inventory items (or a list of item_ids) in one call
router.post('/events/:eventId/items/bulk', c.addAllItems);
// Update / delete a single BoM item
router.put('/items/:id', c.updateItem);
router.delete('/items/:id', c.removeItem);
// Submit BoM (staff) + review queue (material controller/admin)
router.post('/events/:eventId/submit', c.submitBom);
router.post('/events/:eventId/review', c.reviewBom);
router.get('/reviews', c.pendingReviews);
// After completion: staff reports missing / damaged / maintenance materials
router.post('/events/:eventId/issues', c.reportIssue);
router.get('/events/:eventId/issues', c.listIssues);

module.exports = router;
