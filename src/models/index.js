// One database. Every listing and mess record points to a `provider`.
const mongoose = require('mongoose');

const { Schema, model } = mongoose;
const ref = (name, extra = {}) => ({ type: Schema.Types.ObjectId, ref: name, required: true, ...extra });

const PLAN_TYPES = ['Dine In', 'Tiffin System', 'Custom Plan'];
const PAYMENT_MODES = ['CREDITS_ONLY', 'INR_ONLY'];

// One account per person: a customer, or the owner of one provider listing.
const UserSchema = new Schema({
  name: { type: String, required: true },
  phone: { type: String, required: true, unique: true },
  email: { type: String, lowercase: true, unique: true, sparse: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['customer', 'provider'], required: true },
  pushToken: String,
}, { timestamps: true });

const ProviderSchema = new Schema({
  owner: ref('User', { unique: true }),
  kind: { type: String, enum: ['tiffin', 'mess'], required: true },
  businessName: { type: String, required: true },
  phone: { type: String, required: true },
  whatsapp: String,
  address: { type: String, required: true },
  state: { type: String, required: true },
  district: { type: String, required: true },
  location: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], required: true }, // [longitude, latitude]
  },
  about: String,
  foodType: { type: String, enum: ['veg', 'nonveg', 'both'], default: 'veg' },
  menuToday: String,
  priceList: [{ _id: false, name: String, price: Number, per: String, description: String }],
  photos: [{ url: String, publicId: String }],
  upiId: String, // shown only to a customer who places a mess order
  isOpen: { type: Boolean, default: true },
  qrVersion: { type: Number, default: 1 },
  menuUpdatedAt: Date,
  announcedAt: Date, // when nearby customers were told about this new listing
  ratingAverage: { type: Number, default: 0 },
  ratingCount: { type: Number, default: 0 },
}, { timestamps: true });
ProviderSchema.index({ location: '2dsphere' });
ProviderSchema.index({ state: 1, district: 1 });

// Profile views and taps, for the provider's simple numbers.
const EventSchema = new Schema({
  provider: ref('Provider'),
  type: { type: String, enum: ['view', 'call', 'whatsapp'], required: true },
  visitor: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
});
EventSchema.index({ provider: 1, createdAt: -1 });

// One rating per visitor per provider; rating again replaces the old one.
const RatingSchema = new Schema({
  provider: ref('Provider'),
  visitor: { type: String, required: true },
  stars: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, maxlength: 500 },
  name: { type: String, maxlength: 30 },
  hidden: { type: Boolean, default: false },
}, { timestamps: true });
RatingSchema.index({ provider: 1, visitor: 1 }, { unique: true });

// "This review or listing is wrong or abusive". One per person per thing.
const ReportSchema = new Schema({
  provider: ref('Provider'),
  review: { type: Schema.Types.ObjectId, ref: 'Rating', default: null },
  visitor: { type: String, required: true },
}, { timestamps: true });
ReportSchema.index({ provider: 1, review: 1, visitor: 1 }, { unique: true });

const SubscriberSchema = new Schema({
  pushToken: { type: String, required: true, unique: true },
  location: { type: { type: String, enum: ['Point'], required: true }, coordinates: { type: [Number], required: true } },
  alertDay: String,
  alertsToday: { type: Number, default: 0 },
}, { timestamps: true });
SubscriberSchema.index({ location: '2dsphere' });

const MealPlanSchema = new Schema({
  provider: ref('Provider', { index: true }),
  name: { type: String, required: true },
  description: String,
  type: { type: String, enum: PLAN_TYPES, required: true },
  paymentMode: { type: String, enum: PAYMENT_MODES, default: 'CREDITS_ONLY' },
  price: { type: Number, required: true },
  validity: { type: Number, required: true }, // days
  credits: Number,
  allowances: [{ _id: false, mealType: String, quantity: Number }],
  tiffinAllowances: [{ _id: false, mealType: String, price: Number }],
  allowancePoints: [{ _id: false, mealType: String, points: Number }],
  isActive: { type: Boolean, default: true },
  isDeleted: { type: Boolean, default: false },
}, { timestamps: true });

