const pool = require('../config/db');
const { asyncHandler } = require('../utils/helpers');
const { ok, created } = require('../utils/respond');
const { createNotification } = require('../services/audit');

const submit = asyncHandler(async (req, res) => {
  const { name, phone, email, subject, message, event_type, event_date } = req.body;
  if (!name || !phone || !subject || !message) throw new ApiError(400, 'Name, phone, subject and message are required');
  await pool.query(
    'INSERT INTO contact_messages (name, phone, email, subject, message, event_type, event_date) VALUES (?,?,?,?,?,?,?)',
    [name || null, phone || null, email || null, subject || null, message || null, event_type || null, event_date || null]
  );
  const [admins] = await pool.query("SELECT u.id AS id FROM users u JOIN roles r ON r.id=u.role_id WHERE r.name IN ('Super Administrator','Administrator') AND u.is_active=1");
  for (const a of admins) await createNotification({ userId: a.id, type: 'contact', title: 'Contact Message', message: `New message from ${name || 'visitor'}`, relatedEntity: 'contact', relatedId: null });
  created(res, null, 'Message sent');
});

const list = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM contact_messages ORDER BY id DESC');
  ok(res, rows);
});

module.exports = { submit, list };
