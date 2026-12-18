const pool = require('../config/db');
const { ApiError } = require('../utils/ApiError');
const { asyncHandler, parsePagination } = require('../utils/helpers');
const { ok, created } = require('../utils/respond');
const { logActivity } = require('../services/audit');

// ---- Categories ----
const listCategories = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM inventory_categories ORDER BY name');
  ok(res, rows);
});
const createCategory = asyncHandler(async (req, res) => {
  const { name, description } = req.body;
  if (!name) throw new ApiError(400, 'Name required');
  const [r] = await pool.query('INSERT INTO inventory_categories (name, description) VALUES (?,?)', [name, description || null]);
  created(res, { id: r.insertId });
});

// ---- Items ----
const listItems = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const where = [];
  const params = [];
  if (req.query.category_id) { where.push('i.category_id=?'); params.push(req.query.category_id); }
  if (req.query.search) {
    where.push('(i.name LIKE ? OR i.item_code LIKE ?)');
    const s = `%${req.query.search}%`;
    params.push(s, s);
  }
  if (req.query.low_stock === 'true') where.push('i.available_quantity <= i.minimum_stock_level');
  const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const [rows] = await pool.query(
    `SELECT i.*, c.name AS category_name FROM inventory_items i
     LEFT JOIN inventory_categories c ON c.id=i.category_id
     ${whereSql} ORDER BY i.id DESC LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );
  const [cnt] = await pool.query(`SELECT COUNT(*) AS total FROM inventory_items i ${whereSql}`, params);
  ok(res, rows, 'OK', { total: cnt[0].total, page, limit });
});

const getItem = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM inventory_items WHERE id=?', [req.params.id]);
  if (!rows[0]) throw new ApiError(404, 'Item not found');
  const [trans] = await pool.query('SELECT * FROM inventory_transactions WHERE item_id=? ORDER BY id DESC LIMIT 50', [req.params.id]);
  rows[0].transactions = trans;
  ok(res, rows[0]);
});

const createItem = asyncHandler(async (req, res) => {
  const b = req.body;
  if (!b.name) throw new ApiError(400, 'Name required');
  const total = Number(b.total_quantity) || 0;
  const reserved = Number(b.reserved_quantity) || 0;
  const damaged = Number(b.damaged_quantity) || 0;
  const maintenance = Number(b.maintenance_quantity) || 0;
  const available = Math.max(0, total - reserved - damaged - maintenance);
  const [r] = await pool.query(
    `INSERT INTO inventory_items (item_code, name, category_id, description, image_path, total_quantity, available_quantity,
       reserved_quantity, damaged_quantity, maintenance_quantity, unit, purchase_cost, supplier, purchase_date,
       minimum_stock_level, storage_location, item_condition, is_consumable, notes)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [b.item_code || `TEMP-${Date.now()}-${Math.floor(Math.random() * 1e6)}`, b.name, b.category_id || null, b.description || null, b.image_path || null, total, available, reserved, damaged, maintenance,
      b.unit || 'pcs', b.purchase_cost || 0, b.supplier || null, b.purchase_date || null, b.minimum_stock_level || 0,
      b.storage_location || null, b.item_condition || 'Good', b.is_consumable ? 1 : 0, b.notes || null]
  );
  // Generate simple sequential code when none provided: ITM-0001, ITM-0002, etc.
  if (!b.item_code) {
    const code = `ITM-${String(r.insertId).padStart(4, '0')}`;
    await pool.query('UPDATE inventory_items SET item_code=? WHERE id=?', [code, r.insertId]);
  }
  if (total > 0) {
    await pool.query(
      'INSERT INTO inventory_transactions (item_id, quantity, movement_type, notes, recorded_by_user_id) VALUES (?,?,?,?,?)',
      [r.insertId, total, 'Stock In', 'Initial stock', req.user.id]
    );
  }
  await logActivity(req.user.id, 'create', 'inventory_items', r.insertId, `Created item ${b.name}`);
  created(res, { id: r.insertId });
});

