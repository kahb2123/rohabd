const pool = require('../config/db');
const bcrypt = require('bcryptjs');
const { ApiError } = require('../utils/ApiError');
const { asyncHandler, parsePagination } = require('../utils/helpers');
const { ok, created } = require('../utils/respond');
const { logActivity } = require('../services/audit');

const list = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const [rows] = await pool.query(
    `SELECT u.id, u.full_name, u.email, u.phone, u.is_active, u.last_login, u.must_change_password, r.name AS role_name, u.staff_id
     FROM users u JOIN roles r ON r.id=u.role_id ORDER BY u.id LIMIT ? OFFSET ?`,
    [limit, offset]
  );
  const [cnt] = await pool.query('SELECT COUNT(*) AS total FROM users');
  ok(res, rows, 'OK', { total: cnt[0].total, page, limit });
});

const create = asyncHandler(async (req, res) => {
  const { full_name, email, phone, password, role_id, staff_id, must_change_password } = req.body;
  if (!full_name || !email || !password) throw new ApiError(400, 'full_name, email and password required');
  const hash = await bcrypt.hash(password, 10);
  const [r] = await pool.query(
    'INSERT INTO users (full_name, email, phone, password_hash, role_id, staff_id, must_change_password) VALUES (?,?,?,?,?,?,?)',
    [full_name, email, phone || null, hash, role_id, staff_id || null, must_change_password ? 1 : 0]
  );
  await logActivity(req.user.id, 'create', 'users', r.insertId, `Created user ${email}`);
  created(res, { id: r.insertId });
});

const update = asyncHandler(async (req, res) => {
  const { full_name, email, phone, role_id, staff_id, is_active, must_change_password, password } = req.body;
  const sets = ['full_name=?', 'email=?', 'phone=?', 'role_id=?', 'staff_id=?', 'is_active=?', 'must_change_password=?'];
  const vals = [full_name, email, phone || null, role_id, staff_id || null, is_active !== undefined ? (is_active ? 1 : 0) : 1, must_change_password ? 1 : 0];
  if (password) {
    const hash = await bcrypt.hash(password, 10);
    sets.push('password_hash=?');
    vals.push(hash);
  }
  sets.push('WHERE id=?');
  vals.push(req.params.id);
  await pool.query(`UPDATE users SET ${sets.join(', ')}`, vals);
  await logActivity(req.user.id, 'update', 'users', req.params.id, `Updated user ${email}`);
  ok(res, null, 'User updated');
});

const remove = asyncHandler(async (req, res) => {
  if (parseInt(req.params.id, 10) === req.user.id) throw new ApiError(400, 'Cannot delete your own account');
  await pool.query('DELETE FROM users WHERE id=?', [req.params.id]);
  ok(res, null, 'User deleted');
});

const listRoles = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM roles ORDER BY id');
  ok(res, rows);
});

const listPermissions = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT id, name, description FROM permissions ORDER BY id');
  const permissions = req.user.role_name === 'Super Administrator'
    ? rows
    : rows.filter((permission) => req.user.permissions.includes(permission.name));
  ok(res, permissions);
});

const createRole = asyncHandler(async (req, res) => {
  const name = String(req.body?.name || '').trim();
  const description = String(req.body?.description || '').trim() || null;
  const permissionIds = req.body?.permission_ids;
  if (!name) throw new ApiError(400, 'Role name is required');
  if (name.length > 50) throw new ApiError(400, 'Role name must be 50 characters or fewer');
  if (!Array.isArray(permissionIds) || !permissionIds.length || permissionIds.some((id) => !Number.isInteger(Number(id)) || Number(id) < 1)) {
    throw new ApiError(400, 'Choose at least one valid permission for this role');
  }

  const uniquePermissionIds = [...new Set(permissionIds.map(Number))];
  const conn = await pool.getConnection();
  let roleId;
  try {
    await conn.beginTransaction();
    const [existingPermissions] = await conn.query(
      'SELECT id, name FROM permissions WHERE id IN (?)',
      [uniquePermissionIds]
    );
    if (existingPermissions.length !== uniquePermissionIds.length) throw new ApiError(400, 'One or more selected permissions are invalid');
    if (req.user.role_name !== 'Super Administrator' && existingPermissions.some((permission) => !req.user.permissions.includes(permission.name))) {
      throw new ApiError(403, 'You cannot assign permissions that are not available to your account');
    }

    const [role] = await conn.query('INSERT INTO roles (name, description) VALUES (?,?)', [name, description]);
    roleId = role.insertId;
    for (const permissionId of uniquePermissionIds) {
      await conn.query('INSERT INTO role_permissions (role_id, permission_id) VALUES (?,?)', [roleId, permissionId]);
    }
    await conn.commit();
  } catch (error) {
    try { await conn.rollback(); } catch (rollbackError) { console.error('Failed to roll back role creation', rollbackError); }
    if (error.code === 'ER_DUP_ENTRY') throw new ApiError(409, 'A role with this name already exists');
    throw error;
  } finally {
    conn.release();
  }

  await logActivity(req.user.id, 'create', 'roles', roleId, `Created role ${name}`);
  created(res, { id: roleId, name, description });
});

module.exports = { list, create, update, remove, listRoles, listPermissions, createRole };