// Entry point on Vercel. On your own computer use `npm start` (src/server.js).
require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');
const app = require('./src/app');

let connecting = null;
// One database connection, shared by the requests a running instance serves.
const connect = () => {
  if (!connecting) {
    connecting = mongoose.connect(process.env.BASE_MONGO_URI, { serverSelectionTimeoutMS: 8000 })
      .catch((error) => {
        connecting = null;
        throw error;
      });
  }
  return connecting;
};


module.exports = async (req, res) => {
  try {
    const missing = ['BASE_MONGO_URI', 'JWT_SECRET'].filter((key) => !process.env[key]);
    if (missing.length) throw new Error(`Add ${missing.join(' and ')} in the Vercel project settings`);
    await connect();
  } catch (error) {
    console.error('Could not start:', error.message);
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({ success: false, message: 'The server is not set up yet. See the Vercel logs.' }));
  }
  return app(req, res);
};
