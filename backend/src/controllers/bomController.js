const pool = require('../config/db');
const { ApiError } = require('../utils/ApiError');
const { asyncHandler } = require('../utils/helpers');
const { ok, created } = require('../utils/respond');
const { logActivity, createNotification } = require('../services/audit');
const { canAccessEvent } = require('./progressController');

const STATUSES = ['Pending', 'Preparing', 'Prepared', 'Ready'];

const MANAGER_ROLES = ['Super Administrator', 'Administrator', 'Event Manager'];
// Material controller (Storekeeper) + managers/admins review submitted BoMs
const REVIEWER_ROLES = ['Super Administrator', 'Administrator', 'Event Manager', 'Storekeeper'];

function isReviewer(req) {
  return REVIEWER_ROLES.includes(req.user.role_name) || (req.user.permissions || []).includes('bom.manage');
}

// Access: managers/reviewers always; staff only for events they are assigned to
async function ensureAccess(req, eventId) {
  const [ev] = await pool.query(
    'SELECT id, event_name, status AS event_status, bom_status, bom_submitted_by, bom_submitted_at, bom_reviewed_by, bom_reviewed_at, bom_review_notes, bom_returned_at FROM events WHERE id=?',
    [eventId]
  );
  if (!ev[0]) throw new ApiError(404, 'Event not found');
  const allowed =
    REVIEWER_ROLES.includes(req.user.role_name) ||
    (await canAccessEvent(req.user.id, req.user.role_name, req.user.staff_id, eventId));
  if (!allowed) throw new ApiError(403, 'Not authorized for this event');
  return ev[0];
}

// BoM is locked while awaiting review or after approval
function ensureEditable(ev) {
  if (['Completed', 'Cancelled'].includes(ev.event_status)) throw new ApiError(409, 'Materials cannot be changed for a completed or cancelled event');
  if (ev.bom_status === 'Submitted') throw new ApiError(403, 'BoM is submitted and waiting for review — editing is locked');
  if (ev.bom_status === 'Approved') throw new ApiError(403, 'BoM already approved — editing is locked');
}

function reservationQuantity(value) {
  return Math.max(1, Math.round(Number(value) || 0));
}

function ensureStockAvailable(item, quantity) {
  const required = reservationQuantity(quantity);
  const available = Number(item.available_quantity || 0);
  if (available < required) {
    throw new ApiError(
      400,
      `Insufficient stock for "${item.name || item.material_name}": need ${required}, available ${available}. Reduce the quantity before adding or submitting this BoM.`
    );
  }
}

// Staff must accept their assignment before preparing BoM materials
async function ensureAccepted(req, eventId) {
  if (REVIEWER_ROLES.includes(req.user.role_name)) return;
  const staffId = req.user.staff_id;
  if (!staffId) throw new ApiError(403, 'No staff profile');
  const [rows] = await pool.query(
    'SELECT response_status FROM staff_assignments WHERE event_id=? AND staff_id=? ORDER BY id DESC',
    [eventId, staffId]
  );
  if (!rows[0]) throw new ApiError(403, 'Not assigned to this event');
  if (rows.some((assignment) => assignment.response_status === 'Accepted')) return;
  if (rows[0].response_status === 'Rejected') throw new ApiError(403, 'This assignment was rejected');
  throw new ApiError(403, 'Please accept this assignment before preparing materials');
}

// GET /bom/inventory — inventory list staff can pick materials from
const inventoryList = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT id, item_code, name, unit, available_quantity, total_quantity FROM inventory_items ORDER BY name');
  ok(res, rows);
});

async function notifyManagers(req, eventId, title, message) {
  const [admins] = await pool.query("SELECT u.id AS id FROM users u JOIN roles r ON r.id=u.role_id WHERE r.name IN ('Super Administrator','Administrator','Event Manager') AND u.is_active=1");
  for (const a of admins) {
    if (a.id !== req.user.id) {
      await createNotification({ userId: a.id, type: 'bom_update', title, message, relatedEntity: 'event', relatedId: eventId });
    }
  }
}

