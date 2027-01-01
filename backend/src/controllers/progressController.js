const pool = require('../config/db');
const path = require('path');
const fs = require('fs');
const { ApiError } = require('../utils/ApiError');
const { asyncHandler, parsePagination } = require('../utils/helpers');
const { ok, created } = require('../utils/respond');
const { logActivity, createNotification } = require('../services/audit');
const { PROGRESS_DIR, THUMB_DIR } = require('../config/storage');

const RETENTION_DAYS = parseInt(process.env.MEDIA_RETENTION_DAYS || '7', 10);

function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

// Authorization: staff assigned to event OR manager/admin
async function canAccessEvent(userId, roleName, staffId, eventId) {
  if (roleName === 'Super Administrator' || roleName === 'Administrator' || roleName === 'Event Manager') return true;
  if (!staffId) return false;
  const [rows] = await pool.query(
    "SELECT id FROM staff_assignments WHERE event_id=? AND staff_id=? AND response_status='Accepted'",
    [eventId, staffId]
  );
  return rows.length > 0;
}

// Text-only progress update
const addUpdate = asyncHandler(async (req, res) => {
  const b = req.body;
  if (!b.event_id || !b.staff_id) throw new ApiError(400, 'event_id and staff_id required');
  const allowed = await canAccessEvent(req.user.id, req.user.role_name, req.user.staff_id, b.event_id);
  if (!allowed) throw new ApiError(403, 'Not authorized for this event');
  const [r] = await pool.query(
    `INSERT INTO event_progress_updates (event_id, task_id, staff_id, description, category, progress_status)
     VALUES (?,?,?,?,?,?)`,
    [b.event_id, b.task_id || null, b.staff_id, b.description || null, b.category || 'Work in Progress', b.progress_status || 'In Progress']
  );
  await logActivity(req.user.id, 'progress', 'event_progress_updates', r.insertId, 'Added progress update');
  const [admins] = await pool.query("SELECT u.id AS id FROM users u JOIN roles r ON r.id=u.role_id WHERE r.name IN ('Super Administrator','Administrator','Event Manager') AND u.is_active=1");
  for (const a of admins) await createNotification({ userId: a.id, type: 'progress_upload', title: 'Work Progress', message: 'New progress update posted', relatedEntity: 'event', relatedId: b.event_id });
  created(res, { id: r.insertId, update_id: r.insertId });
});

