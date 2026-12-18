const pool = require('../config/db');
const { asyncHandler } = require('../utils/helpers');
const { ok } = require('../utils/respond');

const bookings = asyncHandler(async (req, res) => {
  const [byType] = await pool.query('SELECT event_type, COUNT(*) AS count FROM bookings GROUP BY event_type');
  const [byStatus] = await pool.query('SELECT status, COUNT(*) AS count FROM bookings GROUP BY status');
  const [byMonth] = await pool.query(
    `SELECT DATE_FORMAT(created_at,'%Y-%m') AS month, COUNT(*) AS count FROM bookings GROUP BY month ORDER BY month DESC`
  );
  const [total] = await pool.query('SELECT COUNT(*) AS total FROM bookings');
  ok(res, { total: total[0].total, by_type: byType, by_status: byStatus, by_month: byMonth });
});

const events = asyncHandler(async (req, res) => {
  const [byStatus] = await pool.query('SELECT status, COUNT(*) AS count FROM events GROUP BY status');
  const [upcoming] = await pool.query("SELECT COUNT(*) AS count FROM events WHERE event_date >= CURDATE() AND status NOT IN ('Completed','Cancelled')");
  const [completed] = await pool.query("SELECT COUNT(*) AS count FROM events WHERE status='Completed'");
  ok(res, { by_status: byStatus, upcoming: upcoming[0].count, completed: completed[0].count });
});

const inventory = asyncHandler(async (req, res) => {
  const [current] = await pool.query(
    `SELECT i.name, i.total_quantity, i.available_quantity, i.reserved_quantity, i.damaged_quantity, i.maintenance_quantity
     FROM inventory_items i ORDER BY i.name`
  );
  const [movements] = await pool.query(
    `SELECT movement_type, COUNT(*) AS count, COALESCE(SUM(quantity),0) AS qty FROM inventory_transactions GROUP BY movement_type`
  );
  const [lowStock] = await pool.query(
    `SELECT name, available_quantity, minimum_stock_level FROM inventory_items WHERE available_quantity <= minimum_stock_level`
  );
  ok(res, { current, movements, low_stock: lowStock });
});

const staff = asyncHandler(async (req, res) => {
  const [assignments] = await pool.query(
    `SELECT s.full_name, COUNT(sa.id) AS assignment_count FROM staff s LEFT JOIN staff_assignments sa ON sa.staff_id=s.id GROUP BY s.id`
  );
  const [tasks] = await pool.query(
    `SELECT status, COUNT(*) AS count FROM event_tasks GROUP BY status`
  );
  ok(res, { assignments, tasks });
});

const workProgress = asyncHandler(async (req, res) => {
  // Exclude expired media from reports
  const [byEvent] = await pool.query(
    `SELECT e.event_name, COUNT(u.id) AS update_count
     FROM event_progress_updates u JOIN events e ON e.id=u.event_id GROUP BY e.id`
  );
  const [activeMedia] = await pool.query(
    `SELECT COUNT(*) AS count FROM event_progress_media WHERE deletion_status='active' AND expires_at > NOW()`
  );
  ok(res, { by_event: byEvent, active_media: activeMedia[0].count });
});

const financial = asyncHandler(async (req, res) => {
  const [payments] = await pool.query('SELECT COALESCE(SUM(amount),0) AS total FROM payments');
  const [expenses] = await pool.query('SELECT COALESCE(SUM(amount),0) AS total FROM expenses');
  const [quoted] = await pool.query('SELECT COALESCE(SUM(total_amount),0) AS total FROM quotations');
  const [outstanding] = await pool.query(
    `SELECT COALESCE(SUM(q.total_amount),0) - COALESCE((SELECT SUM(amount) FROM payments p JOIN quotations q2 ON q2.id=p.quotation_id),0) AS outstanding
     FROM quotations q`
  );
  // Event profitability
  const [profitability] = await pool.query(
    `SELECT ev.id, ev.event_name,
       COALESCE((SELECT SUM(p.amount) FROM payments p WHERE p.event_id=ev.id),0) AS revenue,
       COALESCE((SELECT SUM(e.amount) FROM expenses e WHERE e.event_id=ev.id),0) AS cost
     FROM events ev`
  );
  profitability.forEach((p) => { p.profit = Number(p.revenue) - Number(p.cost); });
  ok(res, {
    total_payments: payments[0].total,
    total_expenses: expenses[0].total,
    total_quoted: quoted[0].total,
    outstanding: outstanding[0].outstanding,
    profitability,
  });
});

module.exports = { bookings, events, inventory, staff, workProgress, financial };