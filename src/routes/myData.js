// "Delete my data" for people without an account: their ratings, visits and alert details.
const router = require('express').Router();
const { Event, Rating, Report, Subscriber } = require('../models');
const { wrap, text } = require('../utils/http');
const { refreshRating } = require('../services/reviews');

router.delete('/', wrap(async (req, res) => {
  const visitor = `g:${text(req.body.visitorId, 'visitorId', { max: 80 })}`;
  const pushToken = text(req.body.pushToken, 'pushToken', { required: false });
  const rated = await Rating.find({ visitor }).distinct('provider');
  await Promise.all([
    Rating.deleteMany({ visitor }),
    Event.deleteMany({ visitor }),
    Report.deleteMany({ visitor }),
    pushToken ? Subscriber.deleteOne({ pushToken }) : null,
  ]);
  for (const providerId of rated) await refreshRating(providerId);
  res.json({ success: true });
}));

module.exports = router;
