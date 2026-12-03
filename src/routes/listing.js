// A provider's own listing and simple numbers.
const router = require('express').Router();
const fs = require('fs');
const os = require('os');
const multer = require('multer');
const cloudinary = require('cloudinary').v2;
const { Provider, Event, Rating } = require('../models');
const { auth, ownerOnly } = require('../middleware/auth');
const { fail, wrap, text, number, phone, objectId } = require('../utils/http');
const { startOfMonthIST } = require('../utils/ist');
const { announceNewProvider } = require('../services/newProvider');

const MAX_PHOTOS = 8;
const upload = multer({
  dest: os.tmpdir(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => cb(null, /^image\/(jpe?g|png|webp|heic)$/i.test(file.mimetype)),
});

// "sas  nagar" and "SAS Nagar" should be one district in the filter.
const titleCase = (value) => value.replace(/\s+/g, ' ').replace(/(^|[\s(-])([a-z])/g, (m, before, letter) => before + letter.toUpperCase());

// Telling customers must never stop the provider's save.
const announce = (provider) => announceNewProvider(provider).catch((error) => {
  console.warn('New provider alert failed:', error.message);
  return 0;
});

// Reads only the fields that were sent; on create the required ones must be there.
const readListing = (body, creating) => {
  const data = {};
  const has = (key) => creating || body[key] !== undefined;
  for (const key of ['businessName', 'address', 'state', 'district']) if (has(key)) data[key] = text(body[key], key);
  for (const key of ['state', 'district']) if (data[key]) data[key] = titleCase(data[key]);
  if (has('phone')) data.phone = phone(body.phone);
  if (body.whatsapp !== undefined) data.whatsapp = body.whatsapp ? phone(body.whatsapp, 'whatsapp') : '';
  for (const key of ['about', 'menuToday', 'upiId']) {
    if (body[key] !== undefined) data[key] = text(body[key], key, { required: false, max: 1000 }) || '';
  }
  if (has('kind')) {
    if (!['tiffin', 'mess'].includes(body.kind)) fail(400, 'kind must be tiffin or mess');
    data.kind = body.kind;
  }
  if (body.foodType !== undefined) {
    if (!['veg', 'nonveg', 'both'].includes(body.foodType)) fail(400, 'foodType must be veg, nonveg or both');
    data.foodType = body.foodType;
  }
  if (creating || body.latitude !== undefined || body.longitude !== undefined) {
    data.location = {
      type: 'Point',
      coordinates: [number(body.longitude, 'longitude', { min: -180, max: 180 }), number(body.latitude, 'latitude', { min: -90, max: 90 })],
    };
  }
  if (body.priceList !== undefined) {
    if (!Array.isArray(body.priceList) || body.priceList.length > 30) fail(400, 'priceList must be a list of up to 30 items');
    data.priceList = body.priceList.map((item) => ({
      name: text(item?.name, 'plan name', { max: 80 }),
      price: number(item?.price, 'plan price'),
      per: text(item?.per, 'per', { required: false, max: 30 }),
      description: text(item?.description, 'plan description', { required: false }),
    }));
  }
  if (body.isOpen !== undefined) data.isOpen = body.isOpen === true || body.isOpen === 'true';
  return data;
};

router.post('/', auth, wrap(async (req, res) => {
  if (req.user.role !== 'provider') fail(403, 'Sign up as a provider to create a listing');
  if (await Provider.exists({ owner: req.user._id })) fail(409, 'You already have a listing');
  const data = readListing(req.body, true);
  if (data.menuToday) data.menuUpdatedAt = new Date();
  const provider = await Provider.create({ ...data, owner: req.user._id });
  res.status(201).json({ success: true, provider });
}));

router.get('/', ownerOnly, (req, res) => res.json({ success: true, provider: req.provider }));

router.patch('/', ownerOnly, wrap(async (req, res) => {
  const data = readListing(req.body, false);
  // The menu's date moves only when the words change, or the provider says it is the same today.
  const rewritten = data.menuToday !== undefined && data.menuToday !== (req.provider.menuToday || '');
  if (rewritten || req.body.menuConfirmed === true) data.menuUpdatedAt = new Date();
  req.provider.set(data);
  await req.provider.save();
  // Saving plans is the last step of a new listing.
  const alerted = data.priceList ? await announce(req.provider) : 0;
  res.json({ success: true, provider: req.provider, alerted });
}));

router.post('/photos', ownerOnly, upload.single('photo'), wrap(async (req, res) => {
  const { file } = req;
  try {
    if (!file) fail(400, 'Choose a JPG, PNG, WEBP or HEIC photo');
    if (req.provider.photos.length >= MAX_PHOTOS) fail(400, `You can add up to ${MAX_PHOTOS} photos`);
    const { APP_CLOUDINARY_CLOUD_NAME: cloud_name, APP_CLOUDINARY_API_KEY: api_key, APP_CLOUDINARY_SECRET_KEY: api_secret } = process.env;
    if (!cloud_name || !api_key || !api_secret) fail(503, 'Photo upload is not set up on the server');
    cloudinary.config({ cloud_name, api_key, api_secret });
    const result = await cloudinary.uploader.upload(file.path, { folder: process.env.FOLDER_NAME || 'bharat-tiffin' });
    req.provider.photos.push({ url: result.secure_url, publicId: result.public_id });
    await req.provider.save();
    res.status(201).json({ success: true, photos: req.provider.photos });
  } finally {
    if (file) fs.promises.unlink(file.path).catch(() => {});
  }
}));

router.delete('/photos/:photoId', ownerOnly, wrap(async (req, res) => {
  const photo = req.provider.photos.id(objectId(req.params.photoId));
  if (!photo) fail(404, 'Photo not found');
  if (process.env.APP_CLOUDINARY_CLOUD_NAME) await cloudinary.uploader.destroy(photo.publicId).catch(() => {});
  photo.deleteOne();
  await req.provider.save();
  res.json({ success: true, photos: req.provider.photos });
}));

// Rating, profile views, call taps and WhatsApp taps: this month and last month.
router.get('/stats', ownerOnly, wrap(async (req, res) => {
  const thisMonth = startOfMonthIST(0);
  const count = async (from, to) => {
    const rows = await Event.aggregate([
      { $match: { provider: req.provider._id, createdAt: { $gte: from, ...(to ? { $lt: to } : {}) } } },
      { $group: { _id: '$type', total: { $sum: 1 }, people: { $addToSet: '$visitor' } } },
    ]);
    const get = (type) => rows.find((r) => r._id === type);
    const ratings = await Rating.countDocuments({ provider: req.provider._id, updatedAt: { $gte: from, ...(to ? { $lt: to } : {}) } });
    return {
      ratings,
      views: get('view')?.total || 0,
      visitors: get('view')?.people.length || 0,
      calls: get('call')?.total || 0,
      whatsapp: get('whatsapp')?.total || 0,
    };
  };
  res.json({
    success: true,
    rating: { average: req.provider.ratingAverage, count: req.provider.ratingCount },
    thisMonth: await count(thisMonth),
    lastMonth: await count(startOfMonthIST(1), thisMonth),
  });
}));

module.exports = router;
