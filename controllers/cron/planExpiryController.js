const crypto = require('crypto');
const { connectToStateDB } = require('../../config/database');
const CreditSchema = require('../../models/stateSpecific/Credit');
const UserSchema = require('../../models/stateSpecific/User');
const { startOfTodayIST, istHour, DAY_MS } = require('../../utils/planExpiry');
const { sendPushBatch } = require('../../utils/pushNotifications');

// Only Karnataka for now. To add states later: PLAN_EXPIRY_STATES="Karnataka,Tamil Nadu"
const STATES = (process.env.PLAN_EXPIRY_STATES || 'Karnataka')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const MAX_PER_STEP = 300;       // keeps one run well inside the serverless time limit; leftovers go next run
const WRITE_PARALLEL = 25;
const NOTIFY_EXPIRED_WITHIN_DAYS = 3; // don't push "plan expired" for plans that ended longer ago than this
const NOTIFY_FROM_HOUR = 9;    // IST - no push notifications in the middle of the night
const NOTIFY_TO_HOUR = 21;      // IST (exclusive)

let running = false;

const hasCreditsFilter = {
  $or: [
    { availableCredits: { $gt: 0 } },
    { creditBalances: { $elemMatch: { remaining: { $gt: 0 } } } },
  ],
};

const keyIsValid = (provided) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || !provided) return false;
  const a = Buffer.from(String(provided));
  const b = Buffer.from(secret);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

const totalCreditsLeft = (credit) =>
  credit.creditBalances && credit.creditBalances.length
    ? credit.creditBalances.reduce((sum, b) => sum + (b.remaining || 0), 0)
    : credit.availableCredits || 0;

const loadTokens = async (User, userIds) => {
  const users = await User.find({ _id: { $in: userIds } }).select('fcmToken').lean();
  return new Map(users.map((u) => [String(u._id), u.fcmToken]));
};

