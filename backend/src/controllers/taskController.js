const pool = require('../config/db');
const { ApiError } = require('../utils/ApiError');
const { asyncHandler } = require('../utils/helpers');
const { ok, created } = require('../utils/respond');
const { logActivity } = require('../services/audit');

const list = asyncHandler(async (req, res) => {
  const where = [];
  const params = [];
  if (req.query.event_id) { where.push('t.event_id=?'); params.push(req.query.event_id); }
  if (req.query.staff_id) { where.push('(t.assigned_staff_id=?)'); params.push(req.query.staff_id); }
  const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const [rows] = await pool.query(
    `SELECT t.*, s.full_name AS staff_name, e.event_name FROM event_tasks t
     LEFT JOIN staff s ON s.id=t.assigned_staff_id JOIN events e ON e.id=t.event_id
     ${whereSql} ORDER BY t.id`,
    params
  );
  ok(res, rows);
});

const create = asyncHandler(async (req, res) => {
  const b = req.body;
  if (!b.event_id || !b.title) throw new ApiError(400, 'event_id and title required');
  const [r] = await pool.query(
    `INSERT INTO event_tasks (event_id, title, description, assigned_staff_id, deadline, priority, status, internal_notes)
     VALUES (?,?,?,?,?,?,?,?)`,
    [b.event_id, b.title, b.description || null, b.assigned_staff_id || null, b.deadline || null, b.priority || 'Medium', b.status || 'Not Started', b.internal_notes || null]
  );
  await logActivity(req.user.id, 'create', 'event_tasks', r.insertId, `Created task ${b.title}`);
  created(res, { id: r.insertId });
});

const update = asyncHandler(async (req, res) => {
  const b = req.body;
  await pool.query(
    `UPDATE event_tasks SET title=?, description=?, assigned_staff_id=?, deadline=?, priority=?, status=?, internal_notes=? WHERE id=?`,
    [b.title, b.description || null, b.assigned_staff_id || null, b.deadline || null, b.priority || 'Medium', b.status || 'Not Started', b.internal_notes || null, req.params.id]
  );
  ok(res, null, 'Task updated');
});

const remove = asyncHandler(async (req, res) => {
  await pool.query('DELETE FROM event_tasks WHERE id=?', [req.params.id]);
  ok(res, null, 'Task deleted');
});

// Progress summary computed from tasks (no manual percentages)
const progressSummary = asyncHandler(async (req, res) => {
  const eventId = req.params.eventId;
  const [rows] = await pool.query(
    `SELECT
       COUNT(*) AS total,
       SUM(status='Completed') AS completed,
       SUM(status='In Progress') AS in_progress,
       SUM(status='Delayed') AS \`delayed\`,
       SUM(status='Not Started' OR status='Assigned') AS pending
     FROM event_tasks WHERE event_id=?`,
    [eventId]
  );
  const r = rows[0];
  const pct = r.total ? Math.round((r.completed / r.total) * 100) : 0;
  ok(res, { ...r, percent: pct });
});

module.exports = { list, create, update, remove, progressSummary };