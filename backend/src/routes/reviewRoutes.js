const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const c = require('../controllers/reviewController');
const { authenticate, requirePermission } = require('../middleware/auth');

const dir = path.join(process.env.UPLOAD_DIR || 'storage/uploads', 'reviews');
fs.mkdirSync(dir, { recursive: true });
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, dir),
  filename: (req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${path.extname(file.originalname).toLowerCase()}`),
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

const router = express.Router();
router.get('/public', c.listPublic);
router.get('/public/:id/photo', c.servePhoto);
router.post('/public', upload.single('photo'), c.submitPublic);
router.get('/', authenticate, c.listAll);
router.post('/', authenticate, requirePermission('reviews.manage'), upload.single('photo'), c.create);
router.put('/:id', authenticate, requirePermission('reviews.manage'), upload.single('photo'), c.update);
router.delete('/:id', authenticate, requirePermission('reviews.manage'), c.remove);
module.exports = router;