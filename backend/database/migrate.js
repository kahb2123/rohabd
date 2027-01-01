require('dotenv').config();
const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

async function main() {
  const { DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME } = process.env;
  const host = DB_HOST || '127.0.0.1';
  const isLocal = host === '127.0.0.1' || host === 'localhost';
  const sslOptions = isLocal ? {} : {
    ssl: {
      minVersion: 'TLSv1.2',
      rejectUnauthorized: true,
    },
  };
  const conn = await mysql.createConnection({
    host,
    port: Number(DB_PORT) || 3306,
    user: DB_USER || 'root',
    password: DB_PASSWORD || '',
    multipleStatements: true,
    ...sslOptions,
  });
  await conn.query(
    `CREATE DATABASE IF NOT EXISTS \`${DB_NAME || 'rohab_db'}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
  );
  console.log('Database ready:', DB_NAME || 'rohab_db');
  await conn.end();

  const pool = mysql.createPool({
    host,
    port: Number(DB_PORT) || 3306,
    user: DB_USER || 'root',
    password: DB_PASSWORD || '',
    database: DB_NAME || 'rohab_db',
    multipleStatements: true,
    ...sslOptions,
  });
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(schema);
  console.log('Schema applied successfully.');
  await pool.end();
}

main().catch((e) => {
  console.error('Migration failed:', e.message);
  process.exit(1);
});