const updateItem = asyncHandler(async (req, res) => {
  const b = req.body;
  const [cur] = await pool.query('SELECT * FROM inventory_items WHERE id=?', [req.params.id]);
  if (!cur[0]) throw new ApiError(404, 'Item not found');
  const total = b.total_quantity !== undefined ? Number(b.total_quantity) : cur[0].total_quantity;
  const reserved = b.reserved_quantity !== undefined ? Number(b.reserved_quantity) : cur[0].reserved_quantity;
  const damaged = b.damaged_quantity !== undefined ? Number(b.damaged_quantity) : cur[0].damaged_quantity;
  const maintenance = b.maintenance_quantity !== undefined ? Number(b.maintenance_quantity) : cur[0].maintenance_quantity;
  const available = Math.max(0, total - reserved - damaged - maintenance);
  await pool.query(
    `UPDATE inventory_items SET name=?, category_id=?, description=?, image_path=?, total_quantity=?, available_quantity=?,
       reserved_quantity=?, damaged_quantity=?, maintenance_quantity=?, unit=?, purchase_cost=?, supplier=?, purchase_date=?,
       minimum_stock_level=?, storage_location=?, item_condition=?, is_consumable=?, notes=? WHERE id=?`,
    [b.name || cur[0].name, b.category_id !== undefined ? b.category_id : cur[0].category_id, b.description !== undefined ? b.description : cur[0].description,
      b.image_path !== undefined ? b.image_path : cur[0].image_path, total, available, reserved, damaged, maintenance,
      b.unit || cur[0].unit, b.purchase_cost !== undefined ? b.purchase_cost : cur[0].purchase_cost, b.supplier !== undefined ? b.supplier : cur[0].supplier,
      b.purchase_date !== undefined ? b.purchase_date : cur[0].purchase_date, b.minimum_stock_level !== undefined ? b.minimum_stock_level : cur[0].minimum_stock_level,
      b.storage_location !== undefined ? b.storage_location : cur[0].storage_location, b.item_condition || cur[0].item_condition,
      b.is_consumable !== undefined ? (b.is_consumable ? 1 : 0) : cur[0].is_consumable, b.notes !== undefined ? b.notes : cur[0].notes, req.params.id]
  );
  ok(res, null, 'Item updated');
});

const removeItem = asyncHandler(async (req, res) => {
  await pool.query('DELETE FROM inventory_items WHERE id=?', [req.params.id]);
  ok(res, null, 'Item deleted');
});

// ---- Stock movements ----
const recordMovement = asyncHandler(async (req, res) => {
  const b = req.body;
  const itemId = b.item_id;
  const qty = Number(b.quantity);
  if (!itemId || !qty) throw new ApiError(400, 'item_id and quantity required');
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [item] = await conn.query('SELECT * FROM inventory_items WHERE id=? FOR UPDATE', [itemId]);
    if (!item[0]) throw new ApiError(404, 'Item not found');
    const it = item[0];
    let total = it.total_quantity, available = it.available_quantity, reserved = it.reserved_quantity, damaged = it.damaged_quantity, maintenance = it.maintenance_quantity;
    const type = b.movement_type;
    switch (type) {
      case 'Stock In':
        total += qty; available += qty; break;
      case 'Stock Out':
        if (available < qty) throw new ApiError(400, 'Not enough available stock');
        total -= qty; available -= qty; break;
      case 'Damaged':
        if (available < qty) throw new ApiError(400, 'Not enough available stock');
        available -= qty; damaged += qty; break;
      case 'Lost':
        if (available < qty) throw new ApiError(400, 'Not enough available stock');
        available -= qty; total -= qty; break;
      case 'Maintenance Transfer':
        if (available < qty) throw new ApiError(400, 'Not enough available stock');
        available -= qty; maintenance += qty; break;
      case 'Maintenance Return':
        if (maintenance < qty) throw new ApiError(400, 'Not enough in maintenance');
        maintenance -= qty; available += qty; break;
      case 'Inventory Correction':
        // set absolute values provided
        total = b.total_quantity !== undefined ? Number(b.total_quantity) : total;
        reserved = b.reserved_quantity !== undefined ? Number(b.reserved_quantity) : reserved;
        damaged = b.damaged_quantity !== undefined ? Number(b.damaged_quantity) : damaged;
        maintenance = b.maintenance_quantity !== undefined ? Number(b.maintenance_quantity) : maintenance;
        available = Math.max(0, total - reserved - damaged - maintenance);
        break;
      default:
        throw new ApiError(400, 'Invalid movement type');
    }
    await conn.query(
      'UPDATE inventory_items SET total_quantity=?, available_quantity=?, reserved_quantity=?, damaged_quantity=?, maintenance_quantity=? WHERE id=?',
      [total, available, reserved, damaged, maintenance, itemId]
    );
    await conn.query(
      `INSERT INTO inventory_transactions (item_id, quantity, movement_type, related_event_id, responsible_staff_id, recorded_by_user_id, notes)
       VALUES (?,?,?,?,?,?,?)`,
      [itemId, qty, type, b.related_event_id || null, b.responsible_staff_id || null, req.user.id, b.notes || null]
    );
    await conn.commit();
    await logActivity(req.user.id, 'movement', 'inventory_items', itemId, `${type} ${qty} of item ${itemId}`);
    ok(res, { total, available, reserved, damaged, maintenance }, 'Movement recorded');
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
});

