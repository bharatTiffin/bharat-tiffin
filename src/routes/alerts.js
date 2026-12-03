// Customers who want to hear about new tiffin services near them. No account needed.
const router = require('express').Router();
const { Subscriber } = require('../models');
const { wrap, text, number } = require('../utils/http');

// About 100 metres: close enough to find "nearby", without keeping anyone's exact door.
const rough = (value) => Math.round(value * 1000) / 1000;

router.put('/', wrap(async (req, res) => {
  const pushToken = text(req.body.pushToken, 'pushToken');
  const coordinates = [
    rough(number(req.body.longitude, 'longitude', { min: -180, max: 180 })),
    rough(number(req.body.latitude, 'latitude', { min: -90, max: 90 })),
  ];
  await Subscriber.updateOne({ pushToken }, { location: { type: 'Point', coordinates } }, { upsert: true });
  res.json({ success: true });
}));

router.delete('/', wrap(async (req, res) => {
  await Subscriber.deleteOne({ pushToken: text(req.body.pushToken, 'pushToken') });
  res.json({ success: true });
}));

module.exports = router;
