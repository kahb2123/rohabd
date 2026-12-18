const express = require('express');
const a = require('../controllers/assignmentController');
const t = require('../controllers/taskController');
const { authenticate, requirePermission } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

// Assignments
router.get('/assignments', a.list);
router.post('/assignments', requirePermission('assignments.manage'), a.create);
router.put('/assignments/:id', requirePermission('assignments.manage'), a.updateStatus);
router.delete('/assignments/:id', requirePermission('assignments.manage'), a.remove);

// Tasks
router.get('/tasks', t.list);
router.post('/tasks', requirePermission('tasks.manage'), t.create);
router.put('/tasks/:id', requirePermission('tasks.manage'), t.update);
router.delete('/tasks/:id', requirePermission('tasks.manage'), t.remove);
router.get('/tasks/progress/:eventId', t.progressSummary);

module.exports = router;