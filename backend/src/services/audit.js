const pool = require('../config/db');

async function getUserPermissions(userId) {
  const [rows] = await pool.query(
    `SELECT DISTINCT p.name FROM permissions p
     JOIN role_permissions rp ON rp.permission_id = p.id
     JOIN users u ON u.role_id = rp.role_id
     WHERE u.id = ?`,
    [userId]
  );
  return rows.map((r) => r.name);
}

async function logActivity(userId, action, entity, entityId, description) {
  try {
    await pool.query(
      'INSERT INTO activity_logs (user_id, action, entity, entity_id, description) VALUES (?,?,?,?,?)',
      [userId || null, action, entity || null, entityId || null, description || null]
    );
  } catch (e) {
    // swallow logging errors
  }
}

async function createNotification({ userId, roleId, type, title, message, relatedEntity, relatedId }) {
  try {
    await pool.query(
      `INSERT INTO notifications (user_id, role_id, type, title, message, related_entity, related_id)
       VALUES (?,?,?,?,?,?,?)`,
      [userId || null, roleId || null, type || null, title || null, message || null, relatedEntity || null, relatedId || null]
    );
  } catch (e) {}
}

module.exports = { getUserPermissions, logActivity, createNotification };