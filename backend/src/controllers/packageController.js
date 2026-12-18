const pool = require('../config/db');
const { ApiError } = require('../utils/ApiError');
const { asyncHandler, parsePagination } = require('../utils/helpers');
const { ok, created } = require('../utils/respond');
const { logActivity } = require('../services/audit');

const listPublic = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM service_packages WHERE is_active = 1 ORDER BY id');
  ok(res, rows);
});

const listAll = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const [rows] = await pool.query('SELECT * FROM service_packages ORDER BY id LIMIT ? OFFSET ?', [limit, offset]);
  const [cnt] = await pool.query('SELECT COUNT(*) AS total FROM service_packages');
  ok(res, rows, 'OK', { total: cnt[0].total, page, limit });
});

const getOne = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM service_packages WHERE id = ?', [req.params.id]);
  if (!rows[0]) throw new ApiError(404, 'Package not found');
  ok(res, rows[0]);
});

const create = asyncHandler(async (req, res) => {
  const { name, description, price, is_active } = req.body;
  if (!name) throw new ApiError(400, 'Name is required');
  const [r] = await pool.query(
    'INSERT INTO service_packages (name, description, price, is_active) VALUES (?,?,?,?)',
    [name, description || null, price || null, is_active !== undefined ? is_active : 1]
  );
  await logActivity(req.user.id, 'create', 'service_packages', r.insertId, `Created package ${name}`);
  created(res, { id: r.insertId });
});

const update = asyncHandler(async (req, res) => {
  const { name, description, price, is_active } = req.body;
  await pool.query(
    `UPDATE service_packages SET name=?, description=?, price=?, is_active=? WHERE id=?`,
    [name, description || null, price || null, is_active, req.params.id]
  );
  await logActivity(req.user.id, 'update', 'service_packages', req.params.id, `Updated package ${name}`);
  ok(res, null, 'Package updated');
});

const remove = asyncHandler(async (req, res) => {
  await pool.query('DELETE FROM service_packages WHERE id = ?', [req.params.id]);
  await logActivity(req.user.id, 'delete', 'service_packages', req.params.id, 'Deleted package');
  ok(res, null, 'Package deleted');
});

module.exports = { listPublic, listAll, getOne, create, update, remove };
