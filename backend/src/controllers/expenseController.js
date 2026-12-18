const pool = require('../config/db');
const { ApiError } = require('../utils/ApiError');
const { asyncHandler, parsePagination } = require('../utils/helpers');
const { ok, created } = require('../utils/respond');
const { logActivity } = require('../services/audit');

const list = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const where = [];
  const params = [];
  if (req.query.event_id) { where.push('event_id=?'); params.push(req.query.event_id); }
  if (req.query.category) { where.push('category=?'); params.push(req.query.category); }
  const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const [rows] = await pool.query(
    `SELECT e.*, ev.event_name FROM expenses e LEFT JOIN events ev ON ev.id=e.event_id
     ${whereSql} ORDER BY e.id DESC LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );
  const [cnt] = await pool.query(`SELECT COUNT(*) AS total FROM expenses e ${whereSql}`, params);
  ok(res, rows, 'OK', { total: cnt[0].total, page, limit });
});

const create = asyncHandler(async (req, res) => {
  const b = req.body;
  if (!b.category || !b.amount) throw new ApiError(400, 'category and amount required');
  const [r] = await pool.query(
    `INSERT INTO expenses (event_id, category, description, amount, expense_date, payment_method, receipt_path, recorded_by_user_id, notes)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    [b.event_id || null, b.category, b.description || null, b.amount, b.expense_date || new Date(), b.payment_method || 'Cash', b.receipt_path || null, req.user.id, b.notes || null]
  );
  await logActivity(req.user.id, 'create', 'expenses', r.insertId, `Recorded expense ${b.amount}`);
  created(res, { id: r.insertId });
});

const update = asyncHandler(async (req, res) => {
  const b = req.body;
  await pool.query(
    `UPDATE expenses SET event_id=?, category=?, description=?, amount=?, expense_date=?, payment_method=?, notes=? WHERE id=?`,
    [b.event_id || null, b.category, b.description || null, b.amount, b.expense_date || new Date(), b.payment_method || 'Cash', b.notes || null, req.params.id]
  );
  ok(res, null, 'Expense updated');
});

const remove = asyncHandler(async (req, res) => {
  await pool.query('DELETE FROM expenses WHERE id=?', [req.params.id]);
  ok(res, null, 'Expense deleted');
});

const summary = asyncHandler(async (req, res) => {
  const [total] = await pool.query('SELECT COALESCE(SUM(amount),0) AS total FROM expenses');
  const [byEvent] = await pool.query(
    `SELECT e.event_id, ev.event_name, COALESCE(SUM(e.amount),0) AS total
     FROM expenses e LEFT JOIN events ev ON ev.id=e.event_id GROUP BY e.event_id`
  );
  const [byCategory] = await pool.query('SELECT category, COALESCE(SUM(amount),0) AS total FROM expenses GROUP BY category');
  const [monthly] = await pool.query(
    `SELECT DATE_FORMAT(expense_date,'%Y-%m') AS month, COALESCE(SUM(amount),0) AS total
     FROM expenses GROUP BY month ORDER BY month DESC`
  );
  ok(res, { total: total[0].total, by_event: byEvent, by_category: byCategory, monthly });
});

module.exports = { list, create, update, remove, summary };