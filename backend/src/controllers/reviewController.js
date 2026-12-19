const pool = require('../config/db');
const path = require('path');
const fs = require('fs');
const { ApiError } = require('../utils/ApiError');
const { asyncHandler } = require('../utils/helpers');
const { ok, created } = require('../utils/respond');
const { logActivity } = require('../services/audit');
const { UPLOAD_ROOT } = require('../config/storage');

const REVIEW_UPLOAD_DIR = path.join(UPLOAD_ROOT, 'reviews');

function getReviewPhotoPath(photoPath) {
  const prefix = '/uploads/reviews/';
  if (typeof photoPath !== 'string' || !photoPath.startsWith(prefix)) return null;
  const filename = path.basename(photoPath);
  if (!filename || filename === '.' || filename === path.sep) return null;
  return path.join(REVIEW_UPLOAD_DIR, filename);
}

const listPublic = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT id, customer_name, event_type, rating, review_text, photo_path, is_featured, created_at
     FROM reviews WHERE is_approved=1 AND is_published=1 ORDER BY is_featured DESC, created_at DESC`
  );
  ok(res, rows);
});

// Serve an approved review photo (public)
const servePhoto = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT photo_path FROM reviews WHERE id=? AND is_approved=1 AND is_published=1', [req.params.id]);
  if (!rows[0] || !rows[0].photo_path) throw new ApiError(404, 'Not found');
  const fp = getReviewPhotoPath(rows[0].photo_path);
  if (!fp || !fs.existsSync(fp)) throw new ApiError(404, 'File missing');
  res.type(fp);
  fs.createReadStream(fp).pipe(res);
});

const listAll = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM reviews ORDER BY created_at DESC');
  ok(res, rows);
});

const create = asyncHandler(async (req, res) => {
  const { customer_name, event_type, rating, review_text, is_approved, is_published, is_featured } = req.body;
  if (!customer_name) throw new ApiError(400, 'customer_name is required');
  const photoPath = req.file ? `/uploads/reviews/${req.file.filename}` : null;
  const [r] = await pool.query(
    `INSERT INTO reviews (customer_name, event_type, rating, review_text, photo_path, is_approved, is_published, is_featured)
     VALUES (?,?,?,?,?,?,?,?)`,
    [customer_name, event_type || null, rating || 5, review_text || null, photoPath,
      is_approved !== undefined ? (is_approved ? 1 : 0) : 0,
      is_published !== undefined ? (is_published ? 1 : 0) : 1,
      is_featured ? 1 : 0]
  );
  await logActivity(req.user.id, 'create', 'reviews', r.insertId, `Created review by ${customer_name}`);
  created(res, { id: r.insertId });
});

const update = asyncHandler(async (req, res) => {
  const b = req.body;
  const [cur] = await pool.query('SELECT * FROM reviews WHERE id=?', [req.params.id]);
  if (!cur[0]) throw new ApiError(404, 'Review not found');
  let photoPath = cur[0].photo_path;
  if (req.file) {
    const oldPhotoPath = getReviewPhotoPath(cur[0].photo_path);
    if (oldPhotoPath && fs.existsSync(oldPhotoPath)) fs.unlinkSync(oldPhotoPath);
    photoPath = `/uploads/reviews/${req.file.filename}`;
  }
  await pool.query(
    `UPDATE reviews SET customer_name=?, event_type=?, rating=?, review_text=?, photo_path=?, is_approved=?, is_published=?, is_featured=? WHERE id=?`,
    [b.customer_name !== undefined ? b.customer_name : cur[0].customer_name,
      b.event_type !== undefined ? b.event_type : cur[0].event_type,
      b.rating !== undefined ? b.rating : cur[0].rating,
      b.review_text !== undefined ? b.review_text : cur[0].review_text,
      photoPath,
      b.is_approved !== undefined ? (b.is_approved ? 1 : 0) : cur[0].is_approved,
      b.is_published !== undefined ? (b.is_published ? 1 : 0) : cur[0].is_published,
      b.is_featured !== undefined ? (b.is_featured ? 1 : 0) : cur[0].is_featured,
      req.params.id]
  );
  ok(res, null, 'Review updated');
});

const remove = asyncHandler(async (req, res) => {
  const [cur] = await pool.query('SELECT photo_path FROM reviews WHERE id=?', [req.params.id]);
  const photoPath = cur[0] && getReviewPhotoPath(cur[0].photo_path);
  if (photoPath && fs.existsSync(photoPath)) fs.unlinkSync(photoPath);
  await pool.query('DELETE FROM reviews WHERE id=?', [req.params.id]);
  ok(res, null, 'Review deleted');
});

// Public submission (requires admin approval)
const submitPublic = asyncHandler(async (req, res) => {
  const { customer_name, event_type, rating, review_text } = req.body;
  if (!customer_name || !review_text) throw new ApiError(400, 'customer_name and review_text are required');
  const photoPath = req.file ? `/uploads/reviews/${req.file.filename}` : null;
  const [r] = await pool.query(
    `INSERT INTO reviews (customer_name, event_type, rating, review_text, photo_path, is_approved, is_published)
     VALUES (?,?,?,?,?, 0, 0)`,
    [customer_name, event_type || null, rating || 5, review_text, photoPath]
  );
  created(res, { id: r.insertId }, 'Thank you! Your review has been submitted for approval.');
});

module.exports = { listPublic, servePhoto, listAll, create, update, remove, submitPublic };