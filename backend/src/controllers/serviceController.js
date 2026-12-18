const pool = require('../config/db');
const { ApiError } = require('../utils/ApiError');
const { asyncHandler, parsePagination } = require('../utils/helpers');
const { ok, created } = require('../utils/respond');
const { logActivity } = require('../services/audit');

const listPublic = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM services WHERE is_active = 1 ORDER BY sort_order, id');
  ok(res, rows);
});

const listAll = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const [rows] = await pool.query('SELECT * FROM services ORDER BY id LIMIT ? OFFSET ?', [limit, offset]);
  const [cnt] = await pool.query('SELECT COUNT(*) AS total FROM services');
  ok(res, rows, 'OK', { total: cnt[0].total, page, limit });
});

const getOne = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM services WHERE id = ?', [req.params.id]);
  if (!rows[0]) throw new ApiError(404, 'Service not found');
  ok(res, rows[0]);
});

const create = asyncHandler(async (req, res) => {
  const { name, slug, short_description, description, image_path, icon, price, sort_order } = req.body;
  if (!name) throw new ApiError(400, 'Name is required');
  const [r] = await pool.query(
    'INSERT INTO services (name, slug, short_description, description, image_path, icon, price, sort_order) VALUES (?,?,?,?,?,?,?,?)',
    [name, slug || name.toLowerCase().replace(/\s+/g, '-'), short_description, description, image_path, icon, price || null, sort_order || 0]
  );
  await logActivity(req.user.id, 'create', 'services', r.insertId, `Created service ${name}`);
  created(res, { id: r.insertId });
});

const update = asyncHandler(async (req, res) => {
  const { name, slug, short_description, description, image_path, icon, price, is_active, sort_order } = req.body;
  await pool.query(
    `UPDATE services SET name=?, slug=?, short_description=?, description=?, image_path=?, icon=?, price=?, is_active=?, sort_order=? WHERE id=?`,
    [name, slug, short_description, description, image_path, icon, price || null, is_active, sort_order || 0, req.params.id]
  );
  await logActivity(req.user.id, 'update', 'services', req.params.id, `Updated service ${name}`);
  ok(res, null, 'Service updated');
});

const remove = asyncHandler(async (req, res) => {
  await pool.query('DELETE FROM services WHERE id = ?', [req.params.id]);
  await logActivity(req.user.id, 'delete', 'services', req.params.id, 'Deleted service');
  ok(res, null, 'Service deleted');
});

module.exports = { listPublic, listAll, getOne, create, update, remove };