const pool = require('../config/db');
const bcrypt = require('bcryptjs');
const { ApiError } = require('../utils/ApiError');
const { asyncHandler, parsePagination, generateReference } = require('../utils/helpers');
const { ok, created } = require('../utils/respond');
const { logActivity, createNotification } = require('../services/audit');

const list = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const where = [];
  const params = [];
  if (req.query.search) {
    where.push('(full_name LIKE ? OR phone LIKE ? OR position LIKE ?)');
    const s = `%${req.query.search}%`;
    params.push(s, s, s);
  }
  if (req.query.status) { where.push('employment_status=?'); params.push(req.query.status); }
  const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const [rows] = await pool.query(`SELECT * FROM staff ${whereSql} ORDER BY id DESC LIMIT ? OFFSET ?`, [...params, limit, offset]);
  const [cnt] = await pool.query(`SELECT COUNT(*) AS total FROM staff ${whereSql}`, params);
  ok(res, rows, 'OK', { total: cnt[0].total, page, limit });
});

const getOne = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM staff WHERE id=?', [req.params.id]);
  if (!rows[0]) throw new ApiError(404, 'Staff not found');
  const [assignments] = await pool.query(
    `SELECT sa.*, e.event_name, e.event_date FROM staff_assignments sa JOIN events e ON e.id=sa.event_id WHERE sa.staff_id=?`,
    [req.params.id]
  );
  const [leave] = await pool.query('SELECT * FROM staff_availability WHERE staff_id=?', [req.params.id]);
  rows[0].assignments = assignments;
  rows[0].availability = leave;
  ok(res, rows[0]);
});

const create = asyncHandler(async (req, res) => {
  const b = req.body;
  if (!b.full_name) throw new ApiError(400, 'Full name required');
  const code = b.employee_code || generateReference('EMP');
  const [r] = await pool.query(
    `INSERT INTO staff (employee_code, full_name, phone, email, address, profile_image_path, position, department, skills,
       employment_date, employment_status, emergency_contact, notes) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [code, b.full_name, b.phone || null, b.email || null, b.address || null, b.profile_image_path || null, b.position || null,
      b.department || null, b.skills || null, b.employment_date || null, b.employment_status || 'Active', b.emergency_contact || null, b.notes || null]
  );
  const staffId = r.insertId;

  // Create linked user account if a password is provided (so the staff member can log in)
  if (b.password) {
    if (!b.role_id) throw new ApiError(400, 'Role is required when setting a password');
    const hash = await bcrypt.hash(b.password, 10);
    await pool.query(
      'INSERT INTO users (full_name, email, phone, password_hash, role_id, staff_id, must_change_password) VALUES (?,?,?,?,?,?,1)',
      [b.full_name, b.email || null, b.phone || null, hash, b.role_id, staffId]
    );
  }

  await logActivity(req.user.id, 'create', 'staff', staffId, `Created staff ${b.full_name}`);
  created(res, { id: staffId });
});

const update = asyncHandler(async (req, res) => {
  const b = req.body;
  await pool.query(
    `UPDATE staff SET full_name=?, phone=?, email=?, address=?, profile_image_path=?, position=?, department=?, skills=?,
       employment_date=?, employment_status=?, emergency_contact=?, notes=? WHERE id=?`,
    [b.full_name, b.phone || null, b.email || null, b.address || null, b.profile_image_path || null, b.position || null,
      b.department || null, b.skills || null, b.employment_date || null, b.employment_status || 'Active', b.emergency_contact || null, b.notes || null, req.params.id]
  );

  // Update linked user account password if provided
  if (b.password) {
    const hash = await bcrypt.hash(b.password, 10);
    const [users] = await pool.query('SELECT id FROM users WHERE staff_id=?', [req.params.id]);
    if (users[0]) {
      await pool.query('UPDATE users SET password_hash=? WHERE id=?', [hash, users[0].id]);
    }
  }

  ok(res, null, 'Staff updated');
});

const remove = asyncHandler(async (req, res) => {
  await pool.query('DELETE FROM staff WHERE id=?', [req.params.id]);
  ok(res, null, 'Staff deleted');
});

// Availability
const addLeave = asyncHandler(async (req, res) => {
  const { start_date, end_date, availability_type, notes } = req.body;
  if (!start_date || !end_date) throw new ApiError(400, 'start_date and end_date required');
  const [r] = await pool.query(
    'INSERT INTO staff_availability (staff_id, start_date, end_date, availability_type, notes) VALUES (?,?,?,?,?)',
    [req.params.id, start_date, end_date, availability_type || 'Leave', notes || null]
  );
  created(res, { id: r.insertId });
});

// Availability overview for assignment UI
const availabilityOverview = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT s.id, s.full_name, s.position,
       (SELECT COUNT(*) FROM staff_assignments sa WHERE sa.staff_id=s.id AND sa.status='Assigned' AND sa.response_status <> 'Rejected'
          AND sa.start_datetime <= NOW() AND sa.end_datetime >= NOW()) AS active_assignments,
       (SELECT COUNT(*) FROM staff_availability av WHERE av.staff_id=s.id AND NOW() BETWEEN av.start_date AND av.end_date) AS on_leave
     FROM staff s WHERE s.employment_status='Active'`
  );
  ok(res, rows);
});

module.exports = { list, getOne, create, update, remove, addLeave, availabilityOverview };