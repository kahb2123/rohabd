const pool = require('../config/db');
const bcrypt = require('bcryptjs');
const { ApiError } = require('../utils/ApiError');
const { asyncHandler } = require('../utils/helpers');
const { ok } = require('../utils/respond');
const { signToken } = require('../middleware/auth');
const { logActivity } = require('../services/audit');

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) throw new ApiError(400, 'Email and password are required');
  const [rows] = await pool.query(
    `SELECT u.*, r.name AS role_name FROM users u
     JOIN roles r ON r.id = u.role_id WHERE u.email = ?`,
    [email]
  );
  const user = rows[0];
  if (!user || !user.is_active) throw new ApiError(401, 'Invalid credentials');
  const match = await bcrypt.compare(password, user.password_hash);
  if (!match) throw new ApiError(401, 'Invalid credentials');
  await pool.query('UPDATE users SET last_login = NOW() WHERE id = ?', [user.id]);
  const token = signToken(user);
  await logActivity(user.id, 'login', 'users', user.id, `${user.full_name} logged in`);
  ok(res, {
    token,
    must_change_password: user.must_change_password === 1,
    user: { id: user.id, full_name: user.full_name, email: user.email, role_id: user.role_id, role_name: user.role_name, staff_id: user.staff_id },
  }, 'Login successful');
});

const me = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT u.id, u.full_name, u.email, u.phone, u.role_id, u.staff_id, u.must_change_password, r.name AS role_name
     FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = ?`,
    [req.user.id]
  );
  if (!rows[0]) throw new ApiError(404, 'User not found');
  ok(res, { user: rows[0], permissions: req.user.permissions });
});

const changePassword = asyncHandler(async (req, res) => {
  const { current_password, new_password } = req.body;
  if (!new_password || new_password.length < 6) throw new ApiError(400, 'New password must be at least 6 characters');
  const [rows] = await pool.query('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
  const match = await bcrypt.compare(current_password || '', rows[0].password_hash);
  if (!match) throw new ApiError(400, 'Current password is incorrect');
  const hash = await bcrypt.hash(new_password, 10);
  await pool.query('UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?', [hash, req.user.id]);
  ok(res, null, 'Password changed');
});

// First-time password change (no current_password required) — used when must_change_password is set
const changePasswordFirst = asyncHandler(async (req, res) => {
  const { new_password } = req.body;
  if (!new_password || new_password.length < 6) throw new ApiError(400, 'New password must be at least 6 characters');
  const hash = await bcrypt.hash(new_password, 10);
  await pool.query('UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?', [hash, req.user.id]);
  ok(res, null, 'Password changed successfully');
});

module.exports = { login, me, changePassword, changePasswordFirst };