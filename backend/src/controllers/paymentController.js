const pool = require('../config/db');
const { ApiError } = require('../utils/ApiError');
const { asyncHandler } = require('../utils/helpers');
const { ok, created } = require('../utils/respond');
const { logActivity, createNotification } = require('../services/audit');

// Payment summary for a customer/event/booking/quotation
async function computeBalance({ customer_id, event_id, booking_id, quotation_id }) {
  const conds = [];
  const params = [];
  if (customer_id) { conds.push('customer_id=?'); params.push(customer_id); }
  if (event_id) { conds.push('event_id=?'); params.push(event_id); }
  if (booking_id) { conds.push('booking_id=?'); params.push(booking_id); }
  if (quotation_id) { conds.push('quotation_id=?'); params.push(quotation_id); }
  const whereSql = conds.length ? 'WHERE ' + conds.join(' AND ') : 'WHERE 1=0';
  const [paid] = await pool.query(`SELECT COALESCE(SUM(amount),0) AS total_paid FROM payments ${whereSql}`, params);
  let totalAmount = 0;
  if (quotation_id) {
    const [q] = await pool.query('SELECT total_amount FROM quotations WHERE id=?', [quotation_id]);
    totalAmount = q[0] ? Number(q[0].total_amount) : 0;
  }
  const totalPaid = Number(paid[0].total_paid);
  const outstanding = Math.max(0, totalAmount - totalPaid);
  let status = 'Unpaid';
  if (totalPaid > 0 && totalPaid < totalAmount) status = 'Partially Paid';
  else if (totalPaid >= totalAmount && totalAmount > 0) status = 'Fully Paid';
  return { total_amount: totalAmount, total_paid: totalPaid, outstanding, status };
}

const list = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT p.*, c.full_name AS customer_name FROM payments p JOIN customers c ON c.id=p.customer_id ORDER BY p.id DESC`
  );
  ok(res, rows);
});

const create = asyncHandler(async (req, res) => {
  const b = req.body;
  if (!b.customer_id || !b.amount) throw new ApiError(400, 'customer_id and amount required');
  const [r] = await pool.query(
    `INSERT INTO payments (customer_id, event_id, booking_id, quotation_id, amount, payment_date, payment_method, transaction_reference, notes, recorded_by_user_id)
     VALUES (?,?,?,?,?,?,?,?,?,?)`,
    [b.customer_id, b.event_id || null, b.booking_id || null, b.quotation_id || null, b.amount, b.payment_date || new Date(), b.payment_method || 'Cash', b.transaction_reference || null, b.notes || null, req.user.id]
  );
  // Update invoice status if linked
  if (b.quotation_id) {
    const bal = await computeBalance({ quotation_id: b.quotation_id });
    await pool.query("UPDATE invoices SET status=?, amount=? WHERE quotation_id=?", [bal.status, bal.total_paid, b.quotation_id]);
  }
  await logActivity(req.user.id, 'create', 'payments', r.insertId, `Recorded payment of ${b.amount}`);
  const [admins] = await pool.query("SELECT u.id AS id FROM users u JOIN roles r ON r.id=u.role_id WHERE r.name IN ('Super Administrator','Administrator') AND u.is_active=1");
  for (const a of admins) await createNotification({ userId: a.id, type: 'payment', title: 'Payment Recorded', message: `Payment of ${b.amount} recorded`, relatedEntity: 'payment', relatedId: r.insertId });
  created(res, { id: r.insertId, balance: await computeBalance({ customer_id: b.customer_id, event_id: b.event_id, booking_id: b.booking_id, quotation_id: b.quotation_id }) });
});

const summary = asyncHandler(async (req, res) => {
  const q = req.query;
  const bal = await computeBalance({ customer_id: q.customer_id, event_id: q.event_id, booking_id: q.booking_id, quotation_id: q.quotation_id });
  ok(res, bal);
});

const remove = asyncHandler(async (req, res) => {
  await pool.query('DELETE FROM payments WHERE id=?', [req.params.id]);
  ok(res, null, 'Payment deleted');
});

// Invoices
const listInvoices = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT i.*, c.full_name AS customer_name FROM invoices i JOIN customers c ON c.id=i.customer_id ORDER BY i.id DESC`
  );
  ok(res, rows);
});
const createInvoice = asyncHandler(async (req, res) => {
  const b = req.body;
  const num = `INV-${Date.now()}`;
  const [r] = await pool.query(
    `INSERT INTO invoices (invoice_number, booking_id, event_id, customer_id, quotation_id, amount, status, issue_date, due_date, notes)
     VALUES (?,?,?,?,?,?,?,?,?,?)`,
    [num, b.booking_id || null, b.event_id || null, b.customer_id, b.quotation_id || null, b.amount || 0, b.status || 'Unpaid', b.issue_date || new Date(), b.due_date || null, b.notes || null]
  );
  created(res, { id: r.insertId, invoice_number: num });
});

module.exports = { list, create, summary, remove, listInvoices, createInvoice, computeBalance };
