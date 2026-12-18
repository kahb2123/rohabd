const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const c = require('../controllers/galleryController');
const { authenticate, requirePermission } = require('../middleware/auth');

const dir = path.join(process.env.UPLOAD_DIR || 'storage/uploads', 'gallery');
fs.mkdirSync(dir, { recursive: true });
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, dir),
  filename: (req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${path.extname(file.originalname).toLowerCase()}`),
});
const upload = multer({ storage, limits: { fileSize: 200 * 1024 * 1024 } });

const router = express.Router();
router.get('/public', c.listPublic);
router.get('/public/:id', c.servePublic);
router.get('/public/:id/thumb', c.serveThumb);
router.get('/categories', c.listCategories);
router.get('/', authenticate, c.listAll);
router.post('/categories', authenticate, requirePermission('gallery.manage'), c.createCategory);
router.post('/external', authenticate, requirePermission('gallery.manage'), c.createExternal);
router.post('/', authenticate, requirePermission('gallery.manage'), upload.array('files', 20), c.create);
router.post('/:id/thumb', authenticate, requirePermission('gallery.manage'), upload.single('thumb'), c.uploadThumb);
router.put('/:id', authenticate, requirePermission('gallery.manage'), c.update);
router.delete('/:id', authenticate, requirePermission('gallery.manage'), c.remove);
module.exports = router;