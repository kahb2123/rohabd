const pool = require('../config/db');
const path = require('path');
const fs = require('fs');
const { ApiError } = require('../utils/ApiError');
const { asyncHandler } = require('../utils/helpers');
const { ok, created } = require('../utils/respond');
const { logActivity, createNotification } = require('../services/audit');
const { PROGRESS_DIR, THUMB_DIR, validateFileType } = require('../config/storage');
const { canAccessEvent, RETENTION_DAYS, addDays } = require('./progressController');

// Upload one or more media files linked to a progress update
const uploadMedia = asyncHandler(async (req, res) => {
  const eventId = parseInt(req.body.event_id, 10);
  const staffId = parseInt(req.body.staff_id, 10);
  const taskId = req.body.task_id ? parseInt(req.body.task_id, 10) : null;
  const description = req.body.description || null;
  const category = req.body.category || 'Work in Progress';
  const progressStatus = req.body.progress_status || 'In Progress';

  if (!eventId || !staffId) throw new ApiError(400, 'event_id and staff_id required');
  const allowed = await canAccessEvent(req.user.id, req.user.role_name, req.user.staff_id, eventId);
  if (!allowed) throw new ApiError(403, 'Not authorized for this event');

  const files = req.files || [];
  if (!files.length && !description) throw new ApiError(400, 'No files or description provided');

  // Validate all files first
  for (const f of files) {
    if (!validateFileType(f)) {
      // cleanup already-stored files
      for (const x of files) { try { fs.unlinkSync(x.path); } catch (e) {} }
      throw new ApiError(400, `Unsupported file type: ${f.originalname}`);
    }
  }

  // Create a progress update (text or attached to media)
  const [upd] = await pool.query(
    `INSERT INTO event_progress_updates (event_id, task_id, staff_id, description, category, progress_status)
     VALUES (?,?,?,?,?,?)`,
    [eventId, taskId, staffId, description, category, progressStatus]
  );
  const updateId = upd.insertId;

  const stored = [];
  for (const f of files) {
    const isVideo = f.mimetype.startsWith('video/');
    const expiresAt = addDays(new Date(), RETENTION_DAYS);
    const [m] = await pool.query(
      `INSERT INTO event_progress_media (progress_update_id, event_id, task_id, staff_id, original_filename,
         stored_filename, storage_path, media_type, mime_type, file_size, expires_at, deletion_status)
       VALUES (?,?,?,?,?,?,?,?,?,?,?, 'active')`,
      [updateId, eventId, taskId, staffId, f.originalname, f.filename, f.path, isVideo ? 'video' : 'image', f.mimetype, f.size, expiresAt]
    );
    stored.push({ id: m.insertId, stored_filename: f.filename, media_type: isVideo ? 'video' : 'image' });
  }

  await logActivity(req.user.id, 'upload', 'event_progress_media', updateId, `Uploaded ${files.length} file(s)`);
  const [admins] = await pool.query("SELECT u.id AS id FROM users u JOIN roles r ON r.id=u.role_id WHERE r.name IN ('Super Administrator','Administrator','Event Manager') AND u.is_active=1");
  for (const a of admins) await createNotification({ userId: a.id, type: 'progress_upload', title: 'Work Progress', message: 'New media uploaded', relatedEntity: 'event', relatedId: eventId });

  created(res, { update_id: updateId, media: stored }, 'Upload successful');
});

module.exports = { uploadMedia };
