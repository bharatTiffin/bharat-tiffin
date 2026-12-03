// Mess owner: plans, customers, credits, validity, renewal, QR, tiffin deductions.
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { User, MealPlan, Membership, Order, Redemption, OptOut, Ledger, PLAN_TYPES, PAYMENT_MODES } = require('../models');
const { messOnly } = require('../middleware/auth');
const { fail, wrap, text, number, phone, objectId } = require('../utils/http');
const { DAY_MS, startOfDayIST, dateKeyIST } = require('../utils/ist');
const membership = require('../services/membership');
const { todayQr } = require('../services/qr');
const { notify } = require('../utils/push');

router.use(messOnly);

const push = async (customerId, title, body, type) => {
  const user = await User.findById(customerId).select('pushToken');
  await notify(user?.pushToken, title, body, { type });
};

const list = (items, name, field, rules) => {
  if (!Array.isArray(items) || !items.length || items.length > 30) fail(400, `${name} needs at least one item`);
  const rows = items.map((i) => ({ mealType: text(i?.mealType, 'meal type', { max: 40 }), [field]: number(i?.[field], field, rules) }));
  if (new Set(rows.map((r) => r.mealType.toLowerCase())).size !== rows.length) fail(400, `${name} has the same meal type twice`);
  return rows;
};

const readPlan = (body) => {
  if (!PLAN_TYPES.includes(body.type)) fail(400, `type must be one of: ${PLAN_TYPES.join(', ')}`);
  const paymentMode = body.type === 'Tiffin System' && body.paymentMode ? body.paymentMode : 'CREDITS_ONLY';
  if (!PAYMENT_MODES.includes(paymentMode)) fail(400, 'Invalid paymentMode');
  const plan = {
    type: body.type,
    paymentMode,
    name: text(body.name, 'name', { max: 80 }),
    description: text(body.description, 'description', { required: false }) || '',
    price: number(body.price, 'price'),
    validity: number(body.validity, 'validity', { min: 1, max: 3650, integer: true }),
    credits: undefined,
    allowances: [],
    tiffinAllowances: [],
    allowancePoints: [],
  };
  if (body.type === 'Dine In') {
    plan.allowances = list(body.allowances, 'allowances', 'quantity', { min: 1, max: 5000, integer: true });
    if (body.allowancePoints?.length) plan.allowancePoints = list(body.allowancePoints, 'allowancePoints', 'points', { min: 0, max: 1000 });
  } else {
    if (body.type === 'Tiffin System') plan.tiffinAllowances = list(body.tiffinAllowances, 'tiffinAllowances', 'price', { min: 0 });
    if (paymentMode === 'CREDITS_ONLY') plan.credits = number(body.credits, 'credits', { min: 1, max: 10000, integer: true });
  }
  return plan;
};

const ownPlan = async (req, id) => {
  const plan = await MealPlan.findOne({ _id: objectId(id, 'plan'), provider: req.provider._id, isDeleted: false });
  if (!plan) fail(404, 'Meal plan not found');
  return plan;
};

const ownMember = async (req) => {
  const member = await Membership.findOne({ _id: objectId(req.params.id, 'customer'), provider: req.provider._id });
  if (!member) fail(404, 'Customer not found');
  return member;
};

const edit = async (req, action, mutate) => {
  const member = await ownMember(req);
  return membership.change({ _id: member._id }, action, mutate);
};

const recordSale = (req, customer, plan) =>
  Order.create({ provider: req.provider._id, customer, plan: plan._id, planName: plan.name, kind: 'owner', price: plan.price, amount: plan.price, status: 'approved' });

// ---- Meal plans
router.get('/plans', wrap(async (req, res) => {
  res.json({ success: true, plans: await MealPlan.find({ provider: req.provider._id, isDeleted: false }).sort('-createdAt') });
}));

router.post('/plans', wrap(async (req, res) => {
  res.status(201).json({ success: true, plan: await MealPlan.create({ ...readPlan(req.body), provider: req.provider._id }) });
}));

router.put('/plans/:id', wrap(async (req, res) => {
  const plan = await ownPlan(req, req.params.id);
  plan.set(readPlan(req.body));
  await plan.save();
  res.json({ success: true, plan });
}));

router.patch('/plans/:id/status', wrap(async (req, res) => {
  const plan = await ownPlan(req, req.params.id);
  plan.isActive = req.body.isActive === true;
  await plan.save();
  res.json({ success: true, plan });
}));

// Hidden, not destroyed: customers keep the balance they paid for.
router.delete('/plans/:id', wrap(async (req, res) => {
  const plan = await ownPlan(req, req.params.id);
  plan.set({ isDeleted: true, isActive: false });
  await plan.save();
  res.json({ success: true });
}));

// ---- Customers
router.get('/customers', wrap(async (req, res) => {
  const rows = await Membership.find({ provider: req.provider._id }).populate('customer', 'name phone email').sort('-updatedAt');
  res.json({ success: true, customers: rows.map(membership.view) });
}));

