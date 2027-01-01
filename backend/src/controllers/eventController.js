const pool = require('../config/db');
const { ApiError } = require('../utils/ApiError');
const { asyncHandler, generateReference } = require('../utils/helpers');
const { ok, created } = require('../utils/respond');
const { logActivity } = require('../services/audit');
const { returnMaterialsForEvent } = require('./bomController');

const list = asyncHandler(async (req, res) => {
  const where = [];
  const params = [];
  if (req.query.status) { where.push('e.status=?'); params.push(req.query.status); }
  if (req.query.from) { where.push('e.event_date >= ?'); params.push(req.query.from); }
  if (req.query.to) { where.push('e.event_date <= ?'); params.push(req.query.to); }
  const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const [rows] = await pool.query(
    `SELECT e.*, c.full_name AS customer_name, c.phone AS customer_phone,
       (SELECT COUNT(*) FROM staff_assignments sa WHERE sa.event_id=e.id AND sa.response_status <> 'Rejected') AS staff_count
     FROM events e JOIN customers c ON c.id=e.customer_id
     ${whereSql} ORDER BY e.event_date ASC`,
    params
  );
  ok(res, rows);
});

const getOne = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT e.*, c.full_name AS customer_name, c.phone AS customer_phone
     FROM events e JOIN customers c ON c.id=e.customer_id WHERE e.id=?`,
    [req.params.id]
  );
  if (!rows[0]) throw new ApiError(404, 'Event not found');
  const [staff] = await pool.query(
    `SELECT sa.*, s.full_name, s.position FROM staff_assignments sa JOIN staff s ON s.id=sa.staff_id WHERE sa.event_id=?`,
    [req.params.id]
  );
  const [tasks] = await pool.query('SELECT * FROM event_tasks WHERE event_id=? ORDER BY id', [req.params.id]);
  const [reserves] = await pool.query(
    `SELECT er.*, i.name AS item_name FROM equipment_reservations er JOIN inventory_items i ON i.id=er.item_id WHERE er.event_id=?`,
    [req.params.id]
  );
  const [vehicles] = await pool.query('SELECT * FROM vehicle_assignments WHERE event_id=?', [req.params.id]);
  const [services] = await pool.query(
    `SELECT s.id, s.name FROM event_services es JOIN services s ON s.id=es.service_id WHERE es.event_id=?`,
    [req.params.id]
  );
  rows[0].staff = staff;
  rows[0].tasks = tasks;
  rows[0].reservations = reserves;
  rows[0].vehicles = vehicles;
  rows[0].services = services;
  ok(res, rows[0]);
});

const create = asyncHandler(async (req, res) => {
  const b = req.body;
  if (!b.event_name || !b.event_date || !b.customer_id) throw new ApiError(400, 'event_name, event_date and customer_id are required');
  const code = generateReference('EV');
  const [r] = await pool.query(
    `INSERT INTO events (event_code, booking_id, customer_id, event_name, event_type, event_date, start_time, end_time, venue, location, event_budget, status, internal_notes)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,'Planned')`,
    [code, b.booking_id || null, b.customer_id, b.event_name, b.event_type || null, b.event_date, b.start_time || null, b.end_time || null, b.venue || null, b.location || null, b.event_budget || 0, b.internal_notes || null]
  );
  if (Array.isArray(b.service_ids)) {
    for (const sid of b.service_ids) await pool.query('INSERT IGNORE INTO event_services (event_id, service_id) VALUES (?,?)', [r.insertId, sid]);
  }
  if (b.booking_id) await pool.query("UPDATE bookings SET status='Confirmed' WHERE id=?", [b.booking_id]);
  await logActivity(req.user.id, 'create', 'events', r.insertId, `Created event ${code}`);
  created(res, { id: r.insertId, event_code: code });
});

const update = asyncHandler(async (req, res) => {
  const b = req.body;
  const allowedStatuses = ['Planned', 'Confirmed', 'In Preparation', 'In Progress', 'Completed', 'Cancelled'];
  if (b.status && !allowedStatuses.includes(b.status)) throw new ApiError(400, 'Invalid event status');
  let status;
  let returned = 0;

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [locked] = await conn.query('SELECT * FROM events WHERE id=? FOR UPDATE', [req.params.id]);
    if (!locked[0]) throw new ApiError(404, 'Event not found');
    const current = locked[0];
    const prevStatus = current.status;
    status = b.status || prevStatus;
    if (['Completed', 'Cancelled'].includes(prevStatus) && status !== prevStatus) {
      throw new ApiError(409, 'Completed or cancelled events cannot be reopened');
    }

    if (['Completed', 'Cancelled'].includes(status) && status !== prevStatus) {
      returned = await returnMaterialsForEvent(req.params.id, req.user.id, conn);
    }

    // event_date may round-trip as an ISO timestamp from the client; keep YYYY-MM-DD for the DATE column
    const eventDate = b.event_date ? String(b.event_date).slice(0, 10) : current.event_date;
    await conn.query(
      `UPDATE events SET event_name=?, event_type=?, event_date=?, start_time=?, end_time=?, venue=?, location=?, event_budget=?, status=?, internal_notes=? WHERE id=?`,
      [b.event_name, b.event_type || null, eventDate, b.start_time || null, b.end_time || null, b.venue || null, b.location || null, b.event_budget || 0, status, b.internal_notes || null, req.params.id]
    );
    if (current.booking_id && ['In Progress', 'Completed', 'Cancelled'].includes(status)) {
      await conn.query('UPDATE bookings SET status=? WHERE id=?', [status, current.booking_id]);
    }
    await conn.commit();
  } catch (e) {
    try {
      await conn.rollback();
    } catch (rollbackError) {
      console.error(`Failed to roll back event ${req.params.id} update`, rollbackError);
    }
    throw e;
  } finally {
    conn.release();
  }
  try {
    await logActivity(req.user.id, 'update', 'events', req.params.id, 'Updated event');
  } catch (e) {
    console.error(`Event ${req.params.id} was updated, but its activity log failed`, e);
  }

  if (returned > 0) {
    const outcome = status === 'Cancelled' ? 'Event cancelled' : 'Event completed';
    try {
      await logActivity(req.user.id, 'return', 'events', req.params.id, `${outcome} — ${returned} BoM material(s) returned to available stock`);
    } catch (e) {
      console.error(`Materials for event ${req.params.id} were returned, but the activity log failed`, e);
    }
    return ok(res, { bom_returned_items: returned }, `Event updated — BoM materials returned to store`);
  }
  ok(res, null, 'Event updated');
});

const remove = asyncHandler(async (req, res) => {
  await pool.query('DELETE FROM events WHERE id=?', [req.params.id]);
  await logActivity(req.user.id, 'delete', 'events', req.params.id, 'Deleted event');
  ok(res, null, 'Event deleted');
});

// Convert a confirmed booking into an event
const convertFromBooking = asyncHandler(async (req, res) => {
  const bookingId = req.params.bookingId;
  const conn = await pool.getConnection();
  const code = generateReference('EV');
  let eventId;
  try {
    await conn.beginTransaction();
    const [b] = await conn.query('SELECT * FROM bookings WHERE id=? FOR UPDATE', [bookingId]);
    if (!b[0]) throw new ApiError(404, 'Booking not found');
    if (b[0].status !== 'Confirmed') throw new ApiError(400, 'Only confirmed bookings can be converted');
    if (!b[0].event_date) throw new ApiError(400, 'Add an event date to the booking before converting it');
    const [existing] = await conn.query('SELECT id FROM events WHERE booking_id=?', [bookingId]);
    if (existing[0]) throw new ApiError(409, 'An event already exists for this booking');
    const [r] = await conn.query(
      `INSERT INTO events (event_code, booking_id, customer_id, event_name, event_type, event_date, start_time, end_time, venue, location, status)
       VALUES (?,?,?,?,?,?,?,?,?,?, 'Planned')`,
      [code, bookingId, b[0].customer_id, `${b[0].event_type || 'Event'} - ${b[0].reference}`, b[0].event_type, b[0].event_date, b[0].event_start_time, b[0].event_end_time, b[0].event_venue, b[0].venue_address]
    );
    eventId = r.insertId;
    const [bookingServices] = await conn.query(
      'SELECT service_id FROM booking_services WHERE booking_id=?',
      [bookingId]
    );
    for (const service of bookingServices) {
      await conn.query(
        'INSERT IGNORE INTO event_services (event_id, service_id) VALUES (?,?)',
        [eventId, service.service_id]
      );
    }
    await conn.query("UPDATE bookings SET status='In Preparation' WHERE id=?", [bookingId]);
    await conn.commit();
  } catch (e) {
    try {
      await conn.rollback();
    } catch (rollbackError) {
      console.error(`Failed to roll back conversion for booking ${bookingId}`, rollbackError);
    }
    throw e;
  } finally {
    conn.release();
  }
  try {
    await logActivity(req.user.id, 'convert', 'events', eventId, `Converted booking ${bookingId} to event`);
  } catch (e) {
    console.error(`Booking ${bookingId} was converted, but its activity log failed`, e);
  }
  created(res, { id: eventId, event_code: code });
});

module.exports = { list, getOne, create, update, remove, convertFromBooking };