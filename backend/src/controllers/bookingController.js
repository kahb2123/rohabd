const pool = require('../config/db');
const path = require('path');
const fs = require('fs');
const { ApiError } = require('../utils/ApiError');
const { asyncHandler, parsePagination } = require('../utils/helpers');
const { ok, created } = require('../utils/respond');
const { logActivity, createNotification } = require('../services/audit');

// Resolve or create customer to avoid duplicates by phone
async function resolveCustomer(conn, { full_name, phone, email, address, additional_contact, preferred_contact_method }) {
  const [byPhone] = await conn.query('SELECT id FROM customers WHERE phone = ? ORDER BY id LIMIT 1', [phone]);
  if (byPhone[0]) {
    await conn.query(
      `UPDATE customers SET full_name=?, email=COALESCE(?, email), address=COALESCE(?, address),
       additional_contact=COALESCE(?, additional_contact), preferred_contact_method=COALESCE(?, preferred_contact_method)
       WHERE id=?`,
      [full_name, email || null, address || null, additional_contact || null, preferred_contact_method || null, byPhone[0].id]
    );
    return byPhone[0].id;
  }
  const [r] = await conn.query(
    'INSERT INTO customers (full_name, phone, email, address, additional_contact, preferred_contact_method) VALUES (?,?,?,?,?,?)',
    [full_name, phone, email || null, address || null, additional_contact || null, preferred_contact_method || 'phone']
  );
  return r.insertId;
}

const submitPublic = asyncHandler(async (req, res) => {
  const b = req.body;
  if (!b.full_name || !b.phone) throw new ApiError(400, 'Full name and phone are required');
  if (!b.event_type) throw new ApiError(400, 'Event type is required');
  if (!b.event_date) throw new ApiError(400, 'Event date is required');
  if (!b.event_venue && !b.venue_address) throw new ApiError(400, 'Event location is required');
  const conn = await pool.getConnection();
  let bookingId;
  let reference;
  try {
    await conn.beginTransaction();
    const customerId = await resolveCustomer(conn, b);
    const [ins] = await conn.query(
      `INSERT INTO bookings (reference, customer_id, event_type, event_date, event_start_time, event_end_time,
        event_venue, venue_address, expected_guests, event_description, special_requirements, decoration_style,
        estimated_budget, preferred_package_id, additional_notes, internal_notes, status)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'Pending')`,
      ['TEMP', customerId, b.event_type, b.event_date || null, b.event_start_time || null, b.event_end_time || null,
        b.event_venue || null, b.venue_address || null, b.expected_guests || null, b.event_description || null,
        b.special_requirements || null, b.decoration_style || null, b.estimated_budget || null,
        b.preferred_package_id || null, b.additional_notes || null, b.internal_notes || null]
    );
    bookingId = ins.insertId;
    // Generate simple sequential reference: BK-0001, BK-0002, etc.
    reference = `BK-${String(bookingId).padStart(4, '0')}`;
    await conn.query('UPDATE bookings SET reference=? WHERE id=?', [reference, bookingId]);
    let serviceIds = b.service_ids;
    if (typeof serviceIds === 'string') {
      try { serviceIds = JSON.parse(serviceIds); } catch { serviceIds = []; }
    }
    if (Array.isArray(serviceIds) && serviceIds.length) {
      for (const sid of serviceIds) {
        await conn.query('INSERT IGNORE INTO booking_services (booking_id, service_id) VALUES (?,?)', [bookingId, sid]);
      }
    }
    // Optional reference image
    if (req.file) {
      const rel = `/uploads/booking-ref/${req.file.filename}`;
      await conn.query('UPDATE bookings SET reference_image_path=? WHERE id=?', [rel, bookingId]);
    }
    await conn.commit();
  } catch (e) {
    try {
      await conn.rollback();
    } catch (rollbackError) {
      console.error('Failed to roll back public booking transaction', rollbackError);
    }
    throw e;
  } finally {
    conn.release();
  }

  try {
    const [admins] = await pool.query("SELECT u.id AS id FROM users u JOIN roles r ON r.id=u.role_id WHERE r.name IN ('Super Administrator','Administrator') AND u.is_active=1");
    for (const a of admins) {
      await createNotification({ userId: a.id, type: 'new_booking', title: 'New Booking', message: `New booking ${reference} submitted`, relatedEntity: 'booking', relatedId: bookingId });
    }
    await logActivity(null, 'create', 'bookings', bookingId, `Public booking ${reference} submitted`);
  } catch (e) {
    console.error(`Booking ${reference} was saved, but its notification or activity log failed`, e);
  }

  created(res, { reference, booking_id: bookingId }, 'Booking submitted successfully');
});