// Owner adds a walk-in customer with a plan. A new account is made if the phone is new.
router.post('/customers', wrap(async (req, res) => {
  const plan = await ownPlan(req, req.body.planId);
  const mobile = phone(req.body.phone);
  let user = await User.findOne({ phone: mobile });
  if (user && user.role !== 'customer') fail(409, 'This phone number belongs to a provider account');
  if (!user) {
    const pass = text(req.body.password, 'password', { max: 100 });
    if (pass.length < 6) fail(400, 'Password must be at least 6 characters');
    user = await User.create({ role: 'customer', name: text(req.body.name, 'name', { max: 80 }), phone: mobile, passwordHash: await bcrypt.hash(pass, 10) });
  }
  if (await Membership.exists({ provider: req.provider._id, customer: user._id })) fail(409, 'Already your customer. Use renew instead.');
  const created = await membership.applyPlan(req.provider._id, user._id, plan);
  await recordSale(req, user._id, plan);
  res.status(201).json({ success: true, membership: membership.view(created) });
}));

router.get('/customers/:id/history', wrap(async (req, res) => {
  const member = await ownMember(req);
  const history = await Ledger.find({ provider: req.provider._id, customer: member.customer }).sort('-createdAt').limit(100);
  res.json({ success: true, history });
}));

router.post('/customers/:id/renew', wrap(async (req, res) => {
  const member = await ownMember(req);
  const plan = await ownPlan(req, req.body.planId || String(member.plan));
  const updated = await membership.applyPlan(req.provider._id, member.customer, plan);
  await recordSale(req, member.customer, plan);
  await push(member.customer, 'Plan renewed', `${plan.name} has been renewed.`, 'plan_renewed');
  res.json({ success: true, membership: membership.view(updated) });
}));

// days may be negative. Extending an expired plan brings back its unused credits.
router.post('/customers/:id/validity', wrap(async (req, res) => {
  const days = number(req.body.days, 'days', { min: -3650, max: 3650, integer: true });
  if (!days) fail(400, 'days cannot be 0');
  const updated = await edit(req, 'validity_changed', (m) => {
    m.expiryDate = new Date(m.expiryDate.getTime() + days * DAY_MS);
  });
  res.json({ success: true, membership: membership.view(updated) });
}));

// Correct balances by hand: send only what should change.
router.put('/customers/:id/balance', wrap(async (req, res) => {
  const { availableCredits, inrBalance, balances, companionCount, lowCreditThreshold } = req.body;
  const updated = await edit(req, 'balance_set', (m) => {
    if (availableCredits !== undefined) m.availableCredits = number(availableCredits, 'availableCredits', { integer: true });
    if (inrBalance !== undefined) m.inrBalance = number(inrBalance, 'inrBalance');
    if (balances !== undefined) m.balances = list(balances, 'balances', 'remaining', { min: 0, integer: true });
    if (companionCount !== undefined) m.companionCount = number(companionCount, 'companionCount', { min: 1, max: 5000, integer: true });
    if (lowCreditThreshold !== undefined) m.lowCreditThreshold = number(lowCreditThreshold, 'lowCreditThreshold', { integer: true });
  });
  res.json({ success: true, membership: membership.view(updated) });
}));

// Take off one meal credit (mealType for Dine In) or an amount of money (amount).
router.post('/customers/:id/deduct', wrap(async (req, res) => {
  let label;
  const updated = await edit(req, 'manual_deduction', (m) => {
    if (req.body.amount !== undefined) {
      const amount = number(req.body.amount, 'amount', { min: 1 });
      if (m.inrBalance < amount) fail(400, 'Not enough money balance');
      m.inrBalance -= amount;
      label = `Rs ${amount}`;
    } else if (req.body.mealType !== undefined) {
      const wanted = text(req.body.mealType, 'mealType').toLowerCase();
      const entry = m.balances.find((b) => b.mealType.toLowerCase() === wanted);
      if (!entry || entry.remaining < 1) fail(400, 'No credits left for this meal');
      entry.remaining -= 1;
      label = `1 ${entry.mealType} credit`;
    } else {
      if (m.availableCredits < 1) fail(400, 'No credits left');
      m.availableCredits -= 1;
      label = '1 credit';
    }
  });
  await push(updated.customer, 'Balance updated', `${label} was deducted.`, 'credit_deduction');
  res.json({ success: true, membership: membership.view(updated) });
}));

router.patch('/customers/:id/scanner', wrap(async (req, res) => {
  const updated = await edit(req, 'scanner_toggled', (m) => {
    m.scannerActive = !m.scannerActive;
  });
  res.json({ success: true, scannerActive: updated.scannerActive });
}));

// ---- Orders placed by customers
router.get('/orders', wrap(async (req, res) => {
  const filter = { provider: req.provider._id };
  if (['pending', 'approved', 'rejected'].includes(req.query.status)) filter.status = req.query.status;
  res.json({ success: true, orders: await Order.find(filter).populate('customer', 'name phone').sort('-createdAt').limit(200) });
}));

