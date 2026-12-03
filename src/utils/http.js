const mongoose = require('mongoose');

class ApiError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const fail = (status, message, code) => {
  throw new ApiError(status, message, code);
};

// Express 4 does not catch rejected promises by itself.
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const text = (value, name, { required = true, max = 300 } = {}) => {
  if (value === undefined || value === null || value === '') {
    if (required) fail(400, `${name} is required`);
    return undefined;
  }
  if (typeof value !== 'string') fail(400, `${name} must be text`);
  const clean = value.trim();
  if (!clean && required) fail(400, `${name} is required`);
  if (clean.length > max) fail(400, `${name} is too long`);
  return clean;
};

const number = (value, name, { min = 0, max = 1e7, integer = false } = {}) => {
  const n = Number(value);
  if (value === undefined || value === null || value === '' || !Number.isFinite(n)) fail(400, `${name} must be a number`);
  if (n < min || n > max) fail(400, `${name} must be between ${min} and ${max}`);
  if (integer && !Number.isInteger(n)) fail(400, `${name} must be a whole number`);
  return n;
};

const objectId = (value, name = 'id') => {
  if (typeof value !== 'string' || !/^[a-f\d]{24}$/i.test(value)) fail(400, `Invalid ${name}`);
  return new mongoose.Types.ObjectId(value);
};

// Keeps the last 10 digits, so "+91 98765 43210" and "9876543210" are the same person.
const phone = (value, name = 'phone') => {
  const digits = String(text(value, name)).replace(/\D/g, '').slice(-10);
  if (digits.length !== 10) fail(400, `${name} must be a 10 digit number`);
  return digits;
};

module.exports = { ApiError, fail, wrap, text, number, objectId, phone };
