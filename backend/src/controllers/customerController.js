const pool = require('../config/db');
const { ApiError } = require('../utils/ApiError');
const { asyncHandler, parsePagination } = require('../utils/helpers');
const { ok, created } = require('../utils/respond');
const { logActivity } = require('../services/audit');

const list = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const where = [];
  const params = [];
  if (req.query.search) {
    where.push('(full_name LIKE ? OR phone LIKE ? OR email LIKE ?)');
    const s = `%${req.query.search}%`;
    params.push(s, s, s);
  }
  const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const [rows] = await pool.query(
    `SELECT c.*, (SELECT COUNT(*) FROM bookings b WHERE b.customer_id=c.id) AS booking_count
     FROM customers c ${whereSql} ORDER BY c.id DESC LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );
  const [cnt] = await pool.query(`SELECT COUNT(*) AS total FROM customers c ${whereSql}`, params);
  ok(res, rows, 'OK', { total: cnt[0].total, page, limit });
});

const getOne = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM customers WHERE id=?', [req.params.id]);
  if (!rows[0]) throw new ApiError(404, 'Customer not found');
  const [bookings] = await pool.query('SELECT * FROM bookings WHERE customer_id=? ORDER BY id DESC', [req.params.id]);
  const [payments] = await pool.query('SELECT * FROM payments WHERE customer_id=? ORDER BY id DESC', [req.params.id]);
  rows[0].bookings = bookings;
  rows[0].payments = payments;
  ok(res, rows[0]);
});

const create = asyncHandler(async (req, res) => {
  const { full_name, phone, email, address, notes } = req.body;
  if (!full_name || !phone) throw new ApiError(400, 'Full name and phone are required');
  const [r] = await pool.query('INSERT INTO customers (full_name, phone, email, address, notes) VALUES (?,?,?,?,?)',
    [full_name, phone, email || null, address || null, notes || null]);
  await logActivity(req.user.id, 'create', 'customers', r.insertId, `Created customer ${full_name}`);
  created(res, { id: r.insertId });
});

const update = asyncHandler(async (req, res) => {
  const { full_name, phone, email, address, notes } = req.body;
  await pool.query('UPDATE customers SET full_name=?, phone=?, email=?, address=?, notes=? WHERE id=?',
    [full_name, phone, email || null, address || null, notes || null, req.params.id]);
  ok(res, null, 'Customer updated');
});

const remove = asyncHandler(async (req, res) => {
  await pool.query('DELETE FROM customers WHERE id=?', [req.params.id]);
  ok(res, null, 'Customer deleted');
});

module.exports = { list, getOne, create, update, remove };