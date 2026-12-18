const p = require('./src/config/db');
const bcrypt = require('bcryptjs');
(async () => {
  const hash = await bcrypt.hash('TempPass123', 10);
  await p.query("INSERT INTO users (full_name, email, phone, password_hash, role_id, staff_id, must_change_password) VALUES (?, ?, ?, ?, ?, NULL, 1)", ['Test Staff', 'teststaff@rohab.com', '+251911000099', hash, 3]);
  console.log('Created test staff with must_change_password=1');
  process.exit(0);
})();