// List updates (admin/manager view)
const listUpdates = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const where = [];
  const params = [];
  if (req.query.event_id) { where.push('u.event_id=?'); params.push(req.query.event_id); }
  if (req.query.staff_id) { where.push('u.staff_id=?'); params.push(req.query.staff_id); }
  if (req.query.category) { where.push('u.category=?'); params.push(req.query.category); }
  const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const [rows] = await pool.query(
    `SELECT u.*, s.full_name AS staff_name, e.event_name,
       (SELECT COUNT(*) FROM event_progress_media m WHERE m.progress_update_id=u.id AND m.deletion_status='active') AS media_count
     FROM event_progress_updates u JOIN staff s ON s.id=u.staff_id JOIN events e ON e.id=u.event_id
     ${whereSql} ORDER BY u.created_at DESC LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );
  ok(res, rows, 'OK', { page, limit });
});

// List media for an update (authorized)
const listMedia = asyncHandler(async (req, res) => {
  const updateId = req.params.updateId;
  const [up] = await pool.query('SELECT event_id FROM event_progress_updates WHERE id=?', [updateId]);
  if (!up[0]) throw new ApiError(404, 'Update not found');
  const allowed = await canAccessEvent(req.user.id, req.user.role_name, req.user.staff_id, up[0].event_id);
  if (!allowed) throw new ApiError(403, 'Not authorized');
  const [rows] = await pool.query(
    `SELECT id, media_type, original_filename, uploaded_at, expires_at
     FROM event_progress_media WHERE progress_update_id=? AND deletion_status='active' ORDER BY id`,
    [updateId]
  );
  // compute expiry indicators
  const now = Date.now();
  rows.forEach((m) => {
    const days = Math.ceil((new Date(m.expires_at).getTime() - now) / (1000 * 60 * 60 * 24));
    m.expires_in_days = days;
    m.expiry_label = days <= 0 ? 'Expires today' : days === 1 ? 'Expires tomorrow' : `Expires in ${days} days`;
  });
  ok(res, rows);
});

// Serve media file (authenticated, private)
const serveMedia = asyncHandler(async (req, res) => {
  const mediaId = req.params.mediaId;
  const [rows] = await pool.query('SELECT * FROM event_progress_media WHERE id=? AND deletion_status=\'active\'', [mediaId]);
  if (!rows[0]) throw new ApiError(404, 'Media not found or expired');
  const m = rows[0];
  const allowed = await canAccessEvent(req.user.id, req.user.role_name, req.user.staff_id, m.event_id);
  if (!allowed) throw new ApiError(403, 'Not authorized');
  const filePath = path.resolve(m.storage_path);
  if (!fs.existsSync(filePath)) throw new ApiError(404, 'File missing');
  res.setHeader('Content-Type', m.mime_type || 'application/octet-stream');
  res.setHeader('Cache-Control', 'private, no-store');
  fs.createReadStream(filePath).pipe(res);
});

// Staff edits own progress update (status / category / description); managers may edit any
const PROGRESS_STATUSES = ['In Progress', 'Completed', 'Delayed', 'Blocked', 'Not Started'];
const updateOwn = asyncHandler(async (req, res) => {
  const b = req.body || {};
  const [rows] = await pool.query('SELECT * FROM event_progress_updates WHERE id=?', [req.params.id]);
  if (!rows[0]) throw new ApiError(404, 'Update not found');
  const isOwner = req.user.staff_id && rows[0].staff_id === req.user.staff_id;
  const isManager = ['Super Administrator', 'Administrator', 'Event Manager'].includes(req.user.role_name);
  if (!isOwner && !isManager) throw new ApiError(403, 'You can only edit your own progress updates');

  const sets = [];
  const vals = [];
  if (b.progress_status !== undefined) {
    if (!PROGRESS_STATUSES.includes(b.progress_status)) throw new ApiError(400, 'Invalid status');
    sets.push('progress_status=?'); vals.push(b.progress_status);
  }
  if (b.category !== undefined) { sets.push('category=?'); vals.push(b.category); }
  if (b.description !== undefined) { sets.push('description=?'); vals.push(b.description || null); }
  if (!sets.length) throw new ApiError(400, 'Nothing to update');

  vals.push(req.params.id);
  await pool.query(`UPDATE event_progress_updates SET ${sets.join(', ')} WHERE id=?`, vals);
  await logActivity(req.user.id, 'update', 'event_progress_updates', req.params.id, `Edited progress update (status: ${b.progress_status || rows[0].progress_status})`);
  ok(res, null, 'Progress update updated');
});

// Management comment / flag
const commentUpdate = asyncHandler(async (req, res) => {
  const { management_comment, flagged } = req.body;
  await pool.query('UPDATE event_progress_updates SET management_comment=?, flagged=? WHERE id=?',
    [management_comment || null, flagged ? 1 : 0, req.params.id]);
  ok(res, null, 'Update updated');
});

const removeUpdate = asyncHandler(async (req, res) => {
  await pool.query('DELETE FROM event_progress_updates WHERE id=?', [req.params.id]);
  ok(res, null, 'Update deleted');
});

module.exports = {
  addUpdate, listUpdates, listMedia, serveMedia, commentUpdate, removeUpdate, updateOwn,
  canAccessEvent, RETENTION_DAYS, addDays, PROGRESS_DIR, THUMB_DIR,
};
