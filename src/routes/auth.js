const router = require('express').Router();
const bcrypt = require('bcryptjs');
const cloudinary = require('cloudinary').v2;
const { refreshRating } = require('../services/reviews');
const { User, Provider, Event, Rating, Report } = require('../models');
const { auth, signToken } = require('../middleware/auth');
const { fail, wrap, text, phone } = require('../utils/http');

const publicUser = (u) => ({ id: u._id, name: u.name, phone: u.phone, email: u.email, role: u.role });

const session = async (user) => ({
  success: true,
  token: signToken(user),
  user: publicUser(user),
  provider: user.role === 'provider' ? await Provider.findOne({ owner: user._id }) : null,
});

const password = (value) => {
  const p = text(value, 'password', { max: 100 });
  if (p.length < 6) fail(400, 'Password must be at least 6 characters');
  return p;
};

router.post('/signup', wrap(async (req, res) => {
  const { role } = req.body;
  if (!['customer', 'provider'].includes(role)) fail(400, 'role must be customer or provider');
  const data = {
    role,
    name: text(req.body.name, 'name', { max: 80 }),
    phone: phone(req.body.phone),
    email: text(req.body.email, 'email', { required: false, max: 120 })?.toLowerCase(),
    passwordHash: await bcrypt.hash(password(req.body.password), 10),
    pushToken: text(req.body.pushToken, 'pushToken', { required: false }),
  };
  if (await User.exists({ $or: [{ phone: data.phone }, ...(data.email ? [{ email: data.email }] : [])] })) {
    fail(409, 'An account with this phone or email already exists');
  }
  res.status(201).json(await session(await User.create(data)));
}));

router.post('/login', wrap(async (req, res) => {
  const id = text(req.body.identifier, 'phone or email', { max: 120 });
  const filter = id.includes('@') ? { email: id.toLowerCase() } : { phone: phone(id) };
  const user = await User.findOne(filter).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password(req.body.password), user.passwordHash))) {
    fail(401, 'Wrong phone/email or password');
  }
  const token = text(req.body.pushToken, 'pushToken', { required: false });
  if (token) await User.updateOne({ _id: user._id }, { pushToken: token });
  res.json(await session(user));
}));

router.get('/me', auth, wrap(async (req, res) => res.json(await session(req.user))));

router.put('/push-token', auth, wrap(async (req, res) => {
  const pushToken = text(req.body.pushToken, 'pushToken');
  // One phone belongs to one account at a time.
  await User.updateMany({ _id: { $ne: req.user._id }, pushToken }, { $unset: { pushToken: 1 } });
  await User.updateOne({ _id: req.user._id }, { pushToken });
  res.json({ success: true });
}));

router.delete('/push-token', auth, wrap(async (req, res) => {
  await User.updateOne({ _id: req.user._id }, { $unset: { pushToken: 1 } });
  res.json({ success: true });
}));

// App stores require account deletion. The listing disappears with the account.
router.delete('/me', auth, wrap(async (req, res) => {
  const provider = await Provider.findOneAndDelete({ owner: req.user._id });
  if (provider) {
    await Event.deleteMany({ provider: provider._id });
    await Rating.deleteMany({ provider: provider._id });
    await Report.deleteMany({ provider: provider._id });
    const { APP_CLOUDINARY_CLOUD_NAME: cloud_name, APP_CLOUDINARY_API_KEY: api_key, APP_CLOUDINARY_SECRET_KEY: api_secret } = process.env;
    if (cloud_name && api_key && api_secret && provider.photos.length) {
      cloudinary.config({ cloud_name, api_key, api_secret });
      await Promise.all(provider.photos.map((photo) => cloudinary.uploader.destroy(photo.publicId).catch(() => {})));
    }
  }
  // Anything this person did as a visitor to other listings.
  const visitor = `u:${req.user._id}`;
  const rated = await Rating.distinct('provider', { visitor });
  await Promise.all([Rating.deleteMany({ visitor }), Event.deleteMany({ visitor }), Report.deleteMany({ visitor })]);
  await Promise.all(rated.map((providerId) => refreshRating(providerId)));
  await User.deleteOne({ _id: req.user._id });
  res.json({ success: true });
}));

module.exports = router;
