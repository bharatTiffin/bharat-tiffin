const jwt = require('jsonwebtoken');
const { User, Provider } = require('../models');
const { fail, wrap } = require('../utils/http');

const signToken = (user) => jwt.sign({ id: String(user._id) }, process.env.JWT_SECRET, { expiresIn: '90d' });

const readUser = async (req) => {
  const token = (req.header('Authorization') || '').replace(/^Bearer /, '');
  if (!token) return null;
  try {
    const { id } = jwt.verify(token, process.env.JWT_SECRET);
    return await User.findById(id);
  } catch {
    return null;
  }
};

const auth = wrap(async (req, res, next) => {
  req.user = await readUser(req);
  if (!req.user) fail(401, 'Please log in again');
  next();
});

const customerOnly = [auth, wrap(async (req, res, next) => {
  if (req.user.role !== 'customer') fail(403, 'This is for customer accounts');
  next();
})];

// The provider always comes from the logged-in owner, never from the request.
const ownerOnly = [auth, wrap(async (req, res, next) => {
  req.provider = await Provider.findOne({ owner: req.user._id });
  if (!req.provider) fail(403, 'Create your provider listing first', 'NO_LISTING');
  next();
})];

const messOnly = [...ownerOnly, wrap(async (req, res, next) => {
  if (req.provider.kind !== 'mess') fail(403, 'Mess features are not enabled for this listing', 'NOT_A_MESS');
  next();
})];

module.exports = { signToken, readUser, auth, customerOnly, ownerOnly, messOnly };
