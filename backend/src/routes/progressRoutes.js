const express = require('express');
const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const c = require('../controllers/progressController');
const { uploadMedia } = require('../controllers/mediaUploadController');
const { authenticate, requirePermission } = require('../middleware/auth');
const { PROGRESS_DIR, ensureDirs } = require('../config/storage');

ensureDirs();
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, PROGRESS_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: parseInt(process.env.MAX_UPLOAD_MB || '50', 10) * 1024 * 1024, files: 10 },
});

const router = express.Router();
router.use(authenticate);

// Staff/manager: create text update
router.post('/updates', c.addUpdate);
// Upload media (multipart: files[] + fields)
router.post('/upload', upload.array('files', 10), uploadMedia);
// List updates (admin/manager/staff own)
router.get('/updates', c.listUpdates);
// Media of an update
router.get('/updates/:updateId/media', c.listMedia);
// Serve a media file (private)
router.get('/media/:mediaId', c.serveMedia);
// Staff edits own update status/notes (managers: any)
router.put('/updates/:id/own', c.updateOwn);
// Comment/flag
router.put('/updates/:id', requirePermission('progress.manage'), c.commentUpdate);
router.delete('/updates/:id', requirePermission('progress.manage'), c.removeUpdate);

// Manual cleanup trigger (admin only) - useful for testing retention
router.post('/cleanup/run', requirePermission('progress.manage'), async (req, res) => {
  const { cleanupExpiredMedia } = require('../jobs/mediaCleanup');
  const result = await cleanupExpiredMedia();
  res.json({ success: true, data: result });
});

module.exports = router;