/**
 * Gallery placeholder seed — downloads attractive, project-relevant event photos
 * into the gallery storage and registers them as approved public gallery items.
 * Admins can delete or replace these anytime from Gallery Management.
 * Idempotent via business_settings.gallery_seed marker.
 * Run: node database/gallery-seed.js
 */
require('dotenv').config();
const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
const https = require('https');

const OUT_DIR = path.join(process.env.UPLOAD_DIR || 'storage/uploads', 'gallery');
fs.mkdirSync(OUT_DIR, { recursive: true });

// [unsplash photo id, title, category name]
const ITEMS = [
  ['1519741497674-611481863552', 'Elegant Wedding Stage', 'Wedding Stage Decoration'],
  ['1465495976277-4387d4b0b4c6', 'Wedding Reception Decor', 'Weddings'],
  ['1511795409834-ef04bbd61622', 'Traditional Celebration Setup', 'Traditional Celebrations'],
  ['1530103862676-de8c9debad1d', 'Birthday Celebration Decor', 'Birthday Events'],
  ['1511578314322-379afb476865', 'Corporate Event Stage', 'Corporate Events'],
  ['1470229722913-7c0e2dbbafd3', 'Concert Sound System', 'Sound Systems'],
  ['1507504031003-b417219a0fde', 'Stage Lighting Setup', 'Lighting and Entertainment'],
  ['1519167758481-83f550bb49b3', 'Wedding Decoration Details', 'Weddings'],
  ['1478146896981-b80fe463b330', 'Floral Table Decoration', 'Wedding Stage Decoration'],
  ['1527529482837-4698179dc6ce', 'Event Lighting Effects', 'Lighting and Entertainment'],
  ['1492684223066-81342ee5ff30', 'Celebration Stage Design', 'Other Events'],
  ['1464366400600-7168b8af9bc3', 'Professional Audio Setup', 'Sound Systems'],
];

function downloadOnce(url, dest) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    https.get(url, (res) => {
      if (res.statusCode !== 200) { file.close(); fs.unlink(dest, () => {}); reject(new Error('HTTP ' + res.statusCode)); return; }
      res.pipe(file);
      file.on('finish', () => file.close(resolve));
    }).on('error', (e) => { fs.unlink(dest, () => {}); reject(e); });
  });
}
async function download(url, dest, tries = 4) {
  let last;
  for (let i = 0; i < tries; i++) {
    try { return await downloadOnce(url, dest); }
    catch (e) { last = e; await new Promise((r) => setTimeout(r, 800 * (i + 1))); }
  }
  throw last;
}

async function main() {
  const pool = mysql.createPool({
    host: process.env.DB_HOST || '127.0.0.1',
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'rohab_db',
  });

  const [m] = await pool.query("SELECT setting_value FROM business_settings WHERE setting_key='gallery_seed'");
  if (m[0] && m[0].setting_value === '1') { console.log('Gallery already seeded.'); await pool.end(); return; }

  const [cats] = await pool.query('SELECT id, name FROM gallery_categories');
  const catId = (n) => (cats.find((c) => c.name === n) || {}).id || null;

  let added = 0;
  for (const [id, title, cat] of ITEMS) {
    const filename = `sample-${id}.jpg`;
    const dest = path.join(OUT_DIR, filename);
    const rel = `/uploads/gallery/${filename}`;
    // Skip if a record already references this title
    const [ex] = await pool.query('SELECT id FROM gallery_images WHERE title=?', [title]);
    if (ex[0]) continue;
    try {
      if (!fs.existsSync(dest)) {
        await download(`https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1200&q=80`, dest);
      }
      await pool.query(
        `INSERT INTO gallery_images (category_id, title, file_path, media_type, mime_type, is_approved, sort_order)
         VALUES (?,?,?, 'image', 'image/jpeg', 1, ?)`,
        [catId(cat), title, rel, added]
      );
      added++;
    } catch (e) {
      console.log('skip', title, e.message);
    }
  }

  await pool.query("INSERT INTO business_settings (setting_key, setting_value) VALUES ('gallery_seed','1') ON DUPLICATE KEY UPDATE setting_value='1'");
  console.log(`Gallery seeded: ${added} sample images added. Admins can delete/replace them anytime.`);
  await pool.end();
}
main().catch((e) => { console.error(e.message); process.exit(1); });