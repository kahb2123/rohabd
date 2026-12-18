require('dotenv').config();
const app = require('./app');
const { startMediaCleanup } = require('./jobs/mediaCleanup');

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Rohab backend running on http://localhost:${PORT}`);
  startMediaCleanup();
});