const { Provider, Rating } = require('../models');

const HIDE_AFTER = 3; // different people reporting a review hides its words

// A short list of abuse; reports catch the rest.
const ABUSE = /\b(fuck\w*|shit\w*|bitch\w*|asshole\w*|bastard\w*|chutiy\w*|madarchod\w*|bh?e?nchod\w*|behenchod\w*|gandu\w*|randi|harami\w*)\b/i;
const isAbusive = (value) => ABUSE.test(value || '');

// Keeps the average on the provider so lists do not have to count every time.
const refreshRating = async (providerId) => {
  const [summary] = await Rating.aggregate([
    { $match: { provider: providerId } },
    { $group: { _id: null, average: { $avg: '$stars' }, count: { $sum: 1 } } },
  ]);
  const ratingAverage = summary ? Math.round(summary.average * 10) / 10 : 0;
  const ratingCount = summary?.count || 0;
  await Provider.updateOne({ _id: providerId }, { ratingAverage, ratingCount });
  return { ratingAverage, ratingCount };
};

const publicReviews = (providerId) => Rating.find({ provider: providerId, hidden: { $ne: true }, comment: { $gt: '' } })
  .sort({ updatedAt: -1 })
  .limit(20)
  .select('stars comment name updatedAt');

module.exports = { HIDE_AFTER, isAbusive, refreshRating, publicReviews };