const listTransactions = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query);
  const where = [];
  const params = [];
  if (req.query.item_id) { where.push('t.item_id=?'); params.push(req.query.item_id); }
  if (req.query.movement_type) { where.push('t.movement_type=?'); params.push(req.query.movement_type); }
  const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const [rows] = await pool.query(
    `SELECT t.*, i.name AS item_name FROM inventory_transactions t JOIN inventory_items i ON i.id=t.item_id
     ${whereSql} ORDER BY t.id DESC LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );
  ok(res, rows);
});

// ---- Equipment reservations (overlap prevention) ----
const reserveEquipment = asyncHandler(async (req, res) => {
  const b = req.body;
  if (!b.event_id || !b.item_id || !b.quantity) throw new ApiError(400, 'event_id, item_id and quantity required');
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const start = b.start_datetime || null;
    const end = b.end_datetime || null;
    // Check overlap for non-consumable items
    const [item] = await conn.query('SELECT * FROM inventory_items WHERE id=? FOR UPDATE', [b.item_id]);
    if (!item[0]) throw new ApiError(404, 'Item not found');
    if (!item[0].is_consumable) {
      if (start && end) {
        const [overlaps] = await conn.query(
          `SELECT COALESCE(SUM(er.quantity),0) AS used FROM equipment_reservations er
           WHERE er.item_id=? AND er.status IN ('Reserved','In Use')
           AND NOT (er.end_datetime <= ? OR er.start_datetime >= ?)`,
          [b.item_id, start, end]
        );
        const alreadyReserved = Number(overlaps[0].used);
        if (alreadyReserved + Number(b.quantity) > item[0].available_quantity + alreadyReserved) {
          // available already accounts for reserved globally; check availability
        }
        if (Number(b.quantity) > item[0].available_quantity) {
          throw new ApiError(409, 'Not enough available equipment for this period');
        }
      } else {
        if (Number(b.quantity) > item[0].available_quantity) {
          throw new ApiError(409, 'Not enough available equipment');
        }
      }
    }
    const [r] = await conn.query(
      `INSERT INTO equipment_reservations (event_id, item_id, quantity, start_datetime, end_datetime, status, notes)
       VALUES (?,?,?,?,?, 'Reserved', ?)`,
      [b.event_id, b.item_id, b.quantity, start, end, b.notes || null]
    );
    await conn.query(
      'UPDATE inventory_items SET reserved_quantity = reserved_quantity + ?, available_quantity = available_quantity - ? WHERE id=?',
      [b.quantity, b.quantity, b.item_id]
    );
    await conn.query(
      `INSERT INTO inventory_transactions (item_id, quantity, movement_type, related_event_id, recorded_by_user_id, notes)
       VALUES (?,?, 'Equipment Assigned to Event', ?, ?, ?)`,
      [b.item_id, b.quantity, b.event_id, req.user.id, `Reservation #${r.insertId}`]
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

const returnEquipment = asyncHandler(async (req, res) => {
  const b = req.body;
  const reservationId = req.params.reservationId;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [resRows] = await conn.query('SELECT * FROM equipment_reservations WHERE id=? FOR UPDATE', [reservationId]);
    if (!resRows[0]) throw new ApiError(404, 'Reservation not found');
    const reservation = resRows[0];
    const qtyReturned = Number(b.quantity_returned);
    const damaged = Number(b.damaged_quantity) || 0;
    const lost = Number(b.lost_quantity) || 0;
    if (qtyReturned + damaged + lost > reservation.quantity) {
      throw new ApiError(400, 'Returned + damaged + lost exceeds reserved quantity');
    }
    const goodBack = qtyReturned;
    await conn.query(
      `INSERT INTO equipment_returns (reservation_id, item_id, quantity_returned, damaged_quantity, lost_quantity, \`condition\`, inspected_by_user_id, notes)
       VALUES (?,?,?,?,?,?,?,?)`,
      [reservationId, reservation.item_id, goodBack, damaged, lost, b.condition || 'Good', req.user.id, b.notes || null]
    );
    // Update item: reduce reserved by full reservation qty; good goes back to available; damaged to damaged; lost removed from total
    await conn.query(
      `UPDATE inventory_items SET
         reserved_quantity = GREATEST(0, reserved_quantity - ?),
         available_quantity = available_quantity + ?,
         damaged_quantity = damaged_quantity + ?,
         total_quantity = GREATEST(0, total_quantity - ?)
       WHERE id=?`,
      [reservation.quantity, goodBack, damaged, lost, reservation.item_id]
    );
    await conn.query("UPDATE equipment_reservations SET status='Returned' WHERE id=?", [reservationId]);
    await conn.query(
      `INSERT INTO inventory_transactions (item_id, quantity, movement_type, related_event_id, recorded_by_user_id, notes)
       VALUES (?,?, 'Equipment Returned from Event', ?, ?, ?)`,
      [reservation.item_id, goodBack, reservation.event_id, req.user.id, `Return for reservation #${reservationId}; damaged=${damaged}; lost=${lost}`]
    );
    await conn.commit();
    ok(res, null, 'Equipment returned');
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
});

const listReservations = asyncHandler(async (req, res) => {
  const where = [];
  const params = [];
  if (req.query.event_id) { where.push('er.event_id=?'); params.push(req.query.event_id); }
  const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const [rows] = await pool.query(
    `SELECT er.*, i.name AS item_name, e.event_name FROM equipment_reservations er
     JOIN inventory_items i ON i.id=er.item_id JOIN events e ON e.id=er.event_id
     ${whereSql} ORDER BY er.id DESC`,
    params
  );
  ok(res, rows);
});

const summary = asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT
       (SELECT COUNT(*) FROM inventory_items) AS total_items,
       (SELECT COALESCE(SUM(total_quantity),0) FROM inventory_items) AS total_qty,
       (SELECT COALESCE(SUM(available_quantity),0) FROM inventory_items) AS available_qty,
       (SELECT COALESCE(SUM(reserved_quantity),0) FROM inventory_items) AS reserved_qty,
       (SELECT COALESCE(SUM(damaged_quantity),0) FROM inventory_items) AS damaged_qty,
       (SELECT COALESCE(SUM(maintenance_quantity),0) FROM inventory_items) AS maintenance_qty,
       (SELECT COUNT(*) FROM inventory_items WHERE available_quantity <= minimum_stock_level) AS low_stock`
  );
  ok(res, rows[0]);
});

module.exports = {
  listCategories, createCategory, listItems, getItem, createItem, updateItem, removeItem,
  recordMovement, listTransactions, reserveEquipment, returnEquipment, listReservations, summary,
};