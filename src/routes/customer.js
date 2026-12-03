// Logged-in customer: buying a mess plan, balance, QR scan, history, opt-out.
const router = require('express').Router();
const { Provider, MealPlan, Membership, Order, Redemption, OptOut, User } = require('../models');
const { customerOnly } = require('../middleware/auth');
const { fail, wrap, text, number, objectId } = require('../utils/http');
const { DAY_MS, startOfDayIST, dateKeyIST } = require('../utils/ist');
const membership = require('../services/membership');
const { parseQr, checkCode } = require('../services/qr');
const { notify } = require('../utils/push');

const notifyOwner = async (provider, title, body, type) => {
  const owner = await User.findById(provider.owner).select('pushToken');
  await notify(owner?.pushToken, title, body, { type });
};

router.use(customerOnly);

router.get('/memberships', wrap(async (req, res) => {
  const rows = await Membership.find({ customer: req.user._id }).populate('provider', 'businessName phone address');
  res.json({ success: true, memberships: rows.map(membership.view) });
}));

// Payment happens outside the app (UPI or cash). The owner approves the order.
router.post('/orders', wrap(async (req, res) => {
  const plan = await MealPlan.findOne({ _id: objectId(req.body.planId, 'plan'), isActive: true, isDeleted: false });
  if (!plan) fail(404, 'This plan is not available');
  const provider = await Provider.findById(plan.provider);
  if (!provider || provider.kind !== 'mess') fail(404, 'This mess is not available');
  const filter = { provider: provider._id, customer: req.user._id };
  if (await Order.exists({ ...filter, plan: plan._id, status: 'pending' })) fail(409, 'You already have a pending order for this plan');
  const points = req.body.pointsToUse ? number(req.body.pointsToUse, 'pointsToUse', { integer: true }) : 0;
  if (points) {
    const member = await Membership.findOne(filter);
    if (!member || member.loyaltyPoints < points) fail(400, 'Not enough loyalty points');
    if (points * membership.POINT_TO_RUPEE > plan.price) fail(400, 'Too many points for this plan');
  }
  // The server works out the amount; the app cannot send its own price.
  const order = await Order.create({ ...filter, plan: plan._id, planName: plan.name, price: plan.price, pointsUsed: points, amount: plan.price - points * membership.POINT_TO_RUPEE });
  await notifyOwner(provider, 'New order', `${req.user.name} ordered ${plan.name}`, 'order_created');
  res.status(201).json({ success: true, order, upiId: provider.upiId || null });
}));

router.get('/orders', wrap(async (req, res) => {
  res.json({ success: true, orders: await Order.find({ customer: req.user._id }).populate('provider', 'businessName').sort('-createdAt').limit(100) });
}));

// Checks shared by scan and redeem, so blocking a customer really blocks them.
const openQr = async (req) => {
  const { providerId, code } = parseQr(req.body.qr);
  const provider = await Provider.findById(providerId);
  if (!provider || provider.kind !== 'mess') fail(404, 'Mess not found', 'QR_INVALID');
  checkCode(provider, code);
  const member = await Membership.findOne({ provider: provider._id, customer: req.user._id });
  if (!member) fail(403, 'You do not have a plan at this mess', 'NO_PLAN');
  if (!member.scannerActive) fail(403, 'Your QR scanner has been turned off by the mess owner', 'QR_SCANNER_INACTIVE');
  if (member.planType !== 'Dine In') fail(400, 'QR scanning is only for Dine In plans', 'NOT_DINE_IN');
  if (membership.isExpired(member)) fail(403, 'Your meal plan has expired. Please renew to continue.', 'PLAN_EXPIRED');
  return { provider, member };
};

router.post('/qr/scan', wrap(async (req, res) => {
  const { provider, member } = await openQr(req);
  if (!member.balances.some((b) => b.remaining > 0)) fail(400, 'You have no meal credits left', 'NO_CREDITS');
  res.json({ success: true, mess: provider.businessName, planName: member.planName, options: membership.view(member).balances });
}));

