/**
 * Demo data seeder — populates realistic sample records across all modules.
 * Idempotent: sets business_settings.demo_seeded=1 and skips if already run.
 * Run: node database/demo-seed.js   (or: npm run demo)
 */
require('dotenv').config();
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

function ref(prefix) {
  const d = new Date();
  const y = d.getFullYear().toString().slice(-2);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${prefix}-${y}${m}${day}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
}
const daysFromNow = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const dtFromNow = (n, h = 10) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(h, 0, 0, 0); return d.toISOString().slice(0, 19).replace('T', ' '); };

async function main() {
  const pool = mysql.createPool({
    host: process.env.DB_HOST || '127.0.0.1',
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'rohab_db',
    multipleStatements: true,
  });

  const [marker] = await pool.query("SELECT setting_value FROM business_settings WHERE setting_key='demo_seeded'");
  if (marker[0] && marker[0].setting_value === '1') {
    console.log('Demo data already seeded. Delete business_settings.demo_seeded row to re-run.');
    await pool.end();
    return;
  }

  // ---------- Customers ----------
  const customers = [
    ['Selam Tesfaye', '+251911223344', 'selam@example.com', 'Bole, Addis Ababa'],
    ['Dawit Alemu', '+251922334455', 'dawit@example.com', 'Kazanchis, Addis Ababa'],
    ['Meron Bekele', '+251933445566', 'meron@example.com', 'CMC, Addis Ababa'],
    ['Yohannes Girma', '+251944556677', '', 'Piassa, Addis Ababa'],
    ['Hana Mulugeta', '+251955667788', 'hana@example.com', 'Gerji, Addis Ababa'],
  ];
  const customerIds = [];
  for (const [n, p, e, a] of customers) {
    const [r] = await pool.query('INSERT INTO customers (full_name, phone, email, address) VALUES (?,?,?,?)', [n, p, e || null, a]);
    customerIds.push(r.insertId);
  }

  const [svcRows] = await pool.query('SELECT id FROM services ORDER BY id');
  const serviceIds = svcRows.map((s) => s.id);

  // ---------- Bookings ----------
  const bookingDefs = [
    { c: 0, type: 'Wedding', date: daysFromNow(25), status: 'Confirmed', venue: 'Sheraton Grand Ballroom', guests: 350, budget: 180000, services: [serviceIds[0], serviceIds[2]] },
    { c: 1, type: 'Corporate Event', date: daysFromNow(12), status: 'In Preparation', venue: 'Skylight Hotel', guests: 120, budget: 90000, services: [serviceIds[1], serviceIds[2]] },
    { c: 2, type: 'Birthday', date: daysFromNow(5), status: 'Quotation Sent', venue: 'Private Residence, CMC', guests: 60, budget: 35000, services: [serviceIds[1]] },
    { c: 3, type: 'Traditional Celebration', date: daysFromNow(40), status: 'Pending', venue: 'Meskel Area Hall', guests: 200, budget: 70000, services: [serviceIds[0], serviceIds[3]] },
    { c: 4, type: 'Anniversary', date: daysFromNow(-7), status: 'Completed', venue: 'Radisson Blu', guests: 80, budget: 50000, services: [serviceIds[0], serviceIds[3]] },
    { c: 0, type: 'Engagement', date: daysFromNow(60), status: 'Under Review', venue: 'Oromia Hall', guests: 150, budget: 60000, services: [serviceIds[0]] },
  ];
  const bookingIds = [];
  for (const b of bookingDefs) {
    const [r] = await pool.query(
      `INSERT INTO bookings (reference, customer_id, event_type, event_date, event_start_time, event_end_time, event_venue, venue_address, expected_guests, event_description, estimated_budget, status)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [ref('BK'), customerIds[b.c], b.type, b.date, '10:00:00', '23:00:00', b.venue, b.venue, b.guests, `${b.type} celebration`, b.budget, b.status]
    );
    bookingIds.push(r.insertId);
    for (const sid of b.services) await pool.query('INSERT IGNORE INTO booking_services (booking_id, service_id) VALUES (?,?)', [r.insertId, sid]);
  }

  // ---------- Quotations (first 3 bookings) ----------
  for (let i = 0; i < 3; i++) {
    const b = bookingDefs[i];
    const [q] = await pool.query(
      `INSERT INTO quotations (booking_id, reference, discount, additional_costs, total_amount, deposit_required, payment_terms, expiry_date, notes, status)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [bookingIds[i], ref('QT'), 0, 0, b.budget, Math.round(b.budget * 0.3), '50% deposit to confirm, balance on event day', daysFromNow(14), 'Includes decoration and sound system', i === 2 ? 'Sent' : 'Accepted']
    );
    await pool.query(
      `INSERT INTO quotation_items (quotation_id, service_name, description, quantity, unit_price, line_total) VALUES (?,?,?,?,?,?)`,
      [q.insertId, 'Decoration Package', 'Full event decoration', 1, Math.round(b.budget * 0.6), Math.round(b.budget * 0.6)]
    );
    await pool.query(
      `INSERT INTO quotation_items (quotation_id, service_name, description, quantity, unit_price, line_total) VALUES (?,?,?,?,?,?)`,
      [q.insertId, 'Sound System', 'Speakers, mics, mixer', 1, Math.round(b.budget * 0.4), Math.round(b.budget * 0.4)]
    );
  }

  // ---------- Events ----------
  const eventDefs = [
    { b: 0, name: 'Selam & Dawit Wedding', status: 'In Preparation', budget: 180000 },
    { b: 1, name: 'Tech Summit 2026', status: 'In Progress', budget: 90000 },
    { b: 4, name: 'Meron Anniversary', status: 'Completed', budget: 50000 },
  ];
  const eventIds = [];
  for (const e of eventDefs) {
    const b = bookingDefs[e.b];
    const [r] = await pool.query(
      `INSERT INTO events (event_code, booking_id, customer_id, event_name, event_type, event_date, start_time, end_time, venue, location, event_budget, status, internal_notes)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [ref('EV'), bookingIds[e.b], customerIds[b.c], e.name, b.type, b.date, '10:00:00', '23:00:00', b.venue, b.venue, e.budget, e.status, 'Demo event']
    );
    eventIds.push(r.insertId);
    for (const sid of b.services) await pool.query('INSERT IGNORE INTO event_services (event_id, service_id) VALUES (?,?)', [r.insertId, sid]);
  }

  // ---------- Inventory items ----------
  const [catRows] = await pool.query('SELECT id, name FROM inventory_categories');
  const catId = (n) => (catRows.find((c) => c.name === n) || {}).id || null;
  const items = [
    ['Wedding Stage Backdrop', 'Decoration Equipment', 8, 2, false],
    ['Artificial Flowers Set', 'Decoration Equipment', 40, 10, true],
    ['Chairs (Gold)', 'Furniture', 300, 50, false],
    ['Round Tables', 'Furniture', 40, 8, false],
    ['JBL Speaker 15"', 'Sound Equipment', 12, 3, false],
    ['Wireless Microphone', 'Sound Equipment', 20, 5, false],
    ['Mixer Console', 'Sound Equipment', 6, 2, false],
    ['Moving Head Light', 'Lighting Equipment', 16, 4, false],
    ['LED Par Can', 'Lighting Equipment', 30, 6, false],
    ['DJ Controller', 'Entertainment Equipment', 4, 1, false],
  ];
  const itemIds = [];
  for (const [name, cat, total, min, consumable] of items) {
    const available = Math.max(0, total - Math.floor(total * 0.2));
    const reserved = total - available;
    const [r] = await pool.query(
      `INSERT INTO inventory_items (item_code, name, category_id, total_quantity, available_quantity, reserved_quantity, minimum_stock_level, unit, purchase_cost, is_consumable, storage_location, item_condition)
       VALUES (?,?,?,?,?,?,?,?,?,?,?, 'Good')`,
      [ref('ITM'), name, catId(cat), total, available, reserved, min, consumable ? 'set' : 'pcs', 0, consumable ? 1 : 0, 'Main Store']
    );
    itemIds.push(r.insertId);
    await pool.query(
      `INSERT INTO inventory_transactions (item_id, quantity, movement_type, notes, recorded_by_user_id) VALUES (?,?, 'Stock In', 'Initial demo stock', NULL)`,
      [r.insertId, total]
    );
  }

  // ---------- Staff ----------
  const staff = [
    ['Abebe Kebede', 'Event Manager', 'Management'],
    ['Sara Tadesse', 'Wedding Planner', 'Planning'],
    ['Tewodros Fikru', 'Decoration Team', 'Decoration'],
    ['Lensa Assefa', 'Sound Technician', 'Sound'],
    ['Robel Tsegaye', 'Lighting Technician', 'Lighting'],
    ['Mimi Haftu', 'DJ / Entertainment Staff', 'Entertainment'],
    ['Getachew Arega', 'Driver', 'Logistics'],
    ['Rahel Yohannes', 'Storekeeper', 'Store'],
  ];
  const staffIds = [];
  for (const [n, pos, dept] of staff) {
    const [r] = await pool.query(
      `INSERT INTO staff (employee_code, full_name, phone, position, department, employment_status, employment_date)
       VALUES (?,?,?,?,?, 'Active', ?)`,
      [ref('EMP'), n, '+2519' + Math.floor(10000000 + Math.random() * 89999999), pos, dept, daysFromNow(-100)]
    );
    staffIds.push(r.insertId);
  }

  // ---------- Staff assignments (event 0 & 1) ----------
  const assign = [
    { e: 0, s: 0, role: 'Event Manager', resp: 'Overall coordination' },
    { e: 0, s: 2, role: 'Decoration Team', resp: 'Stage decoration' },
    { e: 0, s: 3, role: 'Sound Technician', resp: 'Sound installation' },
    { e: 0, s: 6, role: 'Driver', resp: 'Equipment transportation' },
    { e: 1, s: 0, role: 'Event Manager', resp: 'Coordination' },
    { e: 1, s: 4, role: 'Lighting Technician', resp: 'Lighting setup' },
    { e: 1, s: 5, role: 'DJ', resp: 'Entertainment' },
  ];
  for (const a of assign) {
    await pool.query(
      `INSERT INTO staff_assignments (event_id, staff_id, assigned_role, responsibility, start_datetime, end_datetime, status)
       VALUES (?,?,?,?,?,?, 'Assigned')`,
      [eventIds[a.e], staffIds[a.s], a.role, a.resp, dtFromNow(a.e === 0 ? 24 : 11, 8), dtFromNow(a.e === 0 ? 24 : 11, 23)]
    );
  }

  // ---------- Tasks (event 0) ----------
  const taskTitles = [
    'Confirm customer requirements', 'Finalize decoration design', 'Prepare decoration materials',
    'Check sound equipment', 'Check lighting equipment', 'Arrange transportation',
    'Install decoration', 'Install sound system', 'Test sound and lighting', 'Complete final inspection',
  ];
  const taskIds = [];
  for (let i = 0; i < taskTitles.length; i++) {
    const status = i < 4 ? 'Completed' : i < 6 ? 'In Progress' : 'Not Started';
    const [r] = await pool.query(
      `INSERT INTO event_tasks (event_id, title, assigned_staff_id, deadline, priority, status)
       VALUES (?,?,?,?,?,?)`,
      [eventIds[0], taskTitles[i], staffIds[i % staffIds.length], dtFromNow(24, 12), i < 3 ? 'High' : 'Medium', status]
    );
    taskIds.push(r.insertId);
  }

  // ---------- Vehicles ----------
  const [veh] = await pool.query(
    `INSERT INTO vehicles (vehicle_code, name, plate_number, vehicle_type, capacity, driver_name, status)
     VALUES (?,?,?,?,?,?, 'Available')`,
    [ref('VEH'), 'Toyota Hiace', '3-A-12345', 'Van', '15 passengers', 'Getachew Arega']
  );
  const vehicleId = veh.insertId;
  await pool.query(
    `INSERT INTO vehicle_assignments (event_id, vehicle_id, driver_name, equipment_transported, departure_time, expected_arrival, return_time, status)
     VALUES (?,?,?,?,?,?,?, 'Assigned')`,
    [eventIds[0], vehicleId, 'Getachew Arega', 'Speakers, lights, backdrop', dtFromNow(24, 6), dtFromNow(24, 8), dtFromNow(25, 2)]
  );

  // ---------- Equipment reservations (event 0) ----------
  const reserves = [
    { item: 4, qty: 4 }, { item: 5, qty: 2 }, { item: 7, qty: 6 }, { item: 0, qty: 1 },
  ];
  for (const r of reserves) {
    await pool.query(
      `INSERT INTO equipment_reservations (event_id, item_id, quantity, start_datetime, end_datetime, status)
       VALUES (?,?,?,?,?, 'Reserved')`,
      [eventIds[0], itemIds[r.item], r.qty, dtFromNow(24, 8), dtFromNow(25, 2)]
    );
  }

  // ---------- Progress updates (event 0 & 1) ----------
  const prog = [
    { e: 0, s: 2, cat: 'Before Work', desc: 'Decoration materials delivered to venue.' },
    { e: 0, s: 2, cat: 'Installation', desc: 'Wedding stage installation started.' },
    { e: 0, s: 3, cat: 'Sound System Setup', desc: 'Sound system installed and tested.' },
    { e: 1, s: 4, cat: 'Lighting Setup', desc: 'Lighting equipment testing in progress.' },
    { e: 1, s: 5, cat: 'Completed Work', desc: 'Entertainment setup completed.' },
  ];
  for (const p of prog) {
    await pool.query(
      `INSERT INTO event_progress_updates (event_id, task_id, staff_id, description, category, progress_status)
       VALUES (?,?,?,?,?, 'In Progress')`,
      [eventIds[p.e], taskIds[0], staffIds[p.s], p.desc, p.cat]
    );
  }

  // ---------- Payments (deposits + full) ----------
  await pool.query(
    `INSERT INTO payments (customer_id, event_id, booking_id, amount, payment_date, payment_method, transaction_reference, notes, recorded_by_user_id)
     VALUES (?,?,?,?,?, 'Bank Transfer', 'TXN-DEMO-1', 'Deposit for wedding', NULL)`,
    [customerIds[0], eventIds[0], bookingIds[0], 54000, daysFromNow(-3)]
  );
  await pool.query(
    `INSERT INTO payments (customer_id, event_id, booking_id, amount, payment_date, payment_method, notes, recorded_by_user_id)
     VALUES (?,?,?,?,?, 'Cash', 'Full payment anniversary', NULL)`,
    [customerIds[4], eventIds[2], bookingIds[4], 50000, daysFromNow(-6)]
  );
  await pool.query(
    `INSERT INTO payments (customer_id, event_id, booking_id, amount, payment_date, payment_method, notes, recorded_by_user_id)
     VALUES (?,?,?,?,?, 'Mobile Money', 'Partial payment', NULL)`,
    [customerIds[1], eventIds[1], bookingIds[1], 30000, daysFromNow(-1)]
  );

  // ---------- Expenses ----------
  const exps = [
    { e: 0, cat: 'Decoration Materials', amt: 45000, desc: 'Flowers and backdrop fabric' },
    { e: 0, cat: 'Transportation', amt: 8000, desc: 'Fuel for equipment van' },
    { e: 1, cat: 'Staff Expenses', amt: 12000, desc: 'Per diem for crew' },
    { e: null, cat: 'Equipment Purchase', amt: 60000, desc: 'New moving head lights' },
    { e: 2, cat: 'Maintenance', amt: 5000, desc: 'Speaker repair' },
  ];
  for (const x of exps) {
    await pool.query(
      `INSERT INTO expenses (event_id, category, description, amount, expense_date, payment_method, recorded_by_user_id)
       VALUES (?,?,?,?,?, 'Cash', NULL)`,
      [x.e === null ? null : eventIds[x.e], x.cat, x.desc, x.amt, daysFromNow(-5)]
    );
  }

  // ---------- Staff user account (for staff login testing) ----------
  const [staffRole] = await pool.query("SELECT id FROM roles WHERE name='Staff Member'");
  const staffEmail = 'staff@rohab.com';
  const [ex] = await pool.query('SELECT id FROM users WHERE email=?', [staffEmail]);
  if (!ex[0]) {
    const hash = await bcrypt.hash('Staff@123', 10);
    await pool.query(
      'INSERT INTO users (full_name, email, phone, password_hash, role_id, staff_id) VALUES (?,?,?,?,?,?)',
      ['Tewodros Fikru (Staff)', staffEmail, '+251911000222', hash, staffRole[0].id, staffIds[2]]
    );
  }

  // ---------- Notifications ----------
  await pool.query(
    `INSERT INTO notifications (type, title, message, related_entity, related_id) VALUES ('new_booking','New Booking','Demo booking submitted','booking', ?)`,
    [bookingIds[3]]
  );

  // ---------- Gallery (use existing logo as a sample portfolio image) ----------
  const [galCat] = await pool.query("SELECT id FROM gallery_categories WHERE name='Weddings' LIMIT 1");
  await pool.query(
    `INSERT INTO gallery_images (category_id, title, file_path, media_type, mime_type, is_approved, uploaded_by_user_id)
     VALUES (?,?,?, 'image', 'image/png', 1, NULL)`,
    [galCat[0] ? galCat[0].id : null, 'Wedding Stage Sample', '/assets/Logo.png']
  );

  await pool.query(
    "INSERT INTO business_settings (setting_key, setting_value) VALUES ('demo_seeded','1') ON DUPLICATE KEY UPDATE setting_value='1'"
  );

  console.log('Demo data seeded successfully.');
  console.log('Staff login: staff@rohab.com / Staff@123');
  await pool.end();
}

main().catch((e) => { console.error('Demo seed failed:', e.message); process.exit(1); });