// GET /bom/my-events — staff: my assigned events with BoM progress counts
const myEvents = asyncHandler(async (req, res) => {
  const staffId = req.user.staff_id;
  if (!staffId) return ok(res, []);
  const [rows] = await pool.query(
    `SELECT e.id AS event_id, e.event_name, e.event_date, e.venue, e.location, e.status AS event_status, e.bom_status,
       sa.assigned_role,
       COUNT(b.id) AS total_items,
       SUM(CASE WHEN b.status='Ready' THEN 1 ELSE 0 END) AS ready_items,
       SUM(CASE WHEN b.status='Prepared' THEN 1 ELSE 0 END) AS prepared_items
     FROM staff_assignments sa
     JOIN events e ON e.id=sa.event_id
     LEFT JOIN event_bom_items b ON b.event_id=e.id
     WHERE sa.staff_id=? AND sa.response_status='Accepted'
     GROUP BY e.id, sa.assigned_role
     ORDER BY e.event_date ASC`,
    [staffId]
  );
  ok(res, rows.map((r) => ({ ...r, total_items: Number(r.total_items || 0), ready_items: Number(r.ready_items || 0), prepared_items: Number(r.prepared_items || 0) })));
});

// GET /bom/events/:eventId — full BoM for one event
const listByEvent = asyncHandler(async (req, res) => {
  const eventId = req.params.eventId;
  const ev = await ensureAccess(req, eventId);
  const [rows] = await pool.query(
    `SELECT b.*, i.item_code, i.available_quantity, i.total_quantity,
       s.full_name AS prepared_by_name
     FROM event_bom_items b
     LEFT JOIN inventory_items i ON i.id=b.item_id
     LEFT JOIN staff s ON s.id=b.prepared_by_staff_id
     WHERE b.event_id=? ORDER BY b.id`,
    [eventId]
  );
  const summary = {
    total_items: rows.length,
    pending: rows.filter((r) => r.status === 'Pending').length,
    preparing: rows.filter((r) => r.status === 'Preparing').length,
    prepared: rows.filter((r) => r.status === 'Prepared').length,
    ready: rows.filter((r) => r.status === 'Ready').length,
  };
  ok(res, { event: ev, items: rows, summary });
});

// POST /bom/events/:eventId/items — add a material
const addItem = asyncHandler(async (req, res) => {
  const b = req.body;
  const eventId = req.params.eventId;
  const ev = await ensureAccess(req, eventId);
  await ensureAccepted(req, eventId);
  ensureEditable(ev);
  const qty = Number(b.quantity_required);
  if (!qty || qty <= 0) throw new ApiError(400, 'Valid quantity_required is required');

  let materialName = (b.material_name || '').trim();
  let unit = b.unit || 'pcs';
  const itemId = b.item_id ? Number(b.item_id) : null;

  if (itemId) {
    const [inv] = await pool.query('SELECT name, unit, available_quantity FROM inventory_items WHERE id=?', [itemId]);
    if (!inv[0]) throw new ApiError(404, 'Inventory item not found');
    ensureStockAvailable(inv[0], qty);
    if (!materialName) materialName = inv[0].name;
    if (!b.unit) unit = inv[0].unit || 'pcs';
  }
  if (!materialName) throw new ApiError(400, 'material_name or item_id required');

  const [r] = await pool.query(
    `INSERT INTO event_bom_items (event_id, item_id, material_name, unit, quantity_required, status, notes, created_by_user_id)
     VALUES (?,?,?,?,?, 'Pending', ?, ?)`,
    [eventId, itemId, materialName, unit, qty, b.notes || null, req.user.id]
  );
  await logActivity(req.user.id, 'create', 'event_bom_items', r.insertId, `Added BoM material ${materialName} x${qty} for event ${eventId}`);
  created(res, { id: r.insertId });
});

