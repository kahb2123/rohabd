// One-shot setup: migrate + seed
const { execSync } = require('child_process');
try {
  execSync('node database/migrate.js', { stdio: 'inherit' });
  execSync('node database/seed.js', { stdio: 'inherit' });
  console.log('\nSetup complete. You can now start the backend with: npm start');
} catch (e) {
  process.exit(1);
}