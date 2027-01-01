const pool = require('../config/db');
const { ApiError } = require('../utils/ApiError');
const { asyncHandler } = require('../utils/helpers');
const { ok } = require('../utils/respond');
const { logActivity, createNotification } = require('../services/audit');

// Staff-scoped: assignments for the logged-in staff member (with full event details)
const myAssignments = asyncHandler(async (req, res) => {
  const staffId = req.user.staff_id;
  if (!staffId) return ok(res, []);
  const [rows] = await pool.query(
    `SELECT sa.*, e.event_code, e.event_name, e.event_type, e.event_date, e.start_time, e.end_time,
       e.venue, e.location, e.status AS event_status, c.full_name AS customer_name, c.phone AS customer_phone,
       (SELECT COUNT(*) FROM event_tasks t WHERE t.event_id=e.id) AS task_count,
       (SELECT COUNT(*) FROM event_tasks t WHERE t.event_id=e.id AND t.status='Completed') AS completed_task_count
     FROM staff_assignments sa
     JOIN events e ON e.id=sa.event_id
     LEFT JOIN customers c ON c.id=e.customer_id
     WHERE sa.staff_id=? ORDER BY sa.created_at DESC, sa.id DESC`,
    [staffId]
  );
  ok(res, rows);
});

// Staff accepts or rejects an assignment (reject requires a reason)
const respondAssignment = asyncHandler(async (req, res) => {
  const staffId = req.user.staff_id;
  if (!staffId) throw new ApiError(403, 'No staff profile');
  const { action, reason } = req.body || {};
  if (!['accept', 'reject'].includes(action)) throw new ApiError(400, 'action must be accept or reject');
  if (action === 'reject' && !(reason && String(reason).trim())) throw new ApiError(400, 'Please give a reason for rejecting');

  const [rows] = await pool.query(
    `SELECT sa.*, e.event_name, e.event_date, e.venue, s.full_name AS staff_name
     FROM staff_assignments sa
     JOIN events e ON e.id=sa.event_id
     JOIN staff s ON s.id=sa.staff_id
     WHERE sa.id=? AND sa.staff_id=?`,
    [req.params.id, staffId]
  );
  const a = rows[0];
  if (!a) throw new ApiError(404, 'Assignment not found');
  if (a.response_status !== 'Pending') throw new ApiError(409, 'This assignment has already been answered');

  const newStatus = action === 'accept' ? 'Accepted' : 'Rejected';
  const [updated] = await pool.query(
    "UPDATE staff_assignments SET response_status=?, rejection_reason=?, responded_at=NOW() WHERE id=? AND response_status='Pending'",
    [newStatus, action === 'reject' ? String(reason).trim() : null, a.id]
  );
  if (!updated.affectedRows) throw new ApiError(409, 'This assignment has already been answered');
  await logActivity(req.user.id, 'respond', 'staff_assignments', a.id, `${a.staff_name} ${newStatus.toLowerCase()} assignment for event ${a.event_name}${action === 'reject' ? `: ${String(reason).trim()}` : ''}`);

  // Notify managers
  const [managers] = await pool.query("SELECT u.id AS id FROM users u JOIN roles r ON r.id=u.role_id WHERE r.name IN ('Super Administrator','Administrator','Event Manager') AND u.is_active=1");
  for (const m of managers) {
    if (m.id !== req.user.id) {
      await createNotification({
        userId: m.id, type: 'assignment_response', title: `Assignment ${newStatus}`,
        message: action === 'reject'
          ? `${a.staff_name} rejected the assignment for "${a.event_name}". Reason: ${String(reason).trim()}`
          : `${a.staff_name} accepted the assignment for "${a.event_name}"`,
        relatedEntity: 'event', relatedId: a.event_id,
      });
    }
  }
  ok(res, null, `Assignment ${newStatus.toLowerCase()}`);
});

// Tasks for an event the staff is assigned to
const myEventTasks = asyncHandler(async (req, res) => {
  const staffId = req.user.staff_id;
  const eventId = req.params.eventId;
  if (!staffId) throw new ApiError(403, 'No staff profile');
  const [check] = await pool.query('SELECT id FROM staff_assignments WHERE event_id=? AND staff_id=?', [eventId, staffId]);
  if (!check.length) throw new ApiError(403, 'Not assigned to this event');
  const [rows] = await pool.query('SELECT * FROM event_tasks WHERE event_id=? ORDER BY id', [eventId]);
  ok(res, rows);
});

// Staff update a task status (only if assigned to the event)
const updateMyTask = asyncHandler(async (req, res) => {
  const staffId = req.user.staff_id;
  const taskId = req.params.id;
  const { status } = req.body;
  if (!staffId) throw new ApiError(403, 'No staff profile');
  const [t] = await pool.query('SELECT id, event_id, status FROM event_tasks WHERE id=?', [taskId]);
  if (!t[0]) throw new ApiError(404, 'Task not found');
  const [check] = await pool.query(
    "SELECT id FROM staff_assignments WHERE event_id=? AND staff_id=? AND response_status='Accepted'",
    [t[0].event_id, staffId]
  );
  if (!check.length) throw new ApiError(403, 'Accept the event assignment before updating tasks');
  const currentStatus = t[0].status || 'Not Started';
  const transitions = {
    'Not Started': ['In Progress', 'Completed', 'Blocked'],
    Assigned: ['In Progress', 'Completed', 'Blocked'],
    'In Progress': ['Completed', 'Blocked'],
    Delayed: ['In Progress', 'Completed', 'Blocked'],
    Blocked: ['In Progress', 'Completed'],
    Completed: [],
  };
  if (!Object.prototype.hasOwnProperty.call(transitions, status)) throw new ApiError(400, 'Invalid status');
  if (status === currentStatus) return ok(res, null, 'Task already has this status');
  if (!transitions[currentStatus]?.includes(status)) {
    throw new ApiError(409, `Cannot change task from ${currentStatus} to ${status}`);
  }
  const [updated] = await pool.query(
    'UPDATE event_tasks SET status=? WHERE id=? AND status <=> ?',
    [status, taskId, t[0].status]
  );
  if (!updated.affectedRows) throw new ApiError(409, 'Task status changed; reload and try again');
  ok(res, null, 'Task updated');
});

// My progress updates
const myProgress = asyncHandler(async (req, res) => {
  const staffId = req.user.staff_id;
  if (!staffId) return ok(res, []);
  const [rows] = await pool.query(
    `SELECT u.*, e.event_name FROM event_progress_updates u JOIN events e ON e.id=u.event_id
     WHERE u.staff_id=? ORDER BY u.created_at DESC LIMIT 50`,
    [staffId]
  );
  ok(res, rows);
});

module.exports = { myAssignments, respondAssignment, myEventTasks, updateMyTask, myProgress };