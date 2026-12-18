const pool = require('../config/db');
const { ApiError } = require('../utils/ApiError');
const { asyncHandler, generateReference } = require('../utils/helpers');
const { ok, created } = require('../utils/respond');
const { logActivity } = require('../services/audit');

const list = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM vehicles ORDER BY id DESC');
  ok(res, rows);
});

const create = asyncHandler(async (req, res) => {
  const b = req.body;
  if (!b.name) throw new ApiError(400, 'Name required');
  const code = b.vehicle_code || generateReference('VEH');
  const [r] = await pool.query(
    `INSERT INTO vehicles (vehicle_code, name, plate_number, vehicle_type, capacity, driver_name, status, maintenance_date, notes)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    [code, b.name, b.plate_number || null, b.vehicle_type || null, b.capacity || null, b.driver_name || null, b.status || 'Available', b.maintenance_date || null, b.notes || null]
  );
  await logActivity(req.user.id, 'create', 'vehicles', r.insertId, `Created vehicle ${b.name}`);
  created(res, { id: r.insertId });
});

const update = asyncHandler(async (req, res) => {
  const b = req.body;
  await pool.query(
    `UPDATE vehicles SET name=?, plate_number=?, vehicle_type=?, capacity=?, driver_name=?, status=?, maintenance_date=?, notes=? WHERE id=?`,
    [b.name, b.plate_number || null, b.vehicle_type || null, b.capacity || null, b.driver_name || null, b.status || 'Available', b.maintenance_date || null, b.notes || null, req.params.id]
  );
  ok(res, null, 'Vehicle updated');
});

const remove = asyncHandler(async (req, res) => {
  await pool.query('DELETE FROM vehicles WHERE id=?', [req.params.id]);
  ok(res, null, 'Vehicle deleted');
});

// Assignments with overlap prevention
const listAssignments = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT va.*, v.name AS vehicle_name, e.event_name FROM vehicle_assignments va
     JOIN vehicles v ON v.id=va.vehicle_id JOIN events e ON e.id=va.event_id ORDER BY va.id DESC`
  );
  ok(res, rows);
});

const assignVehicle = asyncHandler(async (req, res) => {
  const b = req.body;
  if (!b.event_id || !b.vehicle_id) throw new ApiError(400, 'event_id and vehicle_id required');
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    if (b.departure_time && b.return_time) {
      const [conflicts] = await conn.query(
        `SELECT COUNT(*) AS cnt FROM vehicle_assignments
         WHERE vehicle_id=? AND status IN ('Assigned','In Use')
         AND NOT (return_time <= ? OR departure_time >= ?)`,
        [b.vehicle_id, b.departure_time, b.return_time]
      );
      if (conflicts[0].cnt > 0) throw new ApiError(409, 'Vehicle has a conflicting assignment in this period');
    }
    const [r] = await conn.query(
      `INSERT INTO vehicle_assignments (event_id, vehicle_id, driver_name, equipment_transported, departure_time, expected_arrival, return_time, status, notes)
       VALUES (?,?,?,?,?,?,?, 'Assigned', ?)`,
      [b.event_id, b.vehicle_id, b.driver_name || null, b.equipment_transported || null, b.departure_time || null, b.expected_arrival || null, b.return_time || null, b.notes || null]
    );
    await conn.commit();
    created(res, { id: r.insertId });
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
});

const updateAssignmentStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  await pool.query('UPDATE vehicle_assignments SET status=? WHERE id=?', [status, req.params.id]);
  ok(res, null, 'Assignment updated');
});

const removeAssignment = asyncHandler(async (req, res) => {
  await pool.query('DELETE FROM vehicle_assignments WHERE id=?', [req.params.id]);
  ok(res, null, 'Assignment removed');
});

module.exports = { list, create, update, remove, listAssignments, assignVehicle, updateAssignmentStatus, removeAssignment };