const processState = async (stateName, { dryRun, now }) => {
  const db = await connectToStateDB(stateName);
  const Credit = db.models.Credit || db.model('Credit', CreditSchema);
  const User = db.models.User || db.model('User', UserSchema);

  const todayStart = startOfTodayIST(now);
  const staleBefore = new Date(todayStart.getTime() - NOTIFY_EXPIRED_WITHIN_DAYS * DAY_MS);
  const canNotifyNow = istHour(now) >= NOTIFY_FROM_HOUR && istHour(now) < NOTIFY_TO_HOUR;
  const result = { zeroed: 0, expiredNotified: 0, remindersSent: 0, notificationsDeferred: false };

  // ---- STEP 1: zero the credits of every plan whose expiry day is over ----------------
  const expired = await Credit.find({
    mealPlanExpiryDate: { $lt: todayStart },
    ...hasCreditsFilter,
  })
    .select('user tenantId mealPlan mealPlanExpiryDate availableCredits creditBalances')
    .limit(MAX_PER_STEP)
    .lean();

  if (dryRun) {
    result.wouldZero = expired.length;
  } else if (expired.length) {
    // Audit trail first, so a wrongly-zeroed student can be restored by hand.
    await db.collection('credit_expiry_audit').insertMany(
      expired.map((c) => ({
        creditId: c._id,
        user: c.user,
        tenantId: c.tenantId,
        mealPlan: c.mealPlan,
        expiredOn: c.mealPlanExpiryDate,
        previousAvailableCredits: c.availableCredits,
        previousCreditBalances: c.creditBalances,
        zeroedAt: now,
      }))
    );

    for (let i = 0; i < expired.length; i += WRITE_PARALLEL) {
      const group = expired.slice(i, i + WRITE_PARALLEL);
      const outcomes = await Promise.all(
        group.map((c) => {
          const set = { availableCredits: 0 };
          // Only tell students whose plan expired recently; long-expired ones are zeroed silently.
          if (c.mealPlanExpiryDate >= staleBefore) {
            set.expiryNotifyPending = c.mealPlanExpiryDate;
          }
          if (c.creditBalances && c.creditBalances.length) {
            set['creditBalances.$[].remaining'] = 0;
          }
          // Filtering on the expiry date means: if the student renewed a moment ago, do nothing.
          return Credit.updateOne(
            { _id: c._id, mealPlanExpiryDate: c.mealPlanExpiryDate },
            { $set: set }
          );
        })
      );
      result.zeroed += outcomes.reduce((n, r) => n + (r.modifiedCount || 0), 0);
    }
  }
  // NOTE: loyaltyPoints and inrBalance are intentionally left untouched.

  // ---- STEP 2: send "plan expired" push for credits zeroed above (daytime only) ----------
  if (!canNotifyNow) {
    result.notificationsDeferred = true;
  } else if (dryRun) {
    result.wouldNotifyExpired = await Credit.countDocuments({ expiryNotifyPending: { $ne: null } });
  } else {
    const pending = await Credit.find({ expiryNotifyPending: { $ne: null } })
      .select('user')
      .limit(MAX_PER_STEP)
      .lean();
    if (pending.length) {
      const tokens = await loadTokens(User, pending.map((c) => c.user));
      const push = await sendPushBatch(
        pending.map((c) => ({
          token: tokens.get(String(c.user)),
          title: 'Meal plan expired',
          body: 'Your meal plan validity is over and the remaining credits have expired. Renew your plan to continue.',
          data: { type: 'plan_expired' },
        }))
      );
      await Credit.updateMany(
        { _id: { $in: pending.map((c) => c._id) } },
        [{ $set: { expiryNotifiedFor: '$expiryNotifyPending', expiryNotifyPending: null } }]
      );
      result.expiredNotified = push.sent;
    }
  }

  // ---- STEP 3: "expires tomorrow" reminder (daytime only) -----------------------------
  if (canNotifyNow) {
    const tomorrowStart = new Date(todayStart.getTime() + DAY_MS);
    const dayAfterStart = new Date(todayStart.getTime() + 2 * DAY_MS);
    const reminderFilter = {
      mealPlanExpiryDate: { $gte: tomorrowStart, $lt: dayAfterStart },
      ...hasCreditsFilter,
      $expr: { $ne: ['$expiryReminderSentFor', '$mealPlanExpiryDate'] },
    };

    if (dryRun) {
      result.wouldRemind = await Credit.countDocuments(reminderFilter);
    } else {
      const due = await Credit.find(reminderFilter)
        .select('user availableCredits creditBalances')
        .limit(MAX_PER_STEP)
        .lean();
      if (due.length) {
        const tokens = await loadTokens(User, due.map((c) => c.user));
        const push = await sendPushBatch(
          due.map((c) => ({
            token: tokens.get(String(c.user)),
            title: 'Meal plan expires tomorrow',
            body: `Your meal plan expires tomorrow. You have ${totalCreditsLeft(c)} credits left - use them before they expire, or renew your plan.`,
            data: { type: 'plan_expiring' },
          }))
        );
        await Credit.updateMany(
          { _id: { $in: due.map((c) => c._id) } },
          [{ $set: { expiryReminderSentFor: '$mealPlanExpiryDate' } }]
        );
        result.remindersSent = push.sent;
      }
    }
  }

  return result;
};

// GET /api/cron/expire-plans?key=<CRON_SECRET>[&dryRun=1]
const runPlanExpiry = async (req, res) => {
  if (!process.env.CRON_SECRET) {
    return res.status(503).json({ success: false, message: 'CRON_SECRET is not configured' });
  }
  if (!keyIsValid(req.query.key || req.header('x-cron-key'))) {
    return res.status(401).json({ success: false, message: 'Unauthorized' });
  }
  if (running) {
    return res.status(200).json({ success: true, skipped: 'previous run still in progress' });
  }

  running = true;
  const dryRun = req.query.dryRun === '1';
  const now = new Date();
  const summary = {};

  try {
    for (const stateName of STATES) {
      try {
        summary[stateName] = await processState(stateName, { dryRun, now });
      } catch (err) {
        console.error(`❌ Plan expiry failed for ${stateName}:`, err);
        summary[stateName] = { error: err.message };
      }
    }
    console.log('✅ Plan expiry run', dryRun ? '(dry run)' : '', JSON.stringify(summary));
    return res.status(200).json({ success: true, dryRun, ranAt: now.toISOString(), summary });
  } finally {
    running = false;
  }
};

module.exports = { runPlanExpiry };