// POST /bom/events/:eventId/items/batch — add selected inventory and custom materials with individual quantities
const addBatchItems = asyncHandler(async (req, res) => {
  const eventId = req.params.eventId;
  const ev = await ensureAccess(req, eventId);
  await ensureAccepted(req, eventId);
  ensureEditable(ev);

  const rows = req.body?.items;
  if (!Array.isArray(rows) || !rows.length) throw new ApiError(400, 'Add at least one material row');
  if (rows.length > 50) throw new ApiError(400, 'Add no more than 50 materials at a time');

  const normalized = rows.map((row, index) => {
    if (!row || typeof row !== 'object') throw new ApiError(400, `Invalid material row ${index + 1}`);
    const itemId = row.item_id === undefined || row.item_id === null || row.item_id === '' ? null : Number(row.item_id);
    if (itemId !== null && (!Number.isInteger(itemId) || itemId <= 0)) throw new ApiError(400, `Select a valid inventory item for row ${index + 1}`);
    const quantity = Number(row.quantity_required);
    if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 99999999.99 || Math.abs(quantity * 100 - Math.round(quantity * 100)) > 1e-8) {
      throw new ApiError(400, `Enter a quantity with up to two decimal places for row ${index + 1}`);
    }
    const materialName = String(row.material_name || '').trim();
    if (itemId === null && !materialName) throw new ApiError(400, `Select an inventory item or enter a custom material for row ${index + 1}`);
    if (materialName.length > 150) throw new ApiError(400, `Custom material name is too long for row ${index + 1}`);
    const unit = String(row.unit || 'pcs').trim() || 'pcs';
    if (unit.length > 20) throw new ApiError(400, `Unit is too long for row ${index + 1}`);
    return {
      item_id: itemId,
      material_name: materialName,
      quantity_required: quantity,
      unit,
      notes: String(row.notes || '').trim() || null,
    };
  });

  const inventoryIds = normalized.filter((row) => row.item_id !== null).map((row) => row.item_id);
  if (new Set(inventoryIds).size !== inventoryIds.length) {
    throw new ApiError(400, 'Each inventory item can only appear once in the batch');
  }

  const conn = await pool.getConnection();
  let added = 0;
  try {
    await conn.beginTransaction();
    const [lockedEvents] = await conn.query(
      'SELECT id, event_name, status AS event_status, bom_status FROM events WHERE id=? FOR UPDATE',
      [eventId]
    );
    if (!lockedEvents[0]) throw new ApiError(404, 'Event not found');
    ensureEditable(lockedEvents[0]);

    let inventoryById = new Map();
    if (inventoryIds.length) {
      const placeholders = inventoryIds.map(() => '?').join(', ');
      const [inventoryRows] = await conn.query(
        `SELECT id, name, unit, available_quantity FROM inventory_items WHERE id IN (${placeholders}) FOR UPDATE`,
        inventoryIds
      );
      if (inventoryRows.length !== inventoryIds.length) throw new ApiError(404, 'One or more inventory items were not found');
      inventoryById = new Map(inventoryRows.map((item) => [Number(item.id), item]));
      normalized.filter((row) => row.item_id !== null).forEach((row) => {
        ensureStockAvailable(inventoryById.get(row.item_id), row.quantity_required);
      });

      const [existingRows] = await conn.query(
        `SELECT item_id FROM event_bom_items WHERE event_id=? AND item_id IN (${placeholders})`,
        [eventId, ...inventoryIds]
      );
      if (existingRows.length) {
        const existingIds = new Set(existingRows.map((item) => Number(item.item_id)));
        const duplicateNames = inventoryIds
          .filter((id) => existingIds.has(id))
          .map((id) => inventoryById.get(id).name);
        throw new ApiError(409, `Already in this BoM: ${duplicateNames.join(', ')}`);
      }
    }

    const values = normalized.map((row) => {
      const inventoryItem = row.item_id === null ? null : inventoryById.get(row.item_id);
      return [
        eventId,
        row.item_id,
        inventoryItem ? inventoryItem.name : row.material_name,
        inventoryItem ? inventoryItem.unit || 'pcs' : row.unit,
        row.quantity_required,
        'Pending',
        row.notes,
        req.user.id,
      ];
    });
    await conn.query(
      `INSERT INTO event_bom_items (event_id, item_id, material_name, unit, quantity_required, status, notes, created_by_user_id)
       VALUES ${values.map(() => '(?,?,?,?,?,?,?,?)').join(', ')}`,
      values.flat()
    );
    await conn.commit();
    added = values.length;
  } catch (e) {
    try { await conn.rollback(); }
    catch (rollbackError) { console.error(`Failed to roll back BoM batch for event ${eventId}`, rollbackError); }
    throw e;
  } finally {
    conn.release();
  }

  await logActivity(req.user.id, 'create', 'event_bom_items', eventId, `Added ${added} material(s) to BoM for event ${ev.event_name}`);
  created(res, { added }, `${added} material(s) added to BoM`);
});

