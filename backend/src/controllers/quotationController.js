const pool = require('../config/db');
const { ApiError } = require('../utils/ApiError');
const { asyncHandler, generateReference } = require('../utils/helpers');
const { ok, created } = require('../utils/respond');
const { logActivity } = require('../services/audit');

function nonNegativeAmount(value, field, fallback = 0) {
  const parsedAmount = value === undefined || value === null || value === '' ? Number(fallback) : Number(value);
  if (!Number.isFinite(parsedAmount) || parsedAmount < 0) throw new ApiError(400, `${field} must be a valid non-negative amount`);
  const amount = Number(parsedAmount.toFixed(2));
  return amount;
}

function normalizeItems(items) {
  if (!Array.isArray(items) || !items.length) throw new ApiError(400, 'Add at least one quotation item');
  return items.map((item, index) => {
    if (!item || typeof item !== 'object') throw new ApiError(400, `Invalid quotation item ${index + 1}`);
    const serviceName = String(item.service_name || '').trim();
    const enteredQuantity = Number(item.quantity);
    const enteredUnitPrice = Number(item.unit_price);
    if (!serviceName) throw new ApiError(400, `Service is required for item ${index + 1}`);
    if (!Number.isFinite(enteredQuantity) || enteredQuantity <= 0) throw new ApiError(400, `Quantity must be greater than zero for item ${index + 1}`);
    if (item.unit_price === undefined || item.unit_price === null ||
      (typeof item.unit_price === 'string' && !item.unit_price.trim()) ||
      !Number.isFinite(enteredUnitPrice) || enteredUnitPrice < 0) {
      throw new ApiError(400, `Unit price must be a valid non-negative amount for item ${index + 1}`);
    }
    const quantity = Number(enteredQuantity.toFixed(2));
    const unitPrice = Number(enteredUnitPrice.toFixed(2));
    if (quantity <= 0) throw new ApiError(400, `Quantity must be at least 0.01 for item ${index + 1}`);
    const lineTotal = Number((quantity * unitPrice).toFixed(2));
    if (!Number.isFinite(lineTotal)) throw new ApiError(400, `Item total is too large for item ${index + 1}`);
    return {
      service_name: serviceName,
      description: item.description ? String(item.description).trim() : null,
      quantity,
      unit_price: unitPrice,
      line_total: lineTotal,
    };
  });
}

function validateAmounts({ discount, additionalCosts, deposit }, subtotal) {
  const total = Number(Math.max(0, subtotal - discount + additionalCosts).toFixed(2));
  if (discount > subtotal) throw new ApiError(400, 'Discount cannot exceed the item subtotal');
  if (deposit > total) throw new ApiError(400, 'Deposit required cannot exceed the quotation total');
  return total;
}

async function recalc(quotationId, conn = pool) {
  const [items] = await conn.query('SELECT quantity, unit_price, (quantity*unit_price) AS lt FROM quotation_items WHERE quotation_id=?', [quotationId]);
  const subtotal = Number(items.reduce((s, i) => s + Number(i.lt), 0).toFixed(2));
  const [q] = await conn.query('SELECT discount, additional_costs FROM quotations WHERE id=?', [quotationId]);
  const discount = Number(q[0].discount) || 0;
  const additional = Number(q[0].additional_costs) || 0;
  const total = Number(Math.max(0, subtotal - discount + additional).toFixed(2));
  await conn.query('UPDATE quotations SET total_amount=? WHERE id=?', [total, quotationId]);
  return total;
}

const list = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT q.*, b.reference AS booking_reference, c.full_name AS customer_name
     FROM quotations q JOIN bookings b ON b.id=q.booking_id JOIN customers c ON c.id=b.customer_id
     ORDER BY q.id DESC`
  );
  ok(res, rows);
});

const getOne = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT q.*, b.reference AS booking_reference, b.event_type, b.event_date, b.event_venue, b.venue_address,
       c.full_name AS customer_name, c.phone AS customer_phone, c.email AS customer_email
     FROM quotations q JOIN bookings b ON b.id=q.booking_id JOIN customers c ON c.id=b.customer_id WHERE q.id=?`,
    [req.params.id]
  );
  if (!rows[0]) throw new ApiError(404, 'Quotation not found');
  const [items] = await pool.query('SELECT * FROM quotation_items WHERE quotation_id=?', [req.params.id]);
  rows[0].items = items;
  ok(res, rows[0]);
});