router.post('/qr/redeem', wrap(async (req, res) => {
  const requestId = text(req.body.requestId, 'requestId', { max: 80 });
  const wanted = text(req.body.mealType, 'mealType', { max: 40 }).toLowerCase();
  const previous = await Redemption.findOne({ customer: req.user._id, requestId });
  if (previous?.status === 'redeemed') return res.json({ success: true, repeated: true, redemption: previous });

  const { provider, member } = await openQr(req);
  const entry = member.balances.find((b) => b.mealType.toLowerCase() === wanted);
  if (!entry) fail(400, 'This meal is not in your plan');
  const points = member.allowancePoints.find((p) => p.mealType.toLowerCase() === wanted)?.points || 0;

  let redemption;
  try {
    redemption = await Redemption.create({ provider: provider._id, customer: req.user._id, membership: member._id, mealType: entry.mealType, requestId });
  } catch (error) {
    if (error.code === 11000) fail(409, 'This meal is already being processed', 'IN_PROGRESS');
    throw error;
  }

  // One database operation checks and deducts, so a credit can never be used twice.
  const updated = await Membership.findOneAndUpdate(
    { _id: member._id, scannerActive: true, expiryDate: { $gte: startOfDayIST() }, balances: { $elemMatch: { mealType: entry.mealType, remaining: { $gt: 0 } } } },
    { $inc: { 'balances.$.remaining': -1, loyaltyPoints: points, __v: 1 } },
    { new: true },
  );
  if (!updated) {
    await redemption.deleteOne();
    fail(400, `No credits left for ${entry.mealType}`, 'NO_CREDITS');
  }
  const remaining = updated.balances.find((b) => b.mealType === entry.mealType).remaining;
  redemption.set({ status: 'redeemed', remainingAfter: remaining, pointsEarned: points });
  await redemption.save();
  await membership.log(updated, 'qr_meal', { mealType: entry.mealType, remaining, points });
  await notify(req.user.pushToken, 'Meal redeemed', `${entry.mealType}: ${remaining} left`, { type: 'meal_redeemed' });
  await notifyOwner(provider, 'Meal redeemed', `${req.user.name} took 1 ${entry.mealType}`, 'meal_redeemed');
  return res.json({ success: true, redemption, loyaltyPoints: updated.loyaltyPoints });
}));

router.get('/meals', wrap(async (req, res) => {
  const filter = { customer: req.user._id, status: 'redeemed' };
  const range = req.query.filter || 'today';
  if (range !== 'all') {
    const days = { today: 1, week: 7, month: 30 }[range];
    if (!days) fail(400, 'filter must be today, week, month or all');
    filter.createdAt = { $gte: new Date(startOfDayIST().getTime() - (days - 1) * DAY_MS) };
  }
  res.json({ success: true, redemptions: await Redemption.find(filter).populate('provider', 'businessName').sort('-createdAt').limit(500) });
}));

// Skip tomorrow's meals. Sending an empty list cancels the opt-out.
router.post('/optout', wrap(async (req, res) => {
  const provider = await Provider.findById(objectId(req.body.providerId, 'provider'));
  if (!provider || !(await Membership.exists({ provider: provider._id, customer: req.user._id }))) fail(404, 'You do not have a plan at this mess');
  if (!Array.isArray(req.body.mealTypes) || req.body.mealTypes.length > 10) fail(400, 'mealTypes must be a list');
  const mealTypes = req.body.mealTypes.map((m) => text(m, 'meal type', { max: 40 }));
  const date = dateKeyIST(new Date(Date.now() + DAY_MS));
  const filter = { provider: provider._id, customer: req.user._id, date };
  if (mealTypes.length) await OptOut.updateOne(filter, { mealTypes }, { upsert: true });
  else await OptOut.deleteOne(filter);
  const message = mealTypes.length ? `${req.user.name} skips ${mealTypes.join(', ')} on ${date}` : `${req.user.name} cancelled the opt-out for ${date}`;
  await notifyOwner(provider, 'Meal opt-out', message, 'meal_opt_out');
  res.json({ success: true, date, mealTypes });
}));

module.exports = router;