// POST /bom/events/:eventId/items/bulk — add many inventory items at once (or all)
// Body: { all: true, quantity_required?: 1 }  OR  { item_ids: [1,2,...], quantity_required?: 1 }
const addAllItems = asyncHandler(async (req, res) => {
  const b = req.body || {};
  const eventId = req.params.eventId;
  const ev = await ensureAccess(req, eventId);
  await ensureAccepted(req, eventId);
  ensureEditable(ev);

  const qty = Number(b.quantity_required) || 1;
  if (qty <= 0) throw new ApiError(400, 'Valid quantity_required is required');

  let candidates;
  if (Array.isArray(b.item_ids) && b.item_ids.length) {
    const ids = b.item_ids.map(Number).filter((n) => Number.isInteger(n) && n > 0);
    if (!ids.length) throw new ApiError(400, 'No valid item_ids provided');
    const [rows] = await pool.query(`SELECT id, name, unit, available_quantity FROM inventory_items WHERE id IN (${ids.map(() => '?').join(',')})`, ids);
    candidates = rows;
  } else if (b.all) {
    const [rows] = await pool.query('SELECT id, name, unit, available_quantity FROM inventory_items ORDER BY name');
    candidates = rows;
  } else {
    throw new ApiError(400, 'Provide { all: true } or { item_ids: [...] }');
  }

  const [existing] = await pool.query('SELECT item_id FROM event_bom_items WHERE event_id=? AND item_id IS NOT NULL', [eventId]);
  const existingIds = new Set(existing.map((r) => Number(r.item_id)));
  const toAdd = candidates.filter((c) => !existingIds.has(Number(c.id)));

  if (toAdd.length) {
    toAdd.forEach((item) => ensureStockAvailable(item, qty));
    const values = toAdd.map((c) => [eventId, c.id, c.name, c.unit || 'pcs', qty, 'Pending', null, req.user.id]);
    await pool.query(
      `INSERT INTO event_bom_items (event_id, item_id, material_name, unit, quantity_required, status, notes, created_by_user_id)
       VALUES ${values.map(() => '(?,?,?,?,?,?,?,?)').join(', ')}`,
      values.flat()
    );
    await logActivity(req.user.id, 'create', 'event_bom_items', eventId, `Bulk-added ${toAdd.length} inventory item(s) x${qty} to BoM for event ${ev.event_name}`);
  }

  ok(res, { added: toAdd.length, skipped: candidates.length - toAdd.length, total_inventory: candidates.length }, toAdd.length ? `${toAdd.length} item(s) added to BoM` : 'All inventory items are already in this BoM');
});

// PUT /bom/items/:id — update qty / status / notes (prepare flow)
const updateItem = asyncHandler(async (req, res) => {
  const b = req.body;
  const [cur] = await pool.query('SELECT * FROM event_bom_items WHERE id=?', [req.params.id]);
  if (!cur[0]) throw new ApiError(404, 'BoM item not found');
  const ev = await ensureAccess(req, cur[0].event_id);
  await ensureAccepted(req, cur[0].event_id);
  ensureEditable(ev);

  const sets = [];
  const vals = [];
  let nextRequiredQuantity = Number(cur[0].quantity_required);
  let nextPreparedQuantity = cur[0].quantity_prepared;
  if (b.material_name !== undefined) { sets.push('material_name=?'); vals.push(b.material_name); }
  if (b.unit !== undefined) { sets.push('unit=?'); vals.push(b.unit); }
  if (b.quantity_required !== undefined) {
    const q = Number(b.quantity_required);
    if (!Number.isFinite(q) || q <= 0) throw new ApiError(400, 'Valid quantity is required');
    nextRequiredQuantity = q;
    sets.push('quantity_required=?'); vals.push(q);
  }
  if (b.quantity_prepared !== undefined) {
    if (b.quantity_prepared === null) {
      nextPreparedQuantity = null;
    } else {
      nextPreparedQuantity = Number(b.quantity_prepared);
      if (!Number.isFinite(nextPreparedQuantity) || nextPreparedQuantity < 0) throw new ApiError(400, 'Valid prepared quantity is required');
    }
    sets.push('quantity_prepared=?'); vals.push(nextPreparedQuantity);
  }
  if (b.notes !== undefined) { sets.push('notes=?'); vals.push(b.notes || null); }

  if (cur[0].item_id && (b.quantity_required !== undefined || b.quantity_prepared !== undefined)) {
    const [inventoryRows] = await pool.query(
      'SELECT name, available_quantity FROM inventory_items WHERE id=?',
      [cur[0].item_id]
    );
    if (!inventoryRows[0]) throw new ApiError(404, `Inventory item missing for "${cur[0].material_name}"`);
    ensureStockAvailable(
      { ...inventoryRows[0], material_name: cur[0].material_name },
      nextPreparedQuantity !== null ? nextPreparedQuantity : nextRequiredQuantity
    );
  }

  let statusChangedToReady = false;
  if (b.status !== undefined) {
    if (!STATUSES.includes(b.status)) throw new ApiError(400, 'Invalid status');
    sets.push('status=?'); vals.push(b.status);
    if (b.status === 'Prepared' || b.status === 'Ready') {
      sets.push('prepared_by_staff_id=?'); vals.push(req.user.staff_id || null);
      sets.push('prepared_at=NOW()');
      if (b.status === 'Ready' && cur[0].status !== 'Ready') statusChangedToReady = true;
    }
    if (b.status === 'Pending') {
      sets.push('prepared_at=NULL');
    }
  }
  if (!sets.length) throw new ApiError(400, 'Nothing to update');

  vals.push(req.params.id);
  await pool.query(`UPDATE event_bom_items SET ${sets.join(', ')} WHERE id=?`, vals);
  await logActivity(req.user.id, 'update', 'event_bom_items', req.params.id, `Updated BoM item ${cur[0].material_name}`);

  if (statusChangedToReady) {
    await notifyManagers(req, cur[0].event_id, 'Material Ready', `${cur[0].material_name} is ready for the event`);
  }
  ok(res, null, 'BoM item updated');
});

