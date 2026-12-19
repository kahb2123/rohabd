const pool = require('../config/db');
const path = require('path');
const fs = require('fs');
const { ApiError } = require('../utils/ApiError');
const { asyncHandler } = require('../utils/helpers');
const { ok, created } = require('../utils/respond');
const { logActivity } = require('../services/audit');

const UPLOAD_DIR = process.env.UPLOAD_DIR || 'storage/uploads';

function resolveGalleryPath(p) {
  if (!p) return {};
  if (/^https?:\/\//i.test(p)) return { url: p };
  if (p.startsWith('/uploads/')) return { fp: path.join(UPLOAD_DIR, p.slice('/uploads/'.length)) };
  return { fp: path.resolve(p) };
}

function serveFile(res, p, mime) {
  const { url, fp } = resolveGalleryPath(p);
  if (url) return res.redirect(url);
  if (!fp || !fs.existsSync(fp)) {
    const samplePhoto = typeof p === 'string' && /^\/uploads\/gallery\/sample-([a-z0-9-]+)\.jpg$/i.exec(p);
    if (samplePhoto) {
      return res.redirect(`https://images.unsplash.com/photo-${samplePhoto[1]}?auto=format&fit=crop&w=1200&q=80`);
    }
    throw new ApiError(404, 'File missing');
  }
  res.setHeader('Content-Type', mime || 'application/octet-stream');
  fs.createReadStream(fp).pipe(res);
}

// Serve an approved public gallery file (image/video)
const servePublic = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM gallery_images WHERE id=? AND is_approved=1', [req.params.id]);
  if (!rows[0]) throw new ApiError(404, 'Not found');
  serveFile(res, rows[0].file_path, rows[0].mime_type);
});

// Serve an approved public thumbnail
const serveThumb = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM gallery_images WHERE id=? AND is_approved=1', [req.params.id]);
  if (!rows[0]) throw new ApiError(404, 'Not found');
  const p = rows[0].thumbnail_path || (rows[0].media_type === 'image' ? rows[0].file_path : null);
  if (!p) throw new ApiError(404, 'No thumbnail');
  serveFile(res, p, 'image/jpeg');
});

const listPublic = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT g.*, c.name AS category_name FROM gallery_images g
     LEFT JOIN gallery_categories c ON c.id=g.category_id
     WHERE g.is_approved=1 ORDER BY g.media_type, g.sort_order, g.id DESC`
  );
  ok(res, rows);
});

const listCategories = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM gallery_categories ORDER BY name');
  ok(res, rows);
});

const createCategory = asyncHandler(async (req, res) => {
  const { name } = req.body;
  if (!name) throw new ApiError(400, 'Name required');
  const [r] = await pool.query('INSERT INTO gallery_categories (name) VALUES (?)', [name]);
  created(res, { id: r.insertId });
});

const listAll = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT g.*, c.name AS category_name FROM gallery_images g LEFT JOIN gallery_categories c ON c.id=g.category_id ORDER BY g.id DESC`
  );
  ok(res, rows);
});

function extractYouTubeId(url) {
  if (!url) return null;
  const m = url.match(/(?:youtu\.be\/|v=)([A-Za-z0-9_-]{6,})/);
  if (m) return m[1];
  const shorts = url.match(/shorts\/([A-Za-z0-9_-]{6,})/);
  if (shorts) return shorts[1];
  return null;
}

function extractTikTokId(url) {
  if (!url) return null;
  const m = url.match(/\/video\/(\d+)/);
  return m ? m[1] : null;
}

