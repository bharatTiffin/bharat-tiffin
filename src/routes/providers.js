// Public discovery. No login needed.
const router = require('express').Router();
const { User, Provider, Event, Rating, Report, MealPlan } = require('../models');
const { HIDE_AFTER, isAbusive, refreshRating, publicReviews } = require('../services/reviews');
const { notify } = require('../utils/push');
const { startOfDayIST } = require('../utils/ist');
const { readUser } = require('../middleware/auth');
const { fail, wrap, text, number, objectId } = require('../utils/http');

// Only these fields ever leave the server on public routes.
const PUBLIC_FIELDS = ['kind', 'businessName', 'phone', 'whatsapp', 'address', 'state', 'district', 'location', 'about', 'foodType', 'menuToday', 'menuUpdatedAt', 'priceList', 'photos', 'isOpen', 'ratingAverage', 'ratingCount'];
const projection = Object.fromEntries(PUBLIC_FIELDS.map((f) => [f, 1]));
const strip = (p) => ({ ...p, photos: (p.photos || []).map((x) => ({ url: x.url })) });
const exact = (value) => new RegExp(`^${value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');

// A guest is known by the random id their phone sends; a logged-in person by their account.
const whoIsVisiting = async (req, providerId) => {
  const user = await readUser(req);
  const provider = await Provider.findById(providerId).select('owner');
  if (!provider) fail(404, 'Provider not found');
  return {
    ownerId: provider.owner,
    isOwner: Boolean(user) && String(provider.owner) === String(user._id),
    visitor: user ? `u:${user._id}` : `g:${text(req.body.visitorId, 'visitorId', { max: 80 })}`,
  };
};

// GET /providers?lat=&lng=&radiusKm=&state=&district=&kind=&openNow=1&page=1
router.get('/', wrap(async (req, res) => {
  const q = req.query;
  const filter = {};
  const state = text(q.state, 'state', { required: false });
  const district = text(q.district, 'district', { required: false });
  if (state) filter.state = exact(state);
  if (district) filter.district = exact(district);
  if (q.kind) {
    if (!['tiffin', 'mess'].includes(q.kind)) fail(400, 'kind must be tiffin or mess');
    filter.kind = q.kind;
  }
  if (q.openNow === '1') filter.isOpen = true;

  const page = q.page ? number(q.page, 'page', { min: 1, max: 1000, integer: true }) : 1;
  const limit = 20;
  const paging = [{ $skip: (page - 1) * limit }, { $limit: limit }];

  let pipeline;
  if (q.lat !== undefined || q.lng !== undefined) {
    const near = { type: 'Point', coordinates: [number(q.lng, 'lng', { min: -180, max: 180 }), number(q.lat, 'lat', { min: -90, max: 90 })] };
    const geo = { near, distanceField: 'distanceMeters', spherical: true, query: filter };
    if (q.radiusKm) geo.maxDistance = number(q.radiusKm, 'radiusKm', { min: 1, max: 500 }) * 1000;
    pipeline = [{ $geoNear: geo }, ...paging, { $project: { ...projection, distanceMeters: 1 } }];
  } else {
    pipeline = [{ $match: filter }, { $sort: { isOpen: -1, createdAt: -1 } }, ...paging, { $project: projection }];
  }

  const rows = await Provider.aggregate(pipeline);
  res.json({
    success: true,
    page,
    hasMore: rows.length === limit,
    providers: rows.map(({ distanceMeters, ...p }) => ({
      ...strip(p),
      distanceKm: distanceMeters === undefined ? null : Math.round(distanceMeters / 100) / 10,
    })),
  });
}));

// For the state/district filter: only places that actually have providers.
router.get('/places', wrap(async (req, res) => {
  const rows = await Provider.aggregate([{ $group: { _id: '$state', districts: { $addToSet: '$district' } } }, { $sort: { _id: 1 } }]);
  res.json({ success: true, places: rows.map((r) => ({ state: r._id, districts: r.districts.sort() })) });
}));

router.get('/:id', wrap(async (req, res) => {
  const provider = await Provider.findById(objectId(req.params.id)).select(PUBLIC_FIELDS.join(' ')).lean();
  if (!provider) fail(404, 'Provider not found');
  const plans = provider.kind === 'mess'
    ? await MealPlan.find({ provider: provider._id, isActive: true, isDeleted: false }).select('-provider -isDeleted').lean()
    : [];
  const reviews = await publicReviews(objectId(req.params.id));
  res.json({ reviews, success: true, provider: strip(provider), plans });
}));

// The app calls this on profile open ("view") and on tapping Call or WhatsApp.
// Calls and WhatsApp taps are announced each time (repeat taps within 10 minutes count as one).
// Views are announced once per visitor per day, so a busy profile does not flood the provider.
const NOTICES = {
  view: ['Someone viewed your tiffin', 'A customer just opened your profile.'],
  call: ['Someone tapped Call', 'A customer is calling you. Keep your phone near.'],
  whatsapp: ['Someone opened WhatsApp', 'A customer wants to message you.'],
};

const announce = async (ownerId, type, isNewVisitor) => {
  const owner = await User.findById(ownerId).select('pushToken');
  const [title, body] = type === 'view' && isNewVisitor ? ['New visitor', 'Someone found your tiffin service for the first time.'] : NOTICES[type];
  await notify(owner?.pushToken, title, body, { type });
};

router.post('/:id/events', wrap(async (req, res) => {
  const providerId = objectId(req.params.id);
  const { type } = req.body;
  if (!['view', 'call', 'whatsapp'].includes(type)) fail(400, 'type must be view, call or whatsapp');
  const { visitor, isOwner, ownerId } = await whoIsVisiting(req, providerId);
  if (isOwner) return res.json({ success: true, counted: false });
  const since = type === 'view' ? startOfDayIST(new Date()) : new Date(Date.now() - 10 * 60 * 1000);
  const repeat = await Event.exists({ provider: providerId, visitor, type, createdAt: { $gte: since } });
  const isNewVisitor = !(await Event.exists({ provider: providerId, visitor }));
  await Event.create({ provider: providerId, type, visitor });
  if (!repeat) await announce(ownerId, type, isNewVisitor);
  return res.status(201).json({ success: true, counted: true, announced: !repeat });
}));

// Report a listing, or one review on it. Enough different reports hide a review's words.
router.post('/:id/report', wrap(async (req, res) => {
  const providerId = objectId(req.params.id);
  const review = req.body.reviewId ? objectId(req.body.reviewId, 'reviewId') : null;
  const { visitor } = await whoIsVisiting(req, providerId);
  await Report.updateOne({ provider: providerId, review, visitor }, {}, { upsert: true });
  const count = await Report.countDocuments({ provider: providerId, review });
  if (review && count >= HIDE_AFTER) await Rating.updateOne({ _id: review, provider: providerId }, { hidden: true }, { timestamps: false });
  console.warn(`Report received for provider ${providerId}${review ? ` review ${review}` : ''} (${count} so far)`);
  res.status(201).json({ success: true });
}));

// Only someone who has tapped Call or WhatsApp can rate. No account needed.
router.post('/:id/rating', wrap(async (req, res) => {
  const providerId = objectId(req.params.id);
  const stars = number(req.body.stars, 'stars', { min: 1, max: 5, integer: true });
  const { visitor, isOwner } = await whoIsVisiting(req, providerId);
  if (isOwner) fail(403, 'You cannot rate your own service');
  if (!(await Event.exists({ provider: providerId, visitor, type: { $in: ['call', 'whatsapp'] } }))) {
    fail(403, 'Call or message this provider first, then rate', 'CONTACT_FIRST');
  }
  const comment = text(req.body.comment, 'review', { required: false, max: 500 }) || '';
  const name = text(req.body.name, 'name', { required: false, max: 30 }) || '';
  if (isAbusive(comment) || isAbusive(name)) fail(400, 'Please keep your review respectful');
  await Rating.updateOne({ provider: providerId, visitor }, { stars, comment, name }, { upsert: true });
  const summary = await refreshRating(providerId);
  res.json({ success: true, ...summary, reviews: await publicReviews(providerId) });
}));

module.exports = router;
