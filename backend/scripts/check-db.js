// Quick connectivity + schema check. Run: node scripts/check-db.js
require('dotenv').config();
const mysql = require('mysql2/promise');

(async () => {
  try {
    const conn = await mysql.createConnection({
      host: process.env.DB_HOST || '127.0.0.1',
      port: process.env.DB_PORT || 3306,
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
    });
    console.log('MySQL connection OK');
    await conn.query(`CREATE DATABASE IF NOT EXISTS \`${process.env.DB_NAME || 'rohab_db'}\``);
    await conn.end();
    console.log('Database reachable. Run: npm run setup');
  } catch (e) {
    console.error('DB check failed:', e.code || e.message);
    console.error('Ensure MySQL is running and .env credentials are correct.');
    process.exit(1);
  }
})();