const submitStaff = asyncHandler(async (req, res) => {
  const b = req.body || {};
  const source = String(b.source || '');
  if (!b.full_name || !String(b.full_name).trim() || !b.phone || !String(b.phone).trim()) {
    throw new ApiError(400, 'Full name and phone are required');
  }
  if (!b.event_type || !String(b.event_type).trim()) throw new ApiError(400, 'Event type is required');
  if (!b.event_date) throw new ApiError(400, 'Event date is required');
  if (!b.event_venue && !b.venue_address) throw new ApiError(400, 'Event location is required');
  if (!['Walk-in', 'Phone'].includes(source)) throw new ApiError(400, 'Choose Walk-in or Phone as the booking source');

  let serviceIds = b.service_ids || [];
  if (typeof serviceIds === 'string') {
    try { serviceIds = JSON.parse(serviceIds); } catch { throw new ApiError(400, 'Service selection is invalid'); }
  }
  if (!Array.isArray(serviceIds) || serviceIds.some((id) => !Number.isInteger(Number(id)) || Number(id) < 1)) {
    throw new ApiError(400, 'Service selection is invalid');
  }

  const conn = await pool.getConnection();
  let bookingId;
  let reference;
  try {
    await conn.beginTransaction();
    const customerId = await resolveCustomer(conn, b);
    const internalNotes = [
      `Created by Sales / Contact Center via ${source}.`,
      String(b.internal_notes || '').trim(),
    ].filter(Boolean).join('\n');
    const [ins] = await conn.query(
      `INSERT INTO bookings (reference, customer_id, event_type, event_date, event_start_time, event_end_time,
        event_venue, venue_address, expected_guests, event_description, special_requirements, decoration_style,
        estimated_budget, preferred_package_id, additional_notes, internal_notes, status)
       VALUES ('TEMP',?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'Pending')`,
      [customerId, String(b.event_type).trim(), b.event_date, b.event_start_time || null, b.event_end_time || null,
        b.event_venue || null, b.venue_address || null, b.expected_guests || null, b.event_description || null,
        b.special_requirements || null, b.decoration_style || null, b.estimated_budget || null,
        b.preferred_package_id || null, b.additional_notes || null, internalNotes]
    );
    bookingId = ins.insertId;
    reference = `BK-${String(bookingId).padStart(4, '0')}`;
    await conn.query('UPDATE bookings SET reference=? WHERE id=?', [reference, bookingId]);
    for (const serviceId of serviceIds) {
      await conn.query('INSERT IGNORE INTO booking_services (booking_id, service_id) VALUES (?,?)', [bookingId, Number(serviceId)]);
    }
    await conn.commit();
  } catch (e) {
    try {
      await conn.rollback();
    } catch (rollbackError) {
      console.error('Failed to roll back staff booking transaction', rollbackError);
    }
    throw e;
  } finally {
    conn.release();
  }

  try {
    const [admins] = await pool.query("SELECT u.id AS id FROM users u JOIN roles r ON r.id=u.role_id WHERE r.name IN ('Super Administrator','Administrator') AND u.is_active=1");
    for (const admin of admins) {
      await createNotification({
        userId: admin.id, type: 'new_booking', title: 'New Staff Booking',
        message: `${reference} was recorded by Sales / Contact Center via ${source}`,
        relatedEntity: 'booking', relatedId: bookingId,
      });
    }
    await logActivity(req.user.id, 'create', 'bookings', bookingId, `Staff booking ${reference} recorded via ${source}`);
  } catch (e) {
    console.error(`Staff booking ${reference} was saved, but its notification or activity log failed`, e);
  }

  created(res, { reference, booking_id: bookingId, status: 'Pending' }, 'Booking recorded successfully');
});

