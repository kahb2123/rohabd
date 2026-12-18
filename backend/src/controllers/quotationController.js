const pool = require('../config/db');
const { ApiError } = require('../utils/ApiError');
const { asyncHandler, generateReference } = require('../utils/helpers');
const { ok, created } = require('../utils/respond');
const { logActivity } = require('../services/audit');

async function recalc(quotationId, conn = pool) {
  const [items] = await conn.query('SELECT quantity, unit_price, (quantity*unit_price) AS lt FROM quotation_items WHERE quotation_id=?', [quotationId]);
  const subtotal = items.reduce((s, i) => s + Number(i.lt), 0);
  const [q] = await conn.query('SELECT discount, additional_costs FROM quotations WHERE id=?', [quotationId]);
  const discount = Number(q[0].discount) || 0;
  const additional = Number(q[0].additional_costs) || 0;
  const total = Math.max(0, subtotal - discount + additional);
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
    `SELECT q.*, b.reference AS booking_reference, c.full_name AS customer_name, c.phone AS customer_phone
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
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const reference = generateReference('QT');
    const [r] = await conn.query(
      `INSERT INTO quotations (booking_id, reference, discount, additional_costs, deposit_required, payment_terms, expiry_date, notes, status)
       VALUES (?,?,?,?,?,?,?,?,'Draft')`,
      [b.booking_id, reference, b.discount || 0, b.additional_costs || 0, b.deposit_required || 0, b.payment_terms || null, b.expiry_date || null, b.notes || null]
    );
    const qid = r.insertId;
    if (Array.isArray(b.items)) {
      for (const it of b.items) {
        const lt = (Number(it.quantity) || 0) * (Number(it.unit_price) || 0);
        await conn.query(
          'INSERT INTO quotation_items (quotation_id, service_name, description, quantity, unit_price, line_total) VALUES (?,?,?,?,?,?)',
          [qid, it.service_name || null, it.description || null, it.quantity || 1, it.unit_price || 0, lt]
        );
      }
    }
    const total = await recalc(qid, conn);
    await conn.query("UPDATE bookings SET status='Quotation Sent' WHERE id=? AND status IN ('Pending','Under Review')", [b.booking_id]);
    await conn.commit();
    await logActivity(req.user.id, 'create', 'quotations', qid, `Created quotation ${reference}`);
    created(res, { id: qid, reference, total_amount: total });
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
});

const update = asyncHandler(async (req, res) => {
  const b = req.body;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query(
      `UPDATE quotations SET discount=?, additional_costs=?, deposit_required=?, payment_terms=?, expiry_date=?, notes=?, status=? WHERE id=?`,
      [b.discount || 0, b.additional_costs || 0, b.deposit_required || 0, b.payment_terms || null, b.expiry_date || null, b.notes || null, b.status || 'Draft', req.params.id]
    );
    if (Array.isArray(b.items)) {
      await conn.query('DELETE FROM quotation_items WHERE quotation_id=?', [req.params.id]);
      for (const it of b.items) {
        const lt = (Number(it.quantity) || 0) * (Number(it.unit_price) || 0);
        await conn.query(
          'INSERT INTO quotation_items (quotation_id, service_name, description, quantity, unit_price, line_total) VALUES (?,?,?,?,?,?)',
          [req.params.id, it.service_name || null, it.description || null, it.quantity || 1, it.unit_price || 0, lt]
        );
      }
    }
    const total = await recalc(req.params.id, conn);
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