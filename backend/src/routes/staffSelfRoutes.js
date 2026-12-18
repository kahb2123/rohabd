const express = require('express');
const c = require('../controllers/staffSelfController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);
router.get('/my-assignments', c.myAssignments);
router.put('/my-assignments/:id/respond', c.respondAssignment);
router.get('/my-events/:eventId/tasks', c.myEventTasks);
router.put('/my-tasks/:id', c.updateMyTask);
router.get('/my-progress', c.myProgress);
module.exports = router;