const admin = require('firebase-admin'); // already initialised in index.js
const { Expo } = require('expo-server-sdk');

const expo = new Expo({ accessToken: process.env.EXPO_ACCESS_TOKEN });

const stringifyData = (data = {}) =>
  Object.fromEntries(Object.entries(data).map(([k, v]) => [k, String(v)]));

/**
 * Sends many push notifications. Works for both Expo tokens (iOS app) and FCM tokens (Android app).
 * items: [{ token, title, body, data }]
 * Never throws - returns { sent, failed, skipped }.
 */
const sendPushBatch = async (items) => {
  let sent = 0;
  let failed = 0;
  let skipped = 0;

  const expoMessages = [];
  const fcmItems = [];

  for (const item of items) {
    if (!item || !item.token || typeof item.token !== 'string') {
      skipped++;
    } else if (Expo.isExpoPushToken(item.token)) {
      expoMessages.push({
        to: item.token,
        sound: 'default',
        title: item.title,
        body: item.body,
        data: item.data || {},
      });
    } else {
      fcmItems.push(item);
    }
  }

  for (const chunk of expo.chunkPushNotifications(expoMessages)) {
    try {
      await expo.sendPushNotificationsAsync(chunk);
      sent += chunk.length;
    } catch (err) {
      console.warn('⚠️ Expo push chunk failed:', err.message);
      failed += chunk.length;
    }
  }

  const FCM_PARALLEL = 20;
  for (let i = 0; i < fcmItems.length; i += FCM_PARALLEL) {
    const group = fcmItems.slice(i, i + FCM_PARALLEL);
    const results = await Promise.allSettled(
      group.map((item) =>
        admin.messaging().send({
          token: item.token,
          notification: { title: item.title, body: item.body },
          data: stringifyData(item.data),
          android: { priority: 'high' },
        })
      )
    );
    results.forEach((r) => (r.status === 'fulfilled' ? sent++ : failed++));
  }

  return { sent, failed, skipped };
};

module.exports = { sendPushBatch };