router.post('/orders/:id/decide', wrap(async (req, res) => {
  const { approve } = req.body;
  if (typeof approve !== 'boolean') fail(400, 'approve must be true or false');
  const id = objectId(req.params.id, 'order');
  // Claiming the pending order first means a double tap cannot approve it twice.
  const order = await Order.findOneAndUpdate(
    { _id: id, provider: req.provider._id, status: 'pending' },
    { status: approve ? 'approved' : 'rejected' },
    { new: true },
  );
  if (!order) fail(409, 'This order was already handled');
  if (!approve) {
    await push(order.customer, 'Order rejected', `Your order for ${order.planName} was rejected.`, 'order_rejected');
    return res.json({ success: true, order });
  }
  let pointsTaken = false;
  const wallet = { provider: req.provider._id, customer: order.customer };
  try {
    const plan = await MealPlan.findOne({ _id: order.plan, provider: req.provider._id });
    if (!plan) fail(404, 'Meal plan not found');
    if (order.pointsUsed > 0) {
      const taken = await Membership.updateOne(
        { ...wallet, loyaltyPoints: { $gte: order.pointsUsed } },
        { $inc: { loyaltyPoints: -order.pointsUsed, __v: 1 } },
      );
      if (!taken.modifiedCount) fail(400, 'Customer no longer has enough loyalty points');
      pointsTaken = true;
    }
    // A rupee plan credits the full plan price, because points count as payment.
    const updated = await membership.applyPlan(req.provider._id, order.customer, plan, { amount: order.price });
    await push(order.customer, 'Order confirmed', `${plan.name} is now active.`, 'order_confirmed');
    return res.json({ success: true, order, membership: membership.view(updated) });
  } catch (error) {
    if (pointsTaken) await Membership.updateOne(wallet, { $inc: { loyaltyPoints: order.pointsUsed, __v: 1 } });
    await Order.updateOne({ _id: id }, { status: 'pending' });
    throw error;
  }
}));

// ---- QR
const qrReply = (provider) => ({ success: true, qr: todayQr(provider), validOn: dateKeyIST() });

router.get('/qr', (req, res) => res.json(qrReply(req.provider)));

router.post('/qr/reset', wrap(async (req, res) => {
  req.provider.qrVersion += 1;
  await req.provider.save();
  res.json(qrReply(req.provider));
}));

router.get('/redemptions', wrap(async (req, res) => {
  const day = req.query.date ? text(req.query.date, 'date') : dateKeyIST();
  const from = new Date(`${day}T00:00:00+05:30`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(from.getTime())) fail(400, 'date must look like 2026-12-03');
  const rows = await Redemption.find({ provider: req.provider._id, status: 'redeemed', createdAt: { $gte: from, $lt: new Date(from.getTime() + DAY_MS) } })
    .populate('customer', 'name phone')
    .sort('-createdAt');
  res.json({ success: true, date: day, total: rows.length, redemptions: rows });
}));

// ---- Tiffin (money balance)
router.get('/optouts', wrap(async (req, res) => {
  const date = req.query.date ? text(req.query.date, 'date') : dateKeyIST(new Date(Date.now() + DAY_MS));
  res.json({ success: true, date, optOuts: await OptOut.find({ provider: req.provider._id, date }).populate('customer', 'name phone') });
}));

// Deducts today's meal from every eligible customer. Safe to press twice.
router.post('/tiffin/bulk-deduct', wrap(async (req, res) => {
  const mealType = text(req.body.mealType, 'mealType', { max: 40 });
  const key = mealType.toLowerCase();
  const date = dateKeyIST();
  const excluded = new Set(Array.isArray(req.body.excludeIds) ? req.body.excludeIds.map(String) : []);
  const optedOut = new Set(
    (await OptOut.find({ provider: req.provider._id, date }))
      .filter((o) => o.mealTypes.some((t) => t.toLowerCase() === key))
      .map((o) => String(o.customer)),
  );
  const members = await Membership.find({ provider: req.provider._id, planType: 'Tiffin System', paymentMode: 'INR_ONLY', expiryDate: { $gte: startOfDayIST() } });
  const result = { date, mealType, processed: 0, totalDeducted: 0, lowBalance: 0, alreadyDone: 0, skipped: 0 };
  for (const m of members) {
    const item = m.selectedTiffinItems.find((i) => i.mealType.toLowerCase() === key);
    if (!item || excluded.has(String(m._id)) || optedOut.has(String(m.customer))) {
      result.skipped += 1;
      continue;
    }
    let entry;
    try {
      entry = await membership.log(m, 'bulk_tiffin', { mealType, date, amount: item.price }, `${m._id}:${date}:${key}`);
    } catch (error) {
      if (error.code !== 11000) throw error;
      result.alreadyDone += 1;
      continue;
    }
    const paid = await Membership.findOneAndUpdate(
      { _id: m._id, inrBalance: { $gte: item.price } },
      { $inc: { inrBalance: -item.price, __v: 1 } },
      { new: true },
    );
    if (!paid) {
      await entry.deleteOne();
      result.lowBalance += 1;
      continue;
    }
    result.processed += 1;
    result.totalDeducted += item.price;
    await push(m.customer, "Today's meal", `Rs ${item.price} deducted for ${mealType}. Balance: Rs ${paid.inrBalance}`, 'tiffin_deduction');
  }
  res.json({ success: true, ...result });
}));

module.exports = router;