// A customer's balance at one mess. Plan details are copied in, so editing or
// deleting a plan never destroys what a customer already paid for.
const MembershipSchema = new Schema({
  provider: ref('Provider'),
  customer: ref('User'),
  plan: ref('MealPlan'),
  planName: String,
  planType: { type: String, enum: PLAN_TYPES },
  paymentMode: { type: String, enum: PAYMENT_MODES },
  availableCredits: { type: Number, default: 0, min: 0 },
  balances: [{ _id: false, mealType: String, remaining: Number }],
  allowancePoints: [{ _id: false, mealType: String, points: Number }],
  selectedTiffinItems: [{ _id: false, mealType: String, price: Number }],
  inrBalance: { type: Number, default: 0, min: 0 }, // the customer's money: never expires
  loyaltyPoints: { type: Number, default: 0, min: 0 },
  expiryDate: { type: Date, required: true },
  scannerActive: { type: Boolean, default: true },
  companionCount: { type: Number, default: 1, min: 1 },
  lowCreditThreshold: { type: Number, default: 5 },
  reminderSentFor: Date,
  expiredNoticeSentFor: Date,
}, { timestamps: true, optimisticConcurrency: true });
MembershipSchema.index({ provider: 1, customer: 1 }, { unique: true });

const OrderSchema = new Schema({
  provider: ref('Provider'),
  customer: ref('User'),
  plan: ref('MealPlan'),
  planName: String,
  kind: { type: String, enum: ['order', 'owner'], default: 'order' },
  price: Number,
  pointsUsed: { type: Number, default: 0 },
  amount: Number,
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
}, { timestamps: true });
OrderSchema.index({ provider: 1, status: 1, createdAt: -1 });

const RedemptionSchema = new Schema({
  provider: ref('Provider'),
  customer: ref('User'),
  membership: ref('Membership'),
  mealType: { type: String, required: true },
  requestId: { type: String, required: true }, // the same tap sent twice = one meal
  status: { type: String, enum: ['pending', 'redeemed'], default: 'pending' },
  remainingAfter: Number,
  pointsEarned: Number,
}, { timestamps: true });
RedemptionSchema.index({ customer: 1, requestId: 1 }, { unique: true });
RedemptionSchema.index({ provider: 1, createdAt: -1 });

const OptOutSchema = new Schema({
  provider: ref('Provider'),
  customer: ref('User'),
  date: { type: String, required: true },
  mealTypes: [String],
}, { timestamps: true });
OptOutSchema.index({ provider: 1, customer: 1, date: 1 }, { unique: true });

// Every change to a balance, so disputes can be checked.
const LedgerSchema = new Schema({
  provider: ref('Provider'),
  customer: ref('User'),
  action: { type: String, required: true },
  details: Schema.Types.Mixed,
  onceKey: String, // set for bulk tiffin deductions: one per customer, date and meal
}, { timestamps: true });
LedgerSchema.index({ onceKey: 1 }, { unique: true, partialFilterExpression: { onceKey: { $type: 'string' } } });
LedgerSchema.index({ provider: 1, customer: 1, createdAt: -1 });

module.exports = {
  PLAN_TYPES,
  PAYMENT_MODES,
  User: model('User', UserSchema),
  Provider: model('Provider', ProviderSchema),
  Event: model('Event', EventSchema),
  Rating: model('Rating', RatingSchema),
  Subscriber: model('Subscriber', SubscriberSchema),
  Report: model('Report', ReportSchema),
  MealPlan: model('MealPlan', MealPlanSchema),
  Membership: model('Membership', MembershipSchema),
  Order: model('Order', OrderSchema),
  Redemption: model('Redemption', RedemptionSchema),
  OptOut: model('OptOut', OptOutSchema),
  Ledger: model('Ledger', LedgerSchema),
};
