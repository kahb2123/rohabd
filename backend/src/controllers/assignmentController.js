const pool = require('../config/db');
const { ApiError } = require('../utils/ApiError');
const { asyncHandler } = require('../utils/helpers');
const { ok, created } = require('../utils/respond');
const { logActivity, createNotification } = require('../services/audit');

const list = asyncHandler(async (req, res) => {
  const where = [];
  const params = [];
  if (req.query.event_id) { where.push('sa.event_id=?'); params.push(req.query.event_id); }
  if (req.query.staff_id) { where.push('sa.staff_id=?'); params.push(req.query.staff_id); }
  const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const [rows] = await pool.query(
    `SELECT sa.*, s.full_name AS staff_name, s.position, e.event_name, e.event_date
     FROM staff_assignments sa JOIN staff s ON s.id=sa.staff_id JOIN events e ON e.id=sa.event_id
     ${whereSql} ORDER BY sa.created_at DESC, sa.id DESC`,
    params
  );
  ok(res, rows);
});

const create = asyncHandler(async (req, res) => {
  const b = req.body;
  if (!b.event_id || !b.staff_id) throw new ApiError(400, 'event_id and staff_id required');
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    if (b.start_datetime && b.end_datetime) {
      const [conflicts] = await conn.query(
        `SELECT COUNT(*) AS cnt FROM staff_assignments
         WHERE staff_id=? AND status IN ('Assigned','In Progress')
         AND response_status <> 'Rejected'
         AND NOT (end_datetime <= ? OR start_datetime >= ?)`,
        [b.staff_id, b.start_datetime, b.end_datetime]
      );
      if (conflicts[0].cnt > 0) throw new ApiError(409, 'Staff member has a conflicting assignment in this period');
    }
    const [r] = await conn.query(
      `INSERT INTO staff_assignments (event_id, staff_id, assigned_role, responsibility, start_datetime, end_datetime, task_deadline, instructions, status)
       VALUES (?,?,?,?,?,?,?,?, 'Assigned')`,
      [b.event_id, b.staff_id, b.assigned_role || null, b.responsibility || null, b.start_datetime || null, b.end_datetime || null,
        b.task_deadline || null, b.instructions || null]
    );
    await conn.commit();
    const [staff] = await pool.query('SELECT full_name FROM staff WHERE id=?', [b.staff_id]);
    const [ev] = await pool.query('SELECT event_name, event_date, venue, location FROM events WHERE id=?', [b.event_id]);
    // Notify the staff member's user account with the full assignment details
    const [staffUser] = await pool.query('SELECT id FROM users WHERE staff_id=? AND is_active=1 LIMIT 1', [b.staff_id]);
    const evName = ev[0]?.event_name || `#${b.event_id}`;
    const evDate = ev[0]?.event_date ? new Date(ev[0].event_date).toISOString().slice(0, 10) : '';
    const evVenue = ev[0]?.venue || ev[0]?.location || '';
    const msg = `You were assigned to "${evName}"${evDate ? ` on ${evDate}` : ''}${evVenue ? ` at ${evVenue}` : ''}. Role: ${b.assigned_role || 'Staff'}.${b.responsibility ? ` Responsibility: ${b.responsibility}.` : ''} Please review the details and accept or reject.`;
    await createNotification({ userId: staffUser[0]?.id || null, type: 'staff_assigned', title: 'New Assignment — Please Respond', message: msg, relatedEntity: 'event', relatedId: b.event_id });
    await logActivity(req.user.id, 'assign', 'staff_assignments', r.insertId, `Assigned staff ${b.staff_id} to event ${b.event_id}`);
    created(res, { id: r.insertId });
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
});

const updateStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  await pool.query('UPDATE staff_assignments SET status=? WHERE id=?', [status, req.params.id]);
  ok(res, null, 'Assignment updated');
});

const remove = asyncHandler(async (req, res) => {
  await pool.query('DELETE FROM staff_assignments WHERE id=?', [req.params.id]);
  ok(res, null, 'Assignment removed');
});

module.exports = { list, create, updateStatus, remove };