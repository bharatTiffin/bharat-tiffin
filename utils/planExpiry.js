// Helpers for meal-plan expiry. All "days" are Indian (IST, UTC+5:30) calendar days,
// and a plan stays valid through the END of its expiry day.

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

// 00:00 IST of the current IST day, as a real instant.
const startOfTodayIST = (now = new Date()) =>
  new Date(Math.floor((now.getTime() + IST_OFFSET_MS) / DAY_MS) * DAY_MS - IST_OFFSET_MS);

// Current hour (0-23) in IST.
const istHour = (now = new Date()) =>
  new Date(now.getTime() + IST_OFFSET_MS).getUTCHours();

// True when the plan's expiry day (IST) is already over. No expiry date => never expires.
const isPlanExpired = (expiryDate, now = new Date()) => {
  if (!expiryDate) return false;
  return new Date(expiryDate) < startOfTodayIST(now);
};

module.exports = { IST_OFFSET_MS, DAY_MS, startOfTodayIST, istHour, isPlanExpired };
