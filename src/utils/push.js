const { Expo } = require('expo-server-sdk');

const expo = new Expo({ accessToken: process.env.EXPO_ACCESS_TOKEN });
let firebase = null;

// Rebuilds the key's line breaks, which are easily lost when it is pasted into a settings file.
const privateKey = (value = '') => {
  const body = value.replace(/\\n/g, '').replace(/-----[A-Z ]+-----/g, '').replace(/[^A-Za-z0-9+/=]/g, '');
  return `-----BEGIN PRIVATE KEY-----\n${(body.match(/.{1,64}/g) || []).join('\n')}\n-----END PRIVATE KEY-----\n`;
};

const getFirebase = () => {
  if (firebase) return firebase;
  const admin = require('firebase-admin');
  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: privateKey(process.env.FIREBASE_PRIVATE_KEY),
      }),
    });
  }
  firebase = admin;
  return admin;
};

// Best effort: works for Expo tokens (iOS app) and FCM tokens (Android app). Never throws.
const notify = async (token, title, body, data = {}) => {
  if (!token || process.env.DISABLE_PUSH === '1') return false;
  const strings = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, String(v)]));
  try {
    if (Expo.isExpoPushToken(token)) {
      const [ticket] = await expo.sendPushNotificationsAsync([{ to: token, sound: 'default', title, body, data: strings }]);
      if (ticket.status === 'error') throw new Error(ticket.message);
    } else {
      await getFirebase().messaging().send({ token, notification: { title, body }, data: strings, android: androidOptions });
    }
    console.log(`Notification sent: ${title}`);
    return true;
  } catch (error) {
    console.warn('Push failed:', error.message);
    return false;
  }
};

const androidOptions = { priority: 'high', notification: { channelId: 'default', sound: 'default' } };

// Android (Firebase) messages in batches of 500. Returns the tokens that no longer exist.
const notifyAndroid = async (messages) => {
  const dead = [];
  for (let i = 0; i < messages.length; i += 500) {
    const batch = messages.slice(i, i + 500);
    const { responses } = await getFirebase().messaging().sendEach(batch.map(({ to, title, body, data = {} }) => (
      { token: to, notification: { title, body }, data, android: androidOptions }
    )));
    responses.forEach((response, j) => {
      if (response.success) return;
      console.warn('Push rejected:', response.error.message);
      if (response.error.code === 'messaging/registration-token-not-registered') dead.push(batch[j].to);
    });
  }
  return dead;
};

// Many messages at once. Returns the tokens that no longer exist, so they can be forgotten.
const notifyMany = async (messages) => {
  const dead = [];
  const valid = messages.filter((message) => Expo.isExpoPushToken(message.to));
  if (process.env.DISABLE_PUSH === '1') return dead;
  const android = messages.filter((message) => !Expo.isExpoPushToken(message.to));
  try {
    if (android.length) dead.push(...await notifyAndroid(android));
  } catch (error) {
    console.warn('Android push failed:', error.message);
  }
  try {
    for (const chunk of expo.chunkPushNotifications(valid.map((message) => ({ sound: 'default', ...message })))) {
      const tickets = await expo.sendPushNotificationsAsync(chunk);
      tickets.forEach((ticket, i) => {
        if (ticket.status !== 'error') return;
        console.warn('Push rejected:', ticket.message);
        if (ticket.details?.error === 'DeviceNotRegistered') dead.push(chunk[i].to);
      });
    }
    console.log(`Notifications sent: ${valid.length}`);
  } catch (error) {
    console.warn('Push failed:', error.message);
  }
  return dead;
};

module.exports = { notify, notifyMany, privateKey };