const create = asyncHandler(async (req, res) => {
  const b = req.body;
  if (!b.booking_id) throw new ApiError(400, 'booking_id is required');
  const items = normalizeItems(b.items);
  const subtotal = Number(items.reduce((sum, item) => sum + item.line_total, 0).toFixed(2));
  if (!Number.isFinite(subtotal)) throw new ApiError(400, 'Quotation item totals are too large');
  const discount = nonNegativeAmount(b.discount, 'Discount');
  const additionalCosts = nonNegativeAmount(b.additional_costs, 'Additional costs');
  const deposit = nonNegativeAmount(b.deposit_required, 'Deposit');
  const total = validateAmounts({ discount, additionalCosts, deposit }, subtotal);
  const conn = await pool.getConnection();
  let quotationId;
  let reference;
  try {
    await conn.beginTransaction();
    const [bookings] = await conn.query('SELECT id FROM bookings WHERE id=? FOR UPDATE', [b.booking_id]);
    if (!bookings[0]) throw new ApiError(404, 'Booking not found');
    reference = generateReference('QT');
    const [r] = await conn.query(
      `INSERT INTO quotations (booking_id, reference, discount, additional_costs, deposit_required, payment_terms, expiry_date, notes, status)
       VALUES (?,?,?,?,?,?,?,?,'Draft')`,
      [b.booking_id, reference, discount, additionalCosts, deposit, b.payment_terms || null, b.expiry_date || null, b.notes || null]
    );
    quotationId = r.insertId;
    for (const item of items) {
      await conn.query(
        'INSERT INTO quotation_items (quotation_id, service_name, description, quantity, unit_price, line_total) VALUES (?,?,?,?,?,?)',
        [quotationId, item.service_name, item.description, item.quantity, item.unit_price, item.line_total]
      );
    }
    await conn.query('UPDATE quotations SET total_amount=? WHERE id=?', [total, quotationId]);
    await conn.query("UPDATE bookings SET status='Quotation Sent' WHERE id=? AND status IN ('Pending','Under Review')", [b.booking_id]);
    await conn.commit();
  } catch (e) {
    try {
      await conn.rollback();
    } catch (rollbackError) {
      console.error('Failed to roll back quotation creation', rollbackError);
    }
    throw e;
  } finally {
    conn.release();
  }
  try {
    await logActivity(req.user.id, 'create', 'quotations', quotationId, `Created quotation ${reference}`);
  } catch (e) {
    console.error(`Quotation ${reference} was saved, but its activity log failed`, e);
  }
  created(res, { id: quotationId, reference, total_amount: total });
});

const update = asyncHandler(async (req, res) => {
  const b = req.body;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [quotations] = await conn.query('SELECT * FROM quotations WHERE id=? FOR UPDATE', [req.params.id]);
    const current = quotations[0];
    if (!current) throw new ApiError(404, 'Quotation not found');
    const [existingItems] = await conn.query('SELECT * FROM quotation_items WHERE quotation_id=? ORDER BY id', [req.params.id]);
    const items = Array.isArray(b.items) ? normalizeItems(b.items) : existingItems.map((item) => ({
      service_name: item.service_name,
      description: item.description,
      quantity: Number(item.quantity),
      unit_price: Number(item.unit_price),
      line_total: Number((Number(item.quantity) * Number(item.unit_price)).toFixed(2)),
    }));
    if (!items.length) throw new ApiError(400, 'Add at least one quotation item');
    if (b.items !== undefined && !Array.isArray(b.items)) throw new ApiError(400, 'Quotation items must be a list');
    const subtotal = Number(items.reduce((sum, item) => sum + item.line_total, 0).toFixed(2));
    if (!Number.isFinite(subtotal)) throw new ApiError(400, 'Quotation item totals are too large');
    const discount = nonNegativeAmount(b.discount, 'Discount', current.discount);
    const additionalCosts = nonNegativeAmount(b.additional_costs, 'Additional costs', current.additional_costs);
    const deposit = nonNegativeAmount(b.deposit_required, 'Deposit', current.deposit_required);
    validateAmounts({ discount, additionalCosts, deposit }, subtotal);
    await conn.query(
      `UPDATE quotations SET discount=?, additional_costs=?, deposit_required=?, payment_terms=?, expiry_date=?, notes=?, status=? WHERE id=?`,
      [discount, additionalCosts, deposit, b.payment_terms === undefined ? current.payment_terms : b.payment_terms || null,
        b.expiry_date === undefined ? current.expiry_date : b.expiry_date || null,
        b.notes === undefined ? current.notes : b.notes || null, b.status || current.status, req.params.id]
    );
    if (Array.isArray(b.items)) {
      await conn.query('DELETE FROM quotation_items WHERE quotation_id=?', [req.params.id]);
      for (const item of items) {
        await conn.query(
          'INSERT INTO quotation_items (quotation_id, service_name, description, quantity, unit_price, line_total) VALUES (?,?,?,?,?,?)',
          [req.params.id, item.service_name, item.description, item.quantity, item.unit_price, item.line_total]
        );
      }
    }
    const total = validateAmounts({ discount, additionalCosts, deposit }, subtotal);
    await conn.query('UPDATE quotations SET total_amount=? WHERE id=?', [total, req.params.id]);
    await conn.commit();
    ok(res, { total_amount: total }, 'Quotation updated');
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
});

const remove = asyncHandler(async (req, res) => {
  await pool.query('DELETE FROM quotations WHERE id=?', [req.params.id]);
  await logActivity(req.user.id, 'delete', 'quotations', req.params.id, 'Deleted quotation');
  ok(res, null, 'Quotation deleted');
});

module.exports = { list, getOne, create, update, remove, recalc };