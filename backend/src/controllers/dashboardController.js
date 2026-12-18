const pool = require('../config/db');
const { asyncHandler } = require('../utils/helpers');
const { ok } = require('../utils/respond');

const overview = asyncHandler(async (req, res) => {
  const [stats] = await pool.query(
    `SELECT
       (SELECT COUNT(*) FROM bookings) AS total_bookings,
       (SELECT COUNT(*) FROM bookings WHERE status='Pending') AS pending_bookings,
       (SELECT COUNT(*) FROM events WHERE status='Confirmed') AS confirmed_events,
       (SELECT COUNT(*) FROM events WHERE event_date >= CURDATE() AND status NOT IN ('Completed','Cancelled')) AS upcoming_events,
       (SELECT COUNT(*) FROM events WHERE status='In Progress') AS events_in_progress,
       (SELECT COUNT(*) FROM events WHERE status='Completed') AS completed_events,
       (SELECT COUNT(*) FROM customers) AS total_customers,
       (SELECT COUNT(*) FROM staff) AS total_staff,
       (SELECT COUNT(*) FROM inventory_items) AS inventory_items,
       (SELECT COALESCE(SUM(q.total_amount),0) - COALESCE((SELECT SUM(amount) FROM payments p JOIN quotations q2 ON q2.id=p.quotation_id),0) FROM quotations q) AS outstanding_payments`
  );

  const [upcoming] = await pool.query(
    `SELECT e.id, e.event_name, e.event_date, e.venue AS location, e.status AS booking_status,
       c.full_name AS customer,
       (SELECT GROUP_CONCAT(s.full_name SEPARATOR ', ') FROM staff_assignments sa JOIN staff s ON s.id=sa.staff_id WHERE sa.event_id=e.id) AS assigned_staff
     FROM events e JOIN customers c ON c.id=e.customer_id
     WHERE e.event_date >= CURDATE() AND e.status NOT IN ('Completed','Cancelled')
     ORDER BY e.event_date ASC LIMIT 10`
  );

  const [bookingsByMonth] = await pool.query(
    `SELECT DATE_FORMAT(created_at,'%Y-%m') AS month, COUNT(*) AS count FROM bookings GROUP BY month ORDER BY month DESC LIMIT 12`
  );
  const [bookingsByType] = await pool.query('SELECT event_type AS type, COUNT(*) AS count FROM bookings GROUP BY event_type');
  const [confirmedVsPending] = await pool.query(
    `SELECT SUM(status='Confirmed') AS confirmed, SUM(status='Pending') AS pending FROM bookings`
  );
  const [completedVsCancelled] = await pool.query(
    `SELECT
       (SELECT COUNT(*) FROM events WHERE status='Completed') AS completed,
       (SELECT COUNT(*) FROM events WHERE status='Cancelled') AS cancelled`
  );

  const [lowStock] = await pool.query(
    `SELECT id, name, available_quantity, minimum_stock_level FROM inventory_items WHERE available_quantity <= minimum_stock_level`
  );
  const [outOfStock] = await pool.query(`SELECT id, name FROM inventory_items WHERE available_quantity <= 0`);

  const [recentActivity] = await pool.query(
    `SELECT a.action, a.entity, a.description, a.created_at, u.full_name AS user_name
     FROM activity_logs a LEFT JOIN users u ON u.id=a.user_id ORDER BY a.id DESC LIMIT 15`
  );

  ok(res, {
    stats: stats[0],
    upcoming_events: upcoming,
    analytics: {
      bookings_by_month: bookingsByMonth,
      bookings_by_type: bookingsByType,
      confirmed_vs_pending: confirmedVsPending[0],
      completed_vs_cancelled: completedVsCancelled[0],
    },
    inventory_alerts: { low_stock: lowStock, out_of_stock: outOfStock },
    recent_activity: recentActivity,
  });
});

module.exports = { overview };