// Create from uploaded files (images/videos) with optional poster
const create = asyncHandler(async (req, res) => {
  const files = req.files || [];
  if (!files.length) throw new ApiError(400, 'No files uploaded');
  const categoryId = req.body.category_id || null;
  const title = req.body.title || null;
  const description = req.body.description || null;
  const isApproved = req.body.is_approved !== undefined ? (req.body.is_approved ? 1 : 0) : 1;
  const created_ = [];
  for (const f of files) {
    const isVideo = f.mimetype.startsWith('video/');
    const [r] = await pool.query(
      `INSERT INTO gallery_images (category_id, title, description, file_path, media_type, source_type, mime_type, is_approved, uploaded_by_user_id)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [categoryId, title, description, `/uploads/gallery/${f.filename}`, isVideo ? 'video' : 'image', 'upload', f.mimetype, isApproved, req.user.id]
    );
    created_.push(r.insertId);
  }
  await logActivity(req.user.id, 'upload', 'gallery_images', created_[0], `Uploaded ${files.length} gallery file(s)`);
  created(res, { ids: created_ });
});

// Create external video (youtube/tiktok)
const createExternal = asyncHandler(async (req, res) => {
  const { platform, url, title, description, category_id, thumbnail_path, is_approved } = req.body;
  if (!platform || !url) throw new ApiError(400, 'platform and url are required');
  const sourceType = platform === 'youtube' ? 'youtube' : 'tiktok';
  const extId = sourceType === 'youtube' ? extractYouTubeId(url) : extractTikTokId(url);
  const thumb = thumbnail_path || (sourceType === 'youtube' && extId ? `https://img.youtube.com/vi/${extId}/hqdefault.jpg` : null);
  const [r] = await pool.query(
    `INSERT INTO gallery_images (category_id, title, description, file_path, thumbnail_path, media_type, source_type, external_video_url, external_video_id, mime_type, is_approved, uploaded_by_user_id)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    [category_id || null, title || null, description || null, url, thumb || null, 'video', sourceType, url, extId, null, is_approved !== undefined ? (is_approved ? 1 : 0) : 1, req.user.id]
  );
  await logActivity(req.user.id, 'create', 'gallery_images', r.insertId, `Added ${sourceType} video`);
  created(res, { id: r.insertId });
});

const update = asyncHandler(async (req, res) => {
  const { title, description, category_id, is_approved, sort_order, thumbnail_path, external_video_url } = req.body;
  await pool.query(
    `UPDATE gallery_images SET title=?, description=?, category_id=?, is_approved=?, sort_order=?, thumbnail_path=?, external_video_url=? WHERE id=?`,
    [
      title !== undefined ? (title || null) : null,
      description !== undefined ? (description || null) : null,
      category_id || null,
      is_approved !== undefined ? (is_approved ? 1 : 0) : 1,
      sort_order || 0,
      thumbnail_path !== undefined ? (thumbnail_path || null) : null,
      external_video_url !== undefined ? (external_video_url || null) : null,
      req.params.id
    ]
  );
  // Update external id if url changed for external videos
  if (external_video_url) {
    const [cur] = await pool.query('SELECT source_type FROM gallery_images WHERE id=?', [req.params.id]);
    if (cur[0] && cur[0].source_type !== 'upload') {
      const extId = cur[0].source_type === 'youtube' ? extractYouTubeId(external_video_url) : extractTikTokId(external_video_url);
      await pool.query('UPDATE gallery_images SET external_video_id=? WHERE id=?', [extId || null, req.params.id]);
    }
  }
  ok(res, null, 'Gallery item updated');
});

// Upload a poster/thumbnail image for an existing gallery item
const uploadThumb = asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, 'No thumbnail uploaded');
  const thumbPath = `/uploads/gallery/${req.file.filename}`;
  await pool.query('UPDATE gallery_images SET thumbnail_path=? WHERE id=?', [thumbPath, req.params.id]);
  await logActivity(req.user.id, 'upload', 'gallery_images', req.params.id, 'Uploaded gallery thumbnail');
  ok(res, { thumbnail_path: thumbPath }, 'Thumbnail uploaded');
});

const remove = asyncHandler(async (req, res) => {
  const [cur] = await pool.query('SELECT file_path, thumbnail_path, source_type FROM gallery_images WHERE id=?', [req.params.id]);
  await pool.query('DELETE FROM gallery_images WHERE id=?', [req.params.id]);
  // Clean up local files for uploaded media only
  if (cur[0] && cur[0].source_type === 'upload') {
    for (const p of [cur[0].file_path, cur[0].thumbnail_path]) {
      const { fp } = resolveGalleryPath(p);
      if (fp && fs.existsSync(fp)) { try { fs.unlinkSync(fp); } catch (_) {} }
    }
  }
  ok(res, null, 'Gallery item deleted');
});

module.exports = { listPublic, servePublic, serveThumb, listCategories, createCategory, listAll, create, createExternal, uploadThumb, update, remove };