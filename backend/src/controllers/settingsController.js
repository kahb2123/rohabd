const pool = require('../config/db');
const { asyncHandler } = require('../utils/helpers');
const { ok } = require('../utils/respond');
const { ApiError } = require('../utils/ApiError');

// Public: get settings safe for public site
const publicSettings = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT setting_key, setting_value FROM business_settings');
  const map = {};
  rows.forEach((r) => { map[r.setting_key] = r.setting_value; });
  ok(res, map);
});

const getAll = asyncHandler(async (req, res) => {
  const [rows] = await pool.query('SELECT setting_key, setting_value FROM business_settings');
  const map = {};
  rows.forEach((r) => { map[r.setting_key] = r.setting_value; });
  ok(res, map);
});

const update = asyncHandler(async (req, res) => {
  const entries = Object.entries(req.body);
  for (const [k, v] of entries) {
    await pool.query(
      'INSERT INTO business_settings (setting_key, setting_value) VALUES (?,?) ON DUPLICATE KEY UPDATE setting_value=?',
      [k, v, v]
    );
  }
  ok(res, null, 'Settings updated');
});

module.exports = { publicSettings, getAll, update };