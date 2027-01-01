require('dotenv').config();
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

async function main() {
  const host = process.env.DB_HOST || '127.0.0.1';
  const isLocal = host === '127.0.0.1' || host === 'localhost';
  const pool = mysql.createPool({
    host,
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'rohab_db',
    multipleStatements: true,
    ...(isLocal ? {} : {
      ssl: {
        minVersion: 'TLSv1.2',
        rejectUnauthorized: true,
      },
    }),
  });

  const roles = ['Super Administrator', 'Administrator', 'Event Manager', 'Storekeeper', 'Staff Member', 'Accountant', 'Sales / Contact Center', 'Sales', 'Call Center'];
  for (const r of roles) {
    await pool.query('INSERT IGNORE INTO roles (name) VALUES (?)', [r]);
  }

  const perms = [
    'bookings.manage', 'bookings.create', 'events.manage', 'services.manage', 'inventory.manage',
    'stock.manage', 'staff.manage', 'assignments.manage', 'tasks.manage',
    'progress.manage', 'progress.view', 'vehicles.manage', 'customers.manage',
    'payments.manage', 'expenses.manage', 'gallery.manage', 'reports.view',
    'users.manage', 'roles.manage', 'settings.manage', 'reviews.manage', 'faqs.manage', 'bom.manage',
  ];
  for (const p of perms) {
    await pool.query('INSERT IGNORE INTO permissions (name) VALUES (?)', [p]);
  }

  // Super admin gets everything
  const [superRole] = await pool.query("SELECT id FROM roles WHERE name='Super Administrator'");
  const allPerms = await pool.query('SELECT id FROM permissions');
  for (const p of allPerms[0]) {
    await pool.query('INSERT IGNORE INTO role_permissions (role_id, permission_id) VALUES (?,?)', [superRole[0].id, p.id]);
  }

  // Administrator gets all except users.manage/settings.manage (still can be granted)
  const [adminRole] = await pool.query("SELECT id FROM roles WHERE name='Administrator'");
  const [adminPerms] = await pool.query("SELECT id FROM permissions WHERE name NOT IN ('users.manage')");
  for (const p of adminPerms) {
    await pool.query('INSERT IGNORE INTO role_permissions (role_id, permission_id) VALUES (?,?)', [adminRole[0].id, p.id]);
  }

  // Event Manager
  const [emRole] = await pool.query("SELECT id FROM roles WHERE name='Event Manager'");
  const emPerms = ['events.manage', 'assignments.manage', 'tasks.manage', 'progress.manage', 'progress.view', 'bookings.manage', 'reports.view', 'bom.manage'];
  for (const name of emPerms) {
    const [p] = await pool.query('SELECT id FROM permissions WHERE name=?', [name]);
    if (p[0]) await pool.query('INSERT IGNORE INTO role_permissions (role_id, permission_id) VALUES (?,?)', [emRole[0].id, p[0].id]);
  }

  // Sales / Contact Center can record incoming bookings, but cannot manage existing bookings.
  const [bookingCreatePermission] = await pool.query("SELECT id FROM permissions WHERE name='bookings.create'");
  const [salesRoles] = await pool.query("SELECT id FROM roles WHERE name IN ('Sales / Contact Center', 'Sales', 'Call Center')");
  if (bookingCreatePermission[0]) {
    for (const role of salesRoles) {
      await pool.query('INSERT IGNORE INTO role_permissions (role_id, permission_id) VALUES (?,?)', [role.id, bookingCreatePermission[0].id]);
    }
  }

  // Storekeeper
  const [skRole] = await pool.query("SELECT id FROM roles WHERE name='Storekeeper'");
  const skPerms = ['inventory.manage', 'stock.manage'];
  for (const name of skPerms) {
    const [p] = await pool.query('SELECT id FROM permissions WHERE name=?', [name]);
    if (p[0]) await pool.query('INSERT IGNORE INTO role_permissions (role_id, permission_id) VALUES (?,?)', [skRole[0].id, p[0].id]);
  }

  // Accountant
  const [accRole] = await pool.query("SELECT id FROM roles WHERE name='Accountant'");
  const accPerms = ['payments.manage', 'expenses.manage', 'reports.view', 'bookings.manage'];
  for (const name of accPerms) {
    const [p] = await pool.query('SELECT id FROM permissions WHERE name=?', [name]);
    if (p[0]) await pool.query('INSERT IGNORE INTO role_permissions (role_id, permission_id) VALUES (?,?)', [accRole[0].id, p[0].id]);
  }

  // Staff Member: only progress.view is implicit via staff endpoints (no special perms needed)
  const [staffRole] = await pool.query("SELECT id FROM roles WHERE name='Staff Member'");

  // Default admin account
  const email = 'admin@rohab.com';
  const [existing] = await pool.query('SELECT id FROM users WHERE email=?', [email]);
  if (!existing[0]) {
    const hash = await bcrypt.hash('Admin@123', 10);
    await pool.query(
      'INSERT INTO users (full_name, email, phone, password_hash, role_id) VALUES (?,?,?,?,?)',
      ['Super Administrator', email, '+251911047243', hash, superRole[0].id]
    );
    console.log('Default admin created: admin@rohab.com / Admin@123');
  }

  // Default business settings
  const settings = {
    business_name: 'Rohab Decor & Event',
    business_description: 'Premium event planning, wedding decoration, sound systems & celebration entertainment in Addis Ababa, Ethiopia.',
    address: 'Beza Building, 2nd Floor, Room 206, directly across from Bole Medhanialem, Addis Ababa, Ethiopia.',
    phone1: '+251 91 104 7243',
    phone2: '+251 91 117 7517',
    tiktok: 'https://www.tiktok.com/@rohabevent',
    facebook: 'https://www.facebook.com/100063609354341/',
    youtube: 'https://www.youtube.com/channel/UCh1gxQsl6wTT0-dgbtCEPGg',
    about_content: 'Rohab Decor & Event is a full-service event planning and decoration company based in Addis Ababa, Ethiopia. We specialize in comprehensive event coordination, custom wedding and celebration styling, floral arrangements, venue setups, professional sound systems, and celebration entertainment for weddings, cultural gatherings, and special occasions. Located on the 2nd Floor, Room 206 of Beza Building, directly across from Bole Medhanialem. Contact us at +251 91 104 7243 or +251 91 117 7517.',
    currency: 'ETB',
    timezone: 'Africa/Addis_Ababa',
    map_embed: '',
    logo_path: '/assets/rohab-logo.png',
  };
  for (const [k, v] of Object.entries(settings)) {
    await pool.query('INSERT IGNORE INTO business_settings (setting_key, setting_value) VALUES (?,?)', [k, v]);
  }

  // Default services
  const services = [
    ['Wedding Planning & Decoration', 'wedding-planning-decoration', 'Complete wedding planning and elegant stage decoration tailored to your dream day.'],
    ['Event Decoration', 'event-decoration', 'Beautiful decoration for birthdays, corporate events, and all celebrations.'],
    ['Sound System Services', 'sound-system-services', 'Professional sound systems, microphones, and audio for any event size.'],
    ['Celebration Entertainment', 'celebration-entertainment', 'DJ, lighting, and entertainment to keep your celebration unforgettable.'],
    ['Wedding Stage & Venue Design', 'wedding-stage-venue-design', 'Elegant wedding stage and venue design with floral arrangements and beautiful lighting.'],
    ['Complete Event Service Package', 'complete-event-service-package', 'A customized combination of our event services for a seamless celebration.'],
  ];
  const serviceSort = { 'wedding-planning-decoration': 1, 'event-decoration': 2, 'sound-system-services': 3, 'celebration-entertainment': 4, 'wedding-stage-venue-design': 5, 'complete-event-service-package': 6 };
  for (const [name, slug, desc] of services) {
    await pool.query('INSERT IGNORE INTO services (name, slug, short_description, is_active, sort_order) VALUES (?,?,?,1,?)', [name, slug, desc, serviceSort[slug] || 0]);
  }

  // Default event types
  const eventTypes = ['Wedding', 'Engagement', 'Birthday', 'Graduation', 'Anniversary', 'Corporate Event', 'Traditional Celebration', 'Other'];
  for (const t of eventTypes) {
    await pool.query('INSERT IGNORE INTO event_types (name) VALUES (?)', [t]);
  }

  // Default inventory categories
  const invCats = ['Decoration Equipment', 'Sound Equipment', 'Lighting Equipment', 'Entertainment Equipment', 'Furniture'];
  for (const c of invCats) {
    await pool.query('INSERT IGNORE INTO inventory_categories (name) VALUES (?)', [c]);
  }

  // Gallery categories
  const galCats = ['Weddings', 'Wedding Stage Decoration', 'Traditional Celebrations', 'Birthday Events', 'Corporate Events', 'Sound Systems', 'Lighting and Entertainment', 'Other Events'];
  for (const c of galCats) {
    await pool.query('INSERT IGNORE INTO gallery_categories (name) VALUES (?)', [c]);
  }

  // Progress categories
  const progCats = ['Before Work', 'Work in Progress', 'Installation', 'Decoration Setup', 'Sound System Setup', 'Lighting Setup', 'Final Preparation', 'Completed Work', 'Problem or Damage Report'];
  for (const c of progCats) {
    await pool.query('INSERT IGNORE INTO progress_categories (name) VALUES (?)', [c]);
  }

  console.log('Seed complete.');
  await pool.end();
}

main().catch((e) => {
  console.error('Seed failed:', e.message);
  process.exit(1);
});