// DELETE /bom/items/:id
const removeItem = asyncHandler(async (req, res) => {
  const [cur] = await pool.query('SELECT * FROM event_bom_items WHERE id=?', [req.params.id]);
  if (!cur[0]) throw new ApiError(404, 'BoM item not found');
  const ev = await ensureAccess(req, cur[0].event_id);
  await ensureAccepted(req, cur[0].event_id);
  ensureEditable(ev);
  await pool.query('DELETE FROM event_bom_items WHERE id=?', [req.params.id]);
  await logActivity(req.user.id, 'delete', 'event_bom_items', req.params.id, `Removed BoM material ${cur[0].material_name}`);
  ok(res, null, 'BoM item deleted');
});

async function notifyReviewers(req, eventId, title, message) {
  const [users] = await pool.query(
    `SELECT u.id AS id FROM users u JOIN roles r ON r.id=u.role_id
     WHERE r.name IN ('Super Administrator','Administrator','Event Manager','Storekeeper') AND u.is_active=1`
  );
  for (const u of users) {
    if (u.id !== req.user.id) {
      await createNotification({ userId: u.id, type: 'bom_review', title, message, relatedEntity: 'event', relatedId: eventId });
    }
  }
}

async function notifySubmitterAndStaff(req, eventId, title, message) {
  const targets = new Set();
  const [ev] = await pool.query('SELECT bom_submitted_by FROM events WHERE id=?', [eventId]);
  if (ev[0]?.bom_submitted_by) targets.add(ev[0].bom_submitted_by);
  const [staffUsers] = await pool.query(
    'SELECT u.id AS id FROM users u JOIN staff_assignments sa ON sa.staff_id=u.staff_id WHERE sa.event_id=? AND u.is_active=1',
    [eventId]
  );
  staffUsers.forEach((u) => targets.add(u.id));
  for (const uid of targets) {
    if (uid !== req.user.id) {
      await createNotification({ userId: uid, type: 'bom_review', title, message, relatedEntity: 'event', relatedId: eventId });
    }
  }
}

// POST /bom/events/:eventId/submit — staff sends prepared BoM to material controller/admin
const submitBom = asyncHandler(async (req, res) => {
  const eventId = req.params.eventId;
  const ev = await ensureAccess(req, eventId);
  await ensureAccepted(req, eventId);
  if (['Completed', 'Cancelled'].includes(ev.event_status)) throw new ApiError(409, 'A BoM cannot be submitted for a completed or cancelled event');
  if (ev.bom_status === 'Submitted') throw new ApiError(400, 'BoM already submitted — waiting for review');
  if (ev.bom_status === 'Approved') throw new ApiError(400, 'BoM already approved');

  const [items] = await pool.query('SELECT id FROM event_bom_items WHERE event_id=?', [eventId]);
  if (!items.length) throw new ApiError(400, 'Add at least one material before submitting');

  const [updated] = await pool.query(
    "UPDATE events SET bom_status='Submitted', bom_submitted_by=?, bom_submitted_at=NOW(), bom_reviewed_by=NULL, bom_reviewed_at=NULL, bom_review_notes=NULL WHERE id=? AND status NOT IN ('Completed','Cancelled') AND bom_status NOT IN ('Submitted','Approved')",
    [req.user.id, eventId]
  );
  if (!updated.affectedRows) throw new ApiError(409, 'Event or BoM status changed; reload and try again');
  await logActivity(req.user.id, 'submit', 'events', eventId, `Submitted BoM for approval for event ${ev.event_name}`);
  await notifyReviewers(req, eventId, 'BoM Submitted for Approval', `BoM for "${ev.event_name}" (${items.length} materials) was submitted for review`);
  ok(res, null, 'BoM submitted for approval');
});

