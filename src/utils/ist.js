// All "days" and "months" are Indian (IST, UTC+5:30) calendar days.
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const startOfDayIST = (now = new Date()) =>
  new Date(Math.floor((now.getTime() + IST_OFFSET_MS) / DAY_MS) * DAY_MS - IST_OFFSET_MS);

// "2026-12-03"
const dateKeyIST = (now = new Date()) => new Date(now.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);

// Start of the month that is `back` months before the current one.
const startOfMonthIST = (back = 0, now = new Date()) => {
  const d = new Date(now.getTime() + IST_OFFSET_MS);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - back, 1) - IST_OFFSET_MS);
};

const istHour = (now = new Date()) => new Date(now.getTime() + IST_OFFSET_MS).getUTCHours();

module.exports = { DAY_MS, startOfDayIST, dateKeyIST, startOfMonthIST, istHour };
