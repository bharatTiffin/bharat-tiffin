const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const dns = require('dns');
const mongoose = require('mongoose');
const app = require('./app');

dns.setServers(['8.8.8.8', '1.1.1.1']); // reliable MongoDB SRV lookup on local networks

(async () => {
  for (const key of ['BASE_MONGO_URI', 'JWT_SECRET']) {
    if (!process.env[key]) throw new Error(`${key} is missing in .env`);
  }
  await mongoose.connect(process.env.BASE_MONGO_URI);
  const port = process.env.PORT || 5173;
  app.listen(port, () => console.log(`API ready on port ${port} (database: ${mongoose.connection.name})`));
})().catch((error) => {
  console.error('Could not start:', error.message);
  process.exit(1);
});
