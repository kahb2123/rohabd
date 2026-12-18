const path = require('path');
const fs = require('fs');

const UPLOAD_ROOT = path.resolve(process.env.UPLOAD_DIR || 'storage/uploads');
const PROGRESS_DIR = path.join(UPLOAD_ROOT, 'progress');
const THUMB_DIR = path.join(UPLOAD_ROOT, 'thumbnails');

function ensureDirs() {
  for (const d of [UPLOAD_ROOT, PROGRESS_DIR, THUMB_DIR]) {
    fs.mkdirSync(d, { recursive: true });
  }
}

const ALLOWED = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
};

function validateFileType(file) {
  if (!file || !ALLOWED[file.mimetype]) return false;
  const ext = path.extname(file.originalname || '').toLowerCase();
  const expected = ALLOWED[file.mimetype];
  // Accept expected ext or common variants
  if (ext && ext !== expected && !(expected === '.jpg' && ext === '.jpeg')) return false;
  return true;
}

module.exports = { UPLOAD_ROOT, PROGRESS_DIR, THUMB_DIR, ensureDirs, ALLOWED, validateFileType };