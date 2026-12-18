/**
 * Content seed: FAQs (public) + sample PENDING reviews (not public until approved).
 * Idempotent via business_settings.content_seeded marker.
 * Run: node database/content-seed.js
 */
require('dotenv').config();
const mysql = require('mysql2/promise');

async function main() {
  const pool = mysql.createPool({
    host: process.env.DB_HOST || '127.0.0.1',
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'rohab_db',
  });

  const [m] = await pool.query("SELECT setting_value FROM business_settings WHERE setting_key='content_seeded'");
  if (m[0] && m[0].setting_value === '1') { console.log('Content already seeded.'); await pool.end(); return; }

  const faqs = [
    ['What types of events do you provide services for?', 'We provide services for weddings, engagements, birthdays, graduations, anniversaries, corporate events, traditional celebrations and other occasions in Addis Ababa, Ethiopia.', 1],
    ['How can I book Rohab Decor & Event?', 'Click "Book an Event", fill in your customer and event details, select the services you need, and submit. You will receive a unique booking reference to track your request.', 2],
    ['Can I request customized wedding decoration?', 'Yes. You can describe your preferred decoration style and special requirements in the booking form, and our team will prepare a tailored quotation.', 3],
    ['Do you provide sound system services?', 'Yes. We provide professional sound systems, microphones and audio setup for different types of celebrations.', 4],
    ['Can I request multiple services for one event?', 'Yes. You can select multiple services such as decoration, sound system and celebration entertainment in a single booking.', 5],
    ['How do I receive a quotation?', 'After you submit your booking, our team reviews your request and prepares a quotation. The booking status will update to "Quotation Sent" once it is ready.', 6],
    ['Can I track my booking?', 'Yes. Use the "Track Booking" page with your booking reference and phone number to view the current status and progress timeline.', 7],
    ['Where is your office located?', 'Beza Building, 2nd Floor, Room 206, directly across from Bole Medhanialem, Addis Ababa, Ethiopia.', 8],
  ];
  for (const [q, a, o] of faqs) {
    const [ex] = await pool.query('SELECT id FROM faqs WHERE question=?', [q]);
    if (!ex[0]) await pool.query('INSERT INTO faqs (question, answer, sort_order, is_active) VALUES (?,?,?,1)', [q, a, o]);
  }

  // Sample reviews kept PENDING (is_approved=0) so they are NOT shown publicly until an admin approves.
  const samples = [
    ['Sample Reviewer A', 'Wedding', 5, 'This is a sample review for testing the review management module. Approve or replace it with a genuine customer review.'],
    ['Sample Reviewer B', 'Corporate Event', 5, 'This is a sample review for testing. It stays hidden from the public website until approved by an administrator.'],
  ];
  for (const [n, t, r, txt] of samples) {
    const [ex] = await pool.query('SELECT id FROM reviews WHERE customer_name=?', [n]);
    if (!ex[0]) await pool.query(
      'INSERT INTO reviews (customer_name, event_type, rating, review_text, is_approved, is_published) VALUES (?,?,?,?,0,1)',
      [n, t, r, txt]
    );
  }

  await pool.query("INSERT INTO business_settings (setting_key, setting_value) VALUES ('content_seeded','1') ON DUPLICATE KEY UPDATE setting_value='1'");
  console.log('Content seeded: FAQs + pending sample reviews.');
  await pool.end();
}
main().catch((e) => { console.error(e.message); process.exit(1); });