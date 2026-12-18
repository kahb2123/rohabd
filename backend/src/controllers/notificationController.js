const pool = require('../config/db');
const { asyncHandler, parsePagination } = require('../utils/helpers');
const { ok } = require('../utils/respond');

const list = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const [rows] = await pool.query(
    `SELECT * FROM notifications WHERE user_id=? OR (user_id IS NULL AND (role_id=? OR role_id IS NULL))
     ORDER BY id DESC LIMIT ? OFFSET ?`,
    [req.user.id, req.user.role_id, limit, offset]
  );
  const [cnt] = await pool.query(
    `SELECT COUNT(*) AS total FROM notifications WHERE user_id=? OR (user_id IS NULL AND (role_id=? OR role_id IS NULL))`,
    [req.user.id, req.user.role_id]
  );
  const [unread] = await pool.query(
    `SELECT COUNT(*) AS cnt FROM notifications WHERE is_read=0 AND (user_id=? OR (user_id IS NULL AND (role_id=? OR role_id IS NULL)))`,
    [req.user.id, req.user.role_id]
  );
  ok(res, rows, 'OK', { total: cnt[0].total, unread: unread[0].cnt, page, limit });
});

const markRead = asyncHandler(async (req, res) => {
  await pool.query('UPDATE notifications SET is_read=1 WHERE id=? AND (user_id=? OR user_id IS NULL)', [req.params.id, req.user.id]);
  ok(res, null, 'Marked read');
});

const markAllRead = asyncHandler(async (req, res) => {
  await pool.query('UPDATE notifications SET is_read=1 WHERE (user_id=? OR (user_id IS NULL AND (role_id=? OR role_id IS NULL)))',
    [req.user.id, req.user.role_id]);
  ok(res, null, 'All marked read');
});

module.exports = { list, markRead, markAllRead };