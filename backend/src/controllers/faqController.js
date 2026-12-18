const pool = require('../config/db');
const { ApiError } = require('../utils/ApiError');
const { asyncHandler } = require('../utils/helpers');
const { ok, created } = require('../utils/respond');

const listPublic = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT id, question, answer FROM faqs WHERE is_active=1 ORDER BY sort_order, id');
  ok(res, rows);
});

const listAll = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM faqs ORDER BY sort_order, id');
  ok(res, rows);
});

const create = asyncHandler(async (req, res) => {
  const { question, answer, sort_order, is_active } = req.body;
  if (!question) throw new ApiError(400, 'question is required');
  const [r] = await pool.query(
    'INSERT INTO faqs (question, answer, sort_order, is_active) VALUES (?,?,?,?)',
    [question, answer || null, sort_order || 0, is_active !== undefined ? (is_active ? 1 : 0) : 1]
  );
  created(res, { id: r.insertId });
});

const update = asyncHandler(async (req, res) => {
  const b = req.body;
  await pool.query(
    'UPDATE faqs SET question=?, answer=?, sort_order=?, is_active=? WHERE id=?',
    [b.question, b.answer || null, b.sort_order || 0, b.is_active !== undefined ? (b.is_active ? 1 : 0) : 1, req.params.id]
  );
  ok(res, null, 'FAQ updated');
});

const remove = asyncHandler(async (req, res) => {
  await pool.query('DELETE FROM faqs WHERE id=?', [req.params.id]);
  ok(res, null, 'FAQ deleted');
});

module.exports = { listPublic, listAll, create, update, remove };