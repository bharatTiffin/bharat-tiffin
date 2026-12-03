// All credit, validity and renewal rules live here.
const { Membership, Ledger } = require('../models');
const { DAY_MS, startOfDayIST } = require('../utils/ist');

const POINT_TO_RUPEE = 2;

// A plan is valid until the end of its expiry day (IST).
const isExpired = (membership, now = new Date()) => membership.expiryDate < startOfDayIST(now);

// What the apps show. Expired meal credits show as zero; the rupee balance stays.
const view = (membership) => {
  const m = membership.toObject ? membership.toObject() : membership;
  const expired = isExpired(m);
  return {
    ...m,
    expired,
    availableCredits: expired ? 0 : m.availableCredits,
    balances: (m.balances || []).map((b) => ({ mealType: b.mealType, remaining: expired ? 0 : b.remaining })),
  };
};

const log = (membership, action, details, onceKey) =>
  Ledger.create({ provider: membership.provider, customer: membership.customer, action, details, onceKey });

const snapshot = (m) => ({
  availableCredits: m.availableCredits,
  balances: m.balances.map((b) => ({ mealType: b.mealType, remaining: b.remaining })),
  inrBalance: m.inrBalance,
  expiryDate: m.expiryDate,
});

// Retries when a meal was redeemed between our read and our save.
const change = async (filter, action, mutate) => {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const membership = await Membership.findOne(filter);
    if (!membership) return null;
    const before = snapshot(membership);
    await mutate(membership);
    try {
      await membership.save();
      await log(membership, action, { before, after: snapshot(membership) });
      return membership;
    } catch (error) {
      if (error.name !== 'VersionError') throw error;
    }
  }
  throw new Error('Balance is busy, please try again');
};

// First purchase, approved orders and owner renewals all follow the same rules:
// - plan still running and same kind of plan: new credits are ADDED, validity extends from the old expiry
// - plan expired, or a different kind of plan: old meal credits are dropped
// - the rupee balance is always carried forward
const fill = (membership, plan, { amount, now = new Date() }) => {
  const running = Boolean(membership.expiryDate) && !isExpired(membership, now);
  const carry = running && membership.planType === plan.type && membership.paymentMode === plan.paymentMode;

  if (!carry) {
    membership.availableCredits = 0;
    membership.balances = [];
  }
  membership.selectedTiffinItems = [];

  if (plan.type === 'Dine In') {
    for (const allowance of plan.allowances) {
      const existing = membership.balances.find((b) => b.mealType.toLowerCase() === allowance.mealType.toLowerCase());
      if (existing) existing.remaining += allowance.quantity;
      else membership.balances.push({ mealType: allowance.mealType, remaining: allowance.quantity });
    }
  } else {
    if (plan.paymentMode === 'INR_ONLY') membership.inrBalance += amount;
    else membership.availableCredits += plan.credits || 0;
    membership.selectedTiffinItems = plan.tiffinAllowances.map((i) => ({ mealType: i.mealType, price: i.price }));
  }

  const base = running && membership.expiryDate > now ? membership.expiryDate : now;
  membership.expiryDate = new Date(base.getTime() + plan.validity * DAY_MS);
  membership.plan = plan._id;
  membership.planName = plan.name;
  membership.planType = plan.type;
  membership.paymentMode = plan.paymentMode;
  membership.allowancePoints = plan.allowancePoints.map((p) => ({ mealType: p.mealType, points: p.points }));
};

const applyPlan = async (providerId, customerId, plan, options = {}) => {
  const filter = { provider: providerId, customer: customerId };
  const settings = { amount: plan.price, ...options };
  const updated = await change(filter, 'plan_applied', (m) => fill(m, plan, settings));
  if (updated) return updated;
  const membership = new Membership(filter);
  fill(membership, plan, settings);
  await membership.save();
  await log(membership, 'plan_started', { after: snapshot(membership) });
  return membership;
};

module.exports = { POINT_TO_RUPEE, isExpired, view, change, applyPlan, log };
