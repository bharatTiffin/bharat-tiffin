// The mess QR changes every day (IST). The owner shows it from the app;
// a photo of it stops working the next day. "Reset" makes a new one at once.
const crypto = require('crypto');
const { dateKeyIST } = require('../utils/ist');
const { fail, objectId } = require('../utils/http');

const sign = (providerId, version, day) =>
  crypto
    .createHmac('sha256', process.env.QR_SECRET || `qr:${process.env.JWT_SECRET}`)
    .update(`${providerId}:${version}:${day}`)
    .digest('hex')
    .slice(0, 24);

const todayQr = (provider, now = new Date()) =>
  `BTQR.${provider._id}.${sign(provider._id, provider.qrVersion, dateKeyIST(now))}`;

const parseQr = (qr) => {
  const [tag, providerId, code] = typeof qr === 'string' ? qr.split('.') : [];
  if (tag !== 'BTQR' || !code) fail(400, 'This is not a Bharat Tiffin QR code', 'QR_INVALID');
  return { providerId: objectId(providerId, 'QR code'), code };
};

const checkCode = (provider, code) => {
  const expected = Buffer.from(sign(provider._id, provider.qrVersion, dateKeyIST()));
  const given = Buffer.from(code);
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) {
    fail(400, "This QR code is old. Please scan today's code at the mess.", 'QR_EXPIRED');
  }
};

module.exports = { todayQr, parseQr, checkCode };
