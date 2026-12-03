// End-to-end test against a throwaway database, which is dropped afterwards.
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
process.env.DISABLE_PUSH = '1';
process.env.CRON_SECRET = process.env.CRON_SECRET || 'test-cron';
const test = require('node:test');
const assert = require('node:assert/strict');
const dns = require('dns');
const mongoose = require('mongoose');
const app = require('../src/app');
const models = require('../src/models');

dns.setServers(['8.8.8.8', '1.1.1.1']);
const DB = `bt_selftest_${Date.now()}`;
let server;
let base;

const call = async (method, url, body, token) => {
  const res = await fetch(base + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, ...(await res.json()) };
};
const ok = async (...args) => {
  const r = await call(...args);
  assert.ok(r.status < 300, `${args[0]} ${args[1]} -> ${r.status} ${r.message}`);
  return r;
};

test.before(async () => {
  await mongoose.connect(process.env.BASE_MONGO_URI, { dbName: DB });
  await Promise.all(Object.values(models).filter((m) => typeof m.init === 'function').map((m) => m.init()));
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}/api`;
});

test.after(async () => {
  server?.close();
  // Only ever drops the temporary database created above.
  if (mongoose.connection.name === DB) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('discovery, listing and mess flow', async (t) => {
  const signup = (role, name, phone) => ok('POST', '/auth/signup', { role, name, phone, password: 'secret123' });
  const owner = await signup('provider', 'Owner', '9000000001');
  const tiffin = await signup('provider', 'Tiffin', '9000000002');
  const student = await signup('customer', 'Student', '9000000003');
  const other = await signup('customer', 'Other', '9000000004');
  const O = owner.token;
  const S = student.token;
  const listing = (kind, businessName, latitude, longitude) => ({ kind, businessName, phone: '9000000001', address: 'Main road', state: 'Punjab', district: 'Mohali', latitude, longitude, upiId: 'owner@upi' });
  let messId;
  let member;
  let qr;
  const redeem = (requestId, token = S) => call('POST', '/customer/qr/redeem', { qr, mealType: 'veg', requestId }, token);

  await t.test('public list is nearest first and hides private fields', async () => {
    messId = (await ok('POST', '/listing', listing('mess', 'Near Mess', 30.70, 76.70), O)).provider._id;
    await ok('POST', '/listing', listing('tiffin', 'Far Tiffin', 30.90, 76.90), tiffin.token);
    const list = await ok('GET', '/providers?lat=30.7001&lng=76.7001');
    assert.deepEqual(list.providers.map((p) => p.businessName), ['Near Mess', 'Far Tiffin']);
    assert.ok(list.providers[0].distanceKm < 1);
    const detail = await ok('GET', `/providers/${messId}`);
    for (const p of [...list.providers, detail.provider]) {
      for (const key of ['owner', 'upiId', 'qrVersion']) assert.equal(p[key], undefined, key);
    }
    assert.equal((await ok('GET', '/providers?state=punjab&kind=tiffin')).providers.length, 1);
    assert.equal((await ok('GET', '/providers/places')).places[0].state, 'Punjab');
    const renamed = await ok('PATCH', '/listing', { district: 'sas  nagar' }, O);
    assert.equal(renamed.provider.district, 'Sas Nagar');
    const written = (await ok('PATCH', '/listing', { menuToday: 'Dal, rice, 4 roti' }, O)).provider.menuUpdatedAt;
    assert.ok(written);
    const priceOnly = await ok('PATCH', '/listing', { menuToday: 'Dal, rice, 4 roti', about: 'Home food' }, O);
    assert.equal(priceOnly.provider.menuUpdatedAt, written);
    const same = await ok('PATCH', '/listing', { menuConfirmed: true }, O);
    assert.ok(same.provider.menuUpdatedAt > written);
  });

  await t.test('views and calls are counted, but not the owner', async () => {
    await ok('POST', `/providers/${messId}/events`, { type: 'view', visitorId: 'phone-a' });
    await ok('POST', `/providers/${messId}/events`, { type: 'view', visitorId: 'phone-a' });
    await ok('POST', `/providers/${messId}/events`, { type: 'call' }, S);
    await ok('POST', `/providers/${messId}/events`, { type: 'view' }, O);
    const stats = await ok('GET', '/listing/stats', null, O);
    assert.deepEqual(stats.thisMonth, { ratings: 0, views: 2, visitors: 1, calls: 1, whatsapp: 0 });
  });

  await t.test('notifications: repeats are not announced twice', async () => {
    await ok('PUT', '/auth/push-token', { pushToken: 'ExponentPushToken[test]' }, O);
    const tap = (type) => ok('POST', `/providers/${messId}/events`, { type, visitorId: 'phone-n' });
    assert.equal((await tap('view')).announced, true);
    assert.equal((await tap('view')).announced, false);
    assert.equal((await tap('call')).announced, true);
    assert.equal((await tap('call')).announced, false);
    await ok('DELETE', '/auth/push-token', null, O);
  });

  await t.test('reviews: shown to all, filtered, reportable, and a guest can delete their data', async () => {
    const guest = (visitorId) => ok('POST', `/providers/${messId}/events`, { type: 'call', visitorId });
    await guest('rev-1');
    const rate = (comment) => call('POST', `/providers/${messId}/rating`, { stars: 1, comment, visitorId: 'rev-1' });
    assert.equal((await rate('you bastard')).status, 400);
    const posted = await rate('Roti was cold');
    const review = posted.reviews.find((r) => r.comment === 'Roti was cold');
    assert.equal(review.visitor, undefined);
    const shown = async () => (await ok('GET', `/providers/${messId}`)).reviews.some((r) => r.comment === 'Roti was cold');
    assert.equal(await shown(), true);
    const report = (visitorId) => ok('POST', `/providers/${messId}/report`, { reviewId: review._id, visitorId });
    await report('a'); await report('a'); await report('b');
    assert.equal(await shown(), true);
    await report('c');
    assert.equal(await shown(), false);
    const before = (await ok('GET', `/providers/${messId}`)).provider.ratingCount;
    await ok('DELETE', '/my-data', { visitorId: 'rev-1' });
    assert.equal((await ok('GET', `/providers/${messId}`)).provider.ratingCount, before - 1);
  });

  await t.test('new tiffin alerts reach only nearby subscribers, once', async () => {
    const alerts = (body) => ok('PUT', '/alerts', body);
    await alerts({ pushToken: 'ExponentPushToken[near]', latitude: 30.7, longitude: 76.72 });
    await alerts({ pushToken: 'ExponentPushToken[far]', latitude: 19.07, longitude: 72.87 });
    const fresh = await ok('POST', '/auth/signup', { name: 'New Cook', phone: '9811100000', password: 'secret123', role: 'provider' });
    await ok('POST', '/listing', { kind: 'tiffin', businessName: 'New Tiffin', phone: '9811100000', address: 'Street 1', state: 'Punjab', district: 'Mohali', latitude: 30.701, longitude: 76.721 }, fresh.token);
    const priceList = [{ name: 'Meal', price: 70, per: 'meal' }];
    assert.equal((await ok('PATCH', '/listing', { priceList: [] }, fresh.token)).alerted, 0);
    assert.equal((await ok('PATCH', '/listing', { priceList }, fresh.token)).alerted, 1);
    assert.equal((await ok('PATCH', '/listing', { priceList }, fresh.token)).alerted, 0);
    await ok('DELETE', '/alerts', { pushToken: 'ExponentPushToken[near]' });
    await ok('DELETE', '/auth/me', null, fresh.token);
  });

  await t.test('rating: only after contacting, one per person, never your own', async () => {
    const rate = (body, token) => call('POST', `/providers/${messId}/rating`, body, token);
    assert.equal((await rate({ stars: 5, visitorId: 'phone-a' })).errorCode, 'CONTACT_FIRST');
    assert.equal((await rate({ stars: 5 }, O)).status, 403);
    assert.equal((await rate({ stars: 9 }, S)).status, 400);
    assert.equal((await rate({ stars: 5 }, S)).ratingAverage, 5);
    assert.equal((await rate({ stars: 3 }, S)).ratingCount, 1);
    await ok('POST', `/providers/${messId}/events`, { type: 'whatsapp', visitorId: 'phone-b' });
    assert.equal((await rate({ stars: 4, visitorId: 'phone-b' })).ratingAverage, 3.5);
    const stats = await ok('GET', '/listing/stats', null, O);
    assert.deepEqual(stats.rating, { average: 3.5, count: 2 });
    const detail = await ok('GET', `/providers/${messId}`);
    assert.equal(detail.provider.ratingAverage, 3.5);
  });

  await t.test('order: server sets the price and it is approved only once', async () => {
    const { plan } = await ok('POST', '/mess/plans', { name: 'Monthly', type: 'Dine In', price: 1800, validity: 30, allowances: [{ mealType: 'Veg', quantity: 2 }], allowancePoints: [{ mealType: 'Veg', points: 1 }] }, O);
    const placed = await ok('POST', '/customer/orders', { planId: plan._id, amount: 1 }, S);
    assert.equal(placed.order.amount, 1800);
    const both = await Promise.all([1, 2].map(() => call('POST', `/mess/orders/${placed.order._id}/decide`, { approve: true }, O)));
    assert.deepEqual(both.map((r) => r.status).sort(), [200, 409]);
    [member] = (await ok('GET', '/mess/customers', null, O)).customers;
    assert.equal(member.balances[0].remaining, 2);
  });

  await t.test('QR: daily code, same tap counts once, no double spending', async () => {
    qr = (await ok('GET', '/mess/qr', null, O)).qr;
    await ok('POST', '/customer/qr/scan', { qr }, S);
    assert.equal((await call('POST', '/customer/qr/scan', { qr: `BTQR.${messId}.${'0'.repeat(24)}` }, S)).errorCode, 'QR_EXPIRED');
    assert.equal((await redeem('x', other.token)).errorCode, 'NO_PLAN');
    assert.equal((await redeem('tap-1')).status, 200);
    assert.equal((await redeem('tap-1')).repeated, true);
    const race = await Promise.all(['tap-2', 'tap-3', 'tap-4'].map((id) => redeem(id)));
    assert.equal(race.filter((r) => r.status === 200).length, 1);
    const [mine] = (await ok('GET', '/customer/memberships', null, S)).memberships;
    assert.equal(mine.balances[0].remaining, 0);
    assert.equal(mine.loyaltyPoints, 2);
    assert.equal((await ok('GET', '/mess/redemptions', null, O)).total, 2);
    assert.equal((await ok('GET', '/customer/meals', null, S)).redemptions.length, 2);
  });

  await t.test('blocked scanner and QR reset stop redeeming', async () => {
    await ok('POST', `/mess/customers/${member._id}/renew`, {}, O);
    await ok('PATCH', `/mess/customers/${member._id}/scanner`, {}, O);
    assert.equal((await redeem('tap-5')).errorCode, 'QR_SCANNER_INACTIVE');
    await ok('PATCH', `/mess/customers/${member._id}/scanner`, {}, O);
    await ok('POST', '/mess/qr/reset', {}, O);
    assert.equal((await redeem('tap-6')).errorCode, 'QR_EXPIRED');
    qr = (await ok('GET', '/mess/qr', null, O)).qr;
  });

  await t.test('validity, expiry and renewal rules', async () => {
    const validity = (days) => ok('POST', `/mess/customers/${member._id}/validity`, { days }, O);
    const expired = (await validity(-200)).membership;
    assert.equal(expired.expired, true);
    assert.equal(expired.balances[0].remaining, 0);
    assert.equal((await redeem('tap-7')).errorCode, 'PLAN_EXPIRED');
    const restored = (await validity(200)).membership;
    assert.equal(restored.balances[0].remaining, 2);
    const added = (await ok('POST', `/mess/customers/${member._id}/renew`, {}, O)).membership;
    assert.equal(added.balances[0].remaining, 4);
    assert.equal(new Date(added.expiryDate) - new Date(restored.expiryDate), 30 * 86400000);
    await validity(-500);
    const fresh = (await ok('POST', `/mess/customers/${member._id}/renew`, {}, O)).membership;
    assert.equal(fresh.balances[0].remaining, 2, 'expired credits must not come back on renewal');
  });

  await t.test('rupee tiffin plan: change of plan, bulk deduction once, delete keeps money', async () => {
    const { plan } = await ok('POST', '/mess/plans', { name: 'Tiffin', type: 'Tiffin System', paymentMode: 'INR_ONLY', price: 500, validity: 30, tiffinAllowances: [{ mealType: 'Lunch', price: 80 }] }, O);
    const switched = (await ok('POST', `/mess/customers/${member._id}/renew`, { planId: plan._id }, O)).membership;
    assert.equal(switched.planName, 'Tiffin');
    assert.equal(switched.inrBalance, 500);
    const runs = await Promise.all([1, 2].map(() => ok('POST', '/mess/tiffin/bulk-deduct', { mealType: 'Lunch' }, O)));
    assert.equal(runs[0].processed + runs[1].processed, 1);
    const balance = async () => (await ok('GET', '/mess/customers', null, O)).customers[0].inrBalance;
    assert.equal(await balance(), 420);
    await ok('DELETE', `/mess/plans/${plan._id}`, null, O);
    assert.equal(await balance(), 420);
  });

  await t.test('permissions and bad input', async () => {
    assert.equal((await call('GET', '/mess/customers', null, S)).status, 403);
    assert.equal((await call('GET', '/mess/customers', null, tiffin.token)).status, 403);
    assert.equal((await call('GET', '/listing/stats')).status, 401);
    assert.equal((await call('POST', '/auth/login', { identifier: { $ne: null }, password: 'secret123' })).status, 400);
    assert.equal((await ok('POST', '/auth/login', { identifier: '+91 90000 00003', password: 'secret123' })).user.name, 'Student');
    assert.equal((await call('GET', '/cron/expiry-notices?key=wrong')).status, 401);
    await ok('GET', `/cron/expiry-notices?key=${encodeURIComponent(process.env.CRON_SECRET)}`);
  });
});
