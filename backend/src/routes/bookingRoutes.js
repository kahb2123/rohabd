const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const c = require('../controllers/bookingController');
const { authenticate, requirePermission } = require('../middleware/auth');

const refDir = path.join(process.env.UPLOAD_DIR || 'storage/uploads', 'booking-ref');
fs.mkdirSync(refDir, { recursive: true });
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, refDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `ref-${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

const router = express.Router();
router.post('/submit', upload.single('reference_image'), c.submitPublic);
router.post('/track', c.track);
router.post('/staff', authenticate, requirePermission('bookings.create'), c.submitStaff);
router.get('/', authenticate, requirePermission('bookings.manage'), c.list);
router.get('/:id', authenticate, requirePermission('bookings.manage'), c.getOne);
router.put('/:id/status', authenticate, requirePermission('bookings.manage'), c.updateStatus);
router.delete('/:id', authenticate, requirePermission('bookings.manage'), c.remove);
module.exports = router;