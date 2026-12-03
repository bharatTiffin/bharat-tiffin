const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json({ limit: '200kb' }));

app.get('/', (req, res) => res.json({ success: true, name: 'Bharat Tiffin API' }));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/providers', require('./routes/providers'));
app.use('/api/alerts', require('./routes/alerts'));
app.use('/api/my-data', require('./routes/myData'));
app.use('/api/listing', require('./routes/listing'));
app.use('/api/mess', require('./routes/mess'));
app.use('/api/customer', require('./routes/customer'));
app.use('/api/cron', require('./routes/cron'));

app.use((req, res) => res.status(404).json({ success: false, message: 'Not found' }));

app.use((error, req, res, next) => {
  if (error.code === 11000) return res.status(409).json({ success: false, message: 'This already exists' });
  const status = error.status || (error.name === 'MulterError' ? 400 : 500);
  if (status === 500) console.error(error);
  return res.status(status).json({
    success: false,
    message: status === 500 ? 'Something went wrong' : error.message,
    errorCode: error.status ? error.code : undefined,
  });
});

module.exports = app;