// POST /bom/events/:eventId/review — material controller/admin approves (stock deducted) or rejects
const reviewBom = asyncHandler(async (req, res) => {
  const eventId = req.params.eventId;
  const { action, notes } = req.body || {};
  if (!['approve', 'reject'].includes(action)) throw new ApiError(400, 'action must be approve or reject');
  if (!isReviewer(req)) throw new ApiError(403, 'Only the material controller or admin can review a BoM');

  const [evRows] = await pool.query('SELECT * FROM events WHERE id=?', [eventId]);
  const ev = evRows[0];
  if (!ev) throw new ApiError(404, 'Event not found');
  if (ev.bom_status !== 'Submitted') throw new ApiError(400, 'BoM is not awaiting review');

  if (action === 'reject') {
    if (!notes || !String(notes).trim()) throw new ApiError(400, 'Please give a reason for rejecting');
    await pool.query(
      "UPDATE events SET bom_status='Rejected', bom_reviewed_by=?, bom_reviewed_at=NOW(), bom_review_notes=? WHERE id=?",
      [req.user.id, String(notes).trim(), eventId]
    );
    await logActivity(req.user.id, 'reject', 'events', eventId, `Rejected BoM for event ${ev.event_name}: ${String(notes).trim()}`);
    await notifySubmitterAndStaff(req, eventId, 'BoM Rejected', `BoM for "${ev.event_name}" was rejected. Reason: ${String(notes).trim()}`);
    return ok(res, null, 'BoM rejected');
  }

  // Approve: deduct BoM quantities from available stock (available -> reserved), with transaction records
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [lockedEvents] = await conn.query('SELECT * FROM events WHERE id=? FOR UPDATE', [eventId]);
    const lockedEvent = lockedEvents[0];
    if (!lockedEvent) throw new ApiError(404, 'Event not found');
    if (lockedEvent.bom_status !== 'Submitted') throw new ApiError(409, 'BoM is no longer awaiting review');
    if (['Completed', 'Cancelled'].includes(lockedEvent.status)) throw new ApiError(409, 'A BoM cannot be approved for a completed or cancelled event');
    const [items] = await conn.query('SELECT * FROM event_bom_items WHERE event_id=? FOR UPDATE', [eventId]);
    for (const item of items) {
      if (!item.item_id) continue; // custom materials have no stock to deduct
      const rawQty = item.quantity_prepared !== null && item.quantity_prepared !== undefined ? item.quantity_prepared : item.quantity_required;
      const qty = Math.max(1, Math.round(Number(rawQty) || 0));
      const [inv] = await conn.query('SELECT * FROM inventory_items WHERE id=? FOR UPDATE', [item.item_id]);
      if (!inv[0]) throw new ApiError(404, `Inventory item missing for "${item.material_name}"`);
      if (Number(inv[0].available_quantity) < qty) {
        throw new ApiError(400, `Insufficient stock for "${item.material_name}": need ${qty}, available ${inv[0].available_quantity}`);
      }
      await conn.query(
        'UPDATE inventory_items SET available_quantity=available_quantity-?, reserved_quantity=reserved_quantity+? WHERE id=?',
        [qty, qty, item.item_id]
      );
      await conn.query(
        `INSERT INTO inventory_transactions (item_id, quantity, movement_type, related_event_id, recorded_by_user_id, notes)
         VALUES (?,?,?,?,?,?)`,
        [item.item_id, qty, 'BoM Reservation', eventId, req.user.id, `BoM approved for event "${ev.event_name}"`]
      );
    }
    await conn.query(
      "UPDATE events SET bom_status='Approved', bom_reviewed_by=?, bom_reviewed_at=NOW(), bom_review_notes=? WHERE id=?",
      [req.user.id, notes ? String(notes).trim() : null, eventId]
    );
    await conn.commit();
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }

  await logActivity(req.user.id, 'approve', 'events', eventId, `Approved BoM for event ${ev.event_name} (inventory reserved)`);
  await notifySubmitterAndStaff(req, eventId, 'BoM Approved', `BoM for "${ev.event_name}" was approved — materials reserved from inventory`);
  ok(res, null, 'BoM approved — inventory quantities reserved');
});

