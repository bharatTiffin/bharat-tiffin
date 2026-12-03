// Tells nearby customers about a new tiffin service, once, when its listing has something to show.
const { User, Provider, Subscriber } = require('../models');
const { notifyMany } = require('../utils/push');
const { dateKeyIST, DAY_MS } = require('../utils/ist');

const RADIUS_METRES = 5000;
const PER_DAY = 3; // no customer gets more than this many new-tiffin messages in a day
const FOOD = { veg: 'Veg', nonveg: 'Non-veg', both: 'Veg and non-veg' };

const announceNewProvider = async (provider) => {
  const hasSomething = provider.priceList.length || provider.photos.length || provider.menuToday;
  if (!hasSomething || Date.now() - provider.createdAt > 7 * DAY_MS) return 0;
  // Claim first, so two quick saves cannot announce twice.
  const claim = await Provider.updateOne({ _id: provider._id, announcedAt: null }, { announcedAt: new Date() });
  if (!claim.modifiedCount) return 0;

  const today = dateKeyIST(new Date());
  const owner = await User.findById(provider.owner).select('pushToken');
  const nearby = await Subscriber.aggregate([
    {
      $geoNear: {
        near: provider.location.toObject(),
        distanceField: 'metres',
        maxDistance: RADIUS_METRES,
        spherical: true,
        query: {
          pushToken: { $ne: owner?.pushToken || '' },
          $or: [{ alertDay: { $ne: today } }, { alertsToday: { $lt: PER_DAY } }],
        },
      },
    },
    { $limit: 2000 },
  ]);
  if (!nearby.length) return 0;

  const cheapest = [...provider.priceList].sort((a, b) => a.price - b.price)[0];
  const price = cheapest ? ` from ₹${cheapest.price}${cheapest.per ? ` / ${cheapest.per}` : ''}` : '';
  await Subscriber.bulkWrite(nearby.map((person) => ({
    updateOne: {
      filter: { _id: person._id },
      update: { alertDay: today, alertsToday: person.alertDay === today ? person.alertsToday + 1 : 1 },
    },
  })));
  const dead = await notifyMany(nearby.map((person) => ({
    to: person.pushToken,
    title: 'New tiffin near you 🍱',
    body: `${provider.businessName} is ${Math.max(person.metres / 1000, 0.1).toFixed(1)} km away. ${FOOD[provider.foodType]} meals${price}. Tap to see and call.`,
    data: { providerId: String(provider._id) },
  })));
  if (dead.length) await Subscriber.deleteMany({ pushToken: { $in: dead } });
  return nearby.length;
};

module.exports = { announceNewProvider };
