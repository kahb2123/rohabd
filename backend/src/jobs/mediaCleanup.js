const pool = require('../config/db');
const fs = require('fs');
const path = require('path');
const cron = require('node-cron');

let running = false;

async function cleanupExpiredMedia() {
  if (running) return { skipped: true };
  running = true;
  const results = { checked: 0, deleted: 0, failed: 0, errors: [] };
  try {
    // Find active media whose expiration has passed
    const [expired] = await pool.query(
      `SELECT id, storage_path, thumbnail_path FROM event_progress_media
       WHERE deletion_status='active' AND expires_at <= NOW()`
    );
    results.checked = expired.length;

    for (const m of expired) {
      try {
        await pool.query(
          `INSERT INTO media_retention_logs (media_id, deletion_attempted_at, deletion_status) VALUES (?, NOW(), 'attempted')`,
          [m.id]
        );
        let fileError = null;
        // Delete actual file
        const fp = path.resolve(m.storage_path);
        if (fs.existsSync(fp)) {
          try { fs.unlinkSync(fp); } catch (e) { fileError = e.message; }
        }
        // Delete thumbnail if present
        if (m.thumbnail_path) {
          const tp = path.resolve(m.thumbnail_path);
          if (fs.existsSync(tp)) {
            try { fs.unlinkSync(tp); } catch (e) { fileError = fileError || e.message; }
          }
        }
        if (fileError) throw new Error(fileError);

        // Mark record deleted (retain row for audit) and log success
        await pool.query(`UPDATE event_progress_media SET deletion_status='deleted' WHERE id=?`, [m.id]);
        await pool.query(
          `UPDATE media_retention_logs SET deletion_completed_at=NOW(), deletion_status='completed' WHERE media_id=? ORDER BY id DESC LIMIT 1`,
          [m.id]
        );
        results.deleted++;
      } catch (e) {
        results.failed++;
        results.errors.push({ media_id: m.id, error: e.message });
        try {
          await pool.query(
            `UPDATE media_retention_logs SET deletion_status='failed', error_message=? WHERE media_id=? ORDER BY id DESC LIMIT 1`,
            [e.message, m.id]
          );
        } catch (logErr) {}
      }
    }

    // Retry previously failed deletions (records still active but file missing OR prior failure)
    const [failedRows] = await pool.query(
      `SELECT DISTINCT m.id, m.storage_path, m.thumbnail_path FROM event_progress_media m
       JOIN media_retention_logs l ON l.media_id=m.id
       WHERE m.deletion_status='active' AND l.deletion_status='failed'`
    );
    for (const m of failedRows) {
      try {
        const fp = path.resolve(m.storage_path);
        if (fs.existsSync(fp)) { try { fs.unlinkSync(fp); } catch (e) {} }
        if (m.thumbnail_path) {
          const tp = path.resolve(m.thumbnail_path);
          if (fs.existsSync(tp)) { try { fs.unlinkSync(tp); } catch (e) {} }
        }
        await pool.query(`UPDATE event_progress_media SET deletion_status='deleted' WHERE id=?`, [m.id]);
        await pool.query(
          `UPDATE media_retention_logs SET deletion_completed_at=NOW(), deletion_status='completed', error_message=NULL WHERE media_id=? ORDER BY id DESC LIMIT 1`,
          [m.id]
        );
        results.deleted++;
      } catch (e) {
        results.failed++;
      }
    }
  } catch (e) {
    results.errors.push({ global: e.message });
  } finally {
    running = false;
  }
  console.log(`[media-cleanup] ${new Date().toISOString()}`, results);
  return results;
}

function startMediaCleanup() {
  // Run daily at 2:00 AM server time
  cron.schedule('0 2 * * *', () => { cleanupExpiredMedia(); });
  // Also run once shortly after startup
  setTimeout(() => cleanupExpiredMedia(), 10000);
  console.log('[media-cleanup] Scheduler started (daily at 02:00)');
}

module.exports = { startMediaCleanup, cleanupExpiredMedia };