// Return reserved BoM materials to available stock when the event is completed.
// Idempotent: only runs once, for Approved BoMs that have not been returned yet.
// Returns the number of inventory items returned. Used by eventController on completion.
async function returnMaterialsForEvent(eventId, userId, transactionConnection = null) {
  const ownsConnection = !transactionConnection;
  const conn = transactionConnection || await pool.getConnection();
  try {
    if (ownsConnection) await conn.beginTransaction();
    const [evRows] = await conn.query('SELECT * FROM events WHERE id=? FOR UPDATE', [eventId]);
    const ev = evRows[0];
    if (!ev || ev.bom_status !== 'Approved' || ev.bom_returned_at) {
      if (ownsConnection) await conn.rollback();
      return 0;
    }
    const [items] = await conn.query('SELECT * FROM event_bom_items WHERE event_id=? FOR UPDATE', [eventId]);
    let returned = 0;
    for (const item of items) {
      if (!item.item_id) continue; // custom materials were never deducted
      const rawQty = item.quantity_prepared !== null && item.quantity_prepared !== undefined ? item.quantity_prepared : item.quantity_required;
      const qty = Math.max(1, Math.round(Number(rawQty) || 0)); // same qty that approval deducted
      const [inv] = await conn.query('SELECT id FROM inventory_items WHERE id=? FOR UPDATE', [item.item_id]);
      if (!inv[0]) continue;
      await conn.query(
        'UPDATE inventory_items SET available_quantity=available_quantity+?, reserved_quantity=GREATEST(reserved_quantity-?,0) WHERE id=?',
        [qty, qty, item.item_id]
      );
      await conn.query(
        `INSERT INTO inventory_transactions (item_id, quantity, movement_type, related_event_id, recorded_by_user_id, notes)
         VALUES (?,?,?,?,?,?)`,
        [item.item_id, qty, 'BoM Return', eventId, userId || ev.bom_reviewed_by || null, `Materials returned after event completion "${ev.event_name}"`]
      );
      returned += 1;
    }
    await conn.query('UPDATE events SET bom_returned_at=NOW() WHERE id=?', [eventId]);
    if (ownsConnection) await conn.commit();
    return returned;
  } catch (e) {
    if (ownsConnection) await conn.rollback();
    throw e;
  } finally {
    if (ownsConnection) conn.release();
  }
}

// Staff report after event completion: material Missing (Lost) / Damaged / Needs Maintenance.
// Adjusts stock exactly like the manual Stock movements and keeps the event link + responsible staff.
const ISSUE_MOVEMENTS = { Missing: 'Lost', Lost: 'Lost', Damaged: 'Damaged', Maintenance: 'Maintenance Transfer', 'Maintenance Transfer': 'Maintenance Transfer' };
const ISSUE_LABELS = { Lost: 'Missing', Damaged: 'Damaged', 'Maintenance Transfer': 'Needs Maintenance' };

const reportIssue = asyncHandler(async (req, res) => {
  const b = req.body || {};
  const eventId = req.params.eventId;
  const ev = await ensureAccess(req, eventId);
  if (ev.event_status !== 'Completed') throw new ApiError(400, 'Missing / damaged / maintenance can only be reported after the event is completed');

  const movement = ISSUE_MOVEMENTS[b.issue_type] || ISSUE_MOVEMENTS[b.movement_type];
  if (!movement) throw new ApiError(400, 'issue_type must be Missing, Damaged or Maintenance');
  const itemId = Number(b.item_id);
  const qty = Math.max(1, Math.round(Number(b.quantity) || 0));
  if (!itemId || !qty) throw new ApiError(400, 'item_id and quantity required');

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [evRows] = await conn.query('SELECT * FROM events WHERE id=? FOR UPDATE', [eventId]);
    if (!evRows[0] || evRows[0].status !== 'Completed') throw new ApiError(400, 'Missing / damaged / maintenance can only be reported after the event is completed');

    const [bomItems] = await conn.query('SELECT * FROM event_bom_items WHERE event_id=? AND item_id=? FOR UPDATE', [eventId, itemId]);
    if (!bomItems.length) throw new ApiError(400, 'This item was not part of the event BoM');
    const issuedQty = bomItems.reduce((s, i) => s + Math.max(1, Math.round(Number(i.quantity_prepared !== null && i.quantity_prepared !== undefined ? i.quantity_prepared : i.quantity_required) || 0)), 0);
    const [rep] = await conn.query(
      "SELECT COALESCE(SUM(quantity),0) AS q FROM inventory_transactions WHERE item_id=? AND related_event_id=? AND movement_type IN ('Lost','Damaged','Maintenance Transfer')",
      [itemId, eventId]
    );
    const already = Number(rep[0].q || 0);
    const remaining = issuedQty - already;
    if (qty > remaining) throw new ApiError(400, `Only ${Math.max(0, remaining)} of this item can still be reported for this event (issued ${issuedQty}, already reported ${already})`);

    const [invRows] = await conn.query('SELECT * FROM inventory_items WHERE id=? FOR UPDATE', [itemId]);
    const it = invRows[0];
    if (!it) throw new ApiError(404, 'Inventory item not found');
    let total = it.total_quantity, available = it.available_quantity, damaged = it.damaged_quantity, maintenance = it.maintenance_quantity;
    if (available < qty) throw new ApiError(400, 'Not enough available stock');
    if (movement === 'Lost') { available -= qty; total -= qty; }
    else if (movement === 'Damaged') { available -= qty; damaged += qty; }
    else { available -= qty; maintenance += qty; }

    await conn.query(
      'UPDATE inventory_items SET total_quantity=?, available_quantity=?, damaged_quantity=?, maintenance_quantity=? WHERE id=?',
      [total, available, damaged, maintenance, itemId]
    );
    const label = ISSUE_LABELS[movement];
    const noteText = `Reported by staff after event completion (${label})${b.notes ? ': ' + String(b.notes).trim() : ''} — "${ev.event_name}"`;
    await conn.query(
      `INSERT INTO inventory_transactions (item_id, quantity, movement_type, related_event_id, responsible_staff_id, recorded_by_user_id, notes)
       VALUES (?,?,?,?,?,?,?)`,
      [itemId, qty, movement, eventId, req.user.staff_id || null, req.user.id, noteText]
    );
    await conn.commit();
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }

  await logActivity(req.user.id, 'report', 'events', eventId, `Reported ${ISSUE_LABELS[movement]} x${qty} for item ${itemId} after event "${ev.event_name}" completed`);
  await notifyReviewers(req, eventId, 'Material Issue Reported', `${ISSUE_LABELS[movement]} x${qty} reported for "${ev.event_name}" after completion`);
  ok(res, null, 'Issue reported — inventory updated');
});

// GET /bom/events/:eventId/issues — missing/damaged/maintenance already reported for this event
const listIssues = asyncHandler(async (req, res) => {
  const eventId = req.params.eventId;
  await ensureAccess(req, eventId);
  const [rows] = await pool.query(
    `SELECT t.id, t.item_id, t.quantity, t.movement_type, t.notes, t.date,
       i.item_code, i.name AS item_name, u.full_name AS recorded_by_name, s.full_name AS responsible_name
     FROM inventory_transactions t
     JOIN inventory_items i ON i.id=t.item_id
     LEFT JOIN users u ON u.id=t.recorded_by_user_id
     LEFT JOIN staff s ON s.id=t.responsible_staff_id
     WHERE t.related_event_id=? AND t.movement_type IN ('Lost','Damaged','Maintenance Transfer')
     ORDER BY t.id DESC`,
    [eventId]
  );
  ok(res, rows);
});

// GET /bom/reviews — submitted/reviewed BoMs for material controller/admin queue
const pendingReviews = asyncHandler(async (req, res) => {
  if (!isReviewer(req)) throw new ApiError(403, 'Only the material controller or admin can view BoM reviews');
  const [rows] = await pool.query(
    `SELECT e.id AS event_id, e.event_code, e.event_name, e.event_date, e.venue, e.bom_status,
       e.bom_submitted_at, e.bom_review_notes, e.bom_reviewed_at, e.bom_returned_at,
       sub.full_name AS submitted_by_name, rev.full_name AS reviewed_by_name,
       (SELECT COUNT(*) FROM event_bom_items b WHERE b.event_id=e.id) AS item_count,
       (SELECT COUNT(*) FROM event_bom_items b WHERE b.event_id=e.id AND b.status='Ready') AS ready_count
     FROM events e
     LEFT JOIN users sub ON sub.id=e.bom_submitted_by
     LEFT JOIN users rev ON rev.id=e.bom_reviewed_by
     WHERE e.bom_status <> 'Not Submitted'
     ORDER BY CASE e.bom_status WHEN 'Submitted' THEN 0 WHEN 'Rejected' THEN 1 ELSE 2 END, e.bom_submitted_at DESC`
  );
  ok(res, rows.map((r) => ({ ...r, item_count: Number(r.item_count || 0), ready_count: Number(r.ready_count || 0) })));
});

module.exports = { myEvents, listByEvent, addItem, addBatchItems, addAllItems, updateItem, removeItem, inventoryList, submitBom, reviewBom, pendingReviews, returnMaterialsForEvent, reportIssue, listIssues, STATUSES };
