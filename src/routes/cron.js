// Called by UptimeRobot. Sends "expires tomorrow" and "plan expired" once each, 9:00-21:00 IST.
// Credits are not erased: expired credits simply cannot be used.
const router = require('express').Router();
const crypto = require('crypto');
const { Membership } = require('../models');
const { fail, wrap } = require('../utils/http');
const { DAY_MS, startOfDayIST, istHour } = require('../utils/ist');
const { notify } = require('../utils/push');

router.get('/expiry-notices', wrap(async (req, res) => {
  const secret = Buffer.from(process.env.CRON_SECRET || '');
  const given = Buffer.from(String(req.header('x-cron-key') || req.query.key || ''));
  if (!secret.length || secret.length !== given.length || !crypto.timingSafeEqual(secret, given)) fail(401, 'Unauthorized');
  const result = { reminders: 0, expired: 0 };
  if (istHour() < 9 || istHour() >= 21) return res.json({ success: true, deferred: true, ...result });
  const today = startOfDayIST().getTime();
  const jobs = [
    ['reminders', 'reminderSentFor', today + DAY_MS, today + 2 * DAY_MS, 'Meal plan expires tomorrow', 'Use your remaining meals or renew your plan.'],
    ['expired', 'expiredNoticeSentFor', today - 3 * DAY_MS, today, 'Meal plan expired', 'Renew your plan to continue.'],
  ];
  for (const [name, marker, from, to, title, body] of jobs) {
    const due = await Membership.find({ expiryDate: { $gte: new Date(from), $lt: new Date(to) }, $expr: { $ne: [`$${marker}`, '$expiryDate'] } })
      .populate('customer', 'pushToken')
      .limit(300);
    for (const m of due) {
      await Membership.updateOne({ _id: m._id }, { [marker]: m.expiryDate });
      if (await notify(m.customer?.pushToken, title, body, { type: name })) result[name] += 1;
    }
  }
  return res.json({ success: true, ...result });
}));

module.exports = router;