const track = asyncHandler(async (req, res) => {
  const { reference, phone } = req.body;
  if (!reference || !phone) throw new ApiError(400, 'Booking reference and phone are required');
  const [rows] = await pool.query(
    `SELECT b.id, b.reference, b.event_type, b.event_date, b.event_start_time, b.event_end_time,
       b.event_venue, b.venue_address, b.expected_guests, b.event_description, b.special_requirements,
       b.decoration_style, b.estimated_budget, b.status, b.created_at,
       c.full_name, c.phone AS customer_phone FROM bookings b
     JOIN customers c ON c.id=b.customer_id WHERE b.reference=? AND c.phone=?`,
    [reference, phone]
  );
  if (!rows[0]) throw new ApiError(404, 'Booking not found or contact information does not match');
  const [services] = await pool.query(
    `SELECT s.name FROM booking_services bs JOIN services s ON s.id=bs.service_id WHERE bs.booking_id=?`,
    [rows[0].id]
  );
  rows[0].services = services.map((s) => s.name);
  ok(res, rows[0]);
});

const list = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const where = ['NOT EXISTS (SELECT 1 FROM events linked_event WHERE linked_event.booking_id=b.id)'];
  const params = [];
  if (req.query.status) { where.push('b.status = ?'); params.push(req.query.status); }
  if (req.query.search) {
    where.push('(b.reference LIKE ? OR c.full_name LIKE ? OR c.phone LIKE ?)');
    const s = `%${req.query.search}%`;
    params.push(s, s, s);
  }
  const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const [rows] = await pool.query(
    `SELECT b.*, c.full_name, c.phone AS customer_phone,
       (SELECT GROUP_CONCAT(s.name SEPARATOR ', ') FROM booking_services bs JOIN services s ON s.id=bs.service_id WHERE bs.booking_id=b.id) AS services,
       (SELECT COUNT(*) FROM quotations q WHERE q.booking_id=b.id) AS quotation_count,
       (SELECT id FROM quotations q WHERE q.booking_id=b.id ORDER BY id DESC LIMIT 1) AS latest_quotation_id,
       (SELECT COUNT(*) FROM events e WHERE e.booking_id=b.id) AS event_count
     FROM bookings b JOIN customers c ON c.id=b.customer_id
     ${whereSql} ORDER BY b.created_at DESC, b.id DESC LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );
  const [cnt] = await pool.query(`SELECT COUNT(*) AS total FROM bookings b JOIN customers c ON c.id=b.customer_id ${whereSql}`, params);
  ok(res, rows, 'OK', { total: cnt[0].total, page, limit });
});

const getOne = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT b.*, c.full_name, c.phone AS customer_phone, c.email AS customer_email
     FROM bookings b JOIN customers c ON c.id=b.customer_id WHERE b.id=?`,
    [req.params.id]
  );
  if (!rows[0]) throw new ApiError(404, 'Booking not found');
  const [services] = await pool.query(
    `SELECT s.id, s.name FROM booking_services bs JOIN services s ON s.id=bs.service_id WHERE bs.booking_id=?`,
    [req.params.id]
  );
  rows[0].services = services;
  const [quotes] = await pool.query('SELECT * FROM quotations WHERE booking_id=? ORDER BY id DESC', [req.params.id]);
  rows[0].quotations = quotes;
  const [events] = await pool.query('SELECT id, event_code, event_name, status FROM events WHERE booking_id=? ORDER BY id DESC', [req.params.id]);
  rows[0].events = events;
  ok(res, rows[0]);
});

const updateStatus = asyncHandler(async (req, res) => {
  const { status, internal_notes } = req.body;
  const allowed = ['Pending', 'Under Review', 'Quotation Sent', 'Awaiting Customer Confirmation', 'Confirmed', 'Cancelled', 'Rejected'];
  if (!status) throw new ApiError(400, 'Status is required');
  if (!allowed.includes(status)) throw new ApiError(400, 'Invalid status');
  const [linkedEvents] = await pool.query('SELECT id FROM events WHERE booking_id=? LIMIT 1', [req.params.id]);
  if (linkedEvents.length) throw new ApiError(409, 'Update this booking through its linked event');
  if (internal_notes !== undefined) {
    await pool.query('UPDATE bookings SET status=?, internal_notes=? WHERE id=?', [status, internal_notes, req.params.id]);
  } else {
    await pool.query('UPDATE bookings SET status=? WHERE id=?', [status, req.params.id]);
  }
  await logActivity(req.user.id, 'update', 'bookings', req.params.id, `Booking status set to ${status}`);
  ok(res, null, 'Booking updated');
});

const remove = asyncHandler(async (req, res) => {
  await pool.query('DELETE FROM bookings WHERE id=?', [req.params.id]);
  await logActivity(req.user.id, 'delete', 'bookings', req.params.id, 'Deleted booking');
  ok(res, null, 'Booking deleted');
});

module.exports = { submitPublic, submitStaff, track, list, getOne, updateStatus, remove };