
// const express = require('express');
// const app = express();
// require("dotenv").config();
// const stripe = require("stripe")("sk_test_51QcLAFSEdSgPvqXOiNJlXGZM9YmI3dBMLg85xbbtKyV1j62itxlMetUKcYGA5wsmXPRVpbi6S1bE6QObt7qSsaNH00GbFCtPEF");
// const admin = require('firebase-admin');  
// const mongoose = require("mongoose");

// // Firebase Admin Configuration
// const serviceAccount = {
//   type: process.env.FIREBASE_TYPE,
//   project_id: process.env.FIREBASE_PROJECT_ID,
//   private_key_id: process.env.FIREBASE_PRIVATE_KEY_ID,
//   private_key: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
//   client_email: process.env.FIREBASE_CLIENT_EMAIL,
//   client_id: process.env.FIREBASE_CLIENT_ID,
//   auth_uri: process.env.FIREBASE_AUTH_URI,
//   token_uri: process.env.FIREBASE_TOKEN_URI,
//   auth_provider_x509_cert_url: process.env.FIREBASE_AUTH_PROVIDER_X509_CERT_URL,
//   client_x509_cert_url: process.env.FIREBASE_CLIENT_X509_CERT_URL,
//   universe_domain: process.env.FIREBASE_UNIVERSE_DOMAIN
// };


// admin.initializeApp({
//   credential: admin.credential.cert(serviceAccount),
// });
// module.exports = admin;

// // Middleware to parse JSON request body
// app.use(express.json());
// app.use(express.urlencoded({ extended: true }));

// // Enable CORS
// const cors = require('cors');
// app.use(cors());


// // --------------------------- SUPER ADMIN -----------------------------
// // Import Routes
// const superAdminauthRoutes = require('./routes/superAdmin/authRoutes');
// const superAdminStateRoutes = require('./routes/superAdmin/stateRoutes');
// const superAdminTenantRoutes = require('./routes/superAdmin/tenantRoutes');
// const superAdminPaymentRoutes = require("./routes/superAdmin/paymentRoutes");
// const superAdminPlanRoutes = require("./routes/superAdmin/planRoutes");
// const superAdminkeyRoutes = require("./routes/superAdmin/keyRoutes");

// //Admin Routes
// app.use('/api/superadmin', superAdminauthRoutes);  // SuperAdmin Authentication (Register & Login)
// app.use('/api/superadmin', superAdminStateRoutes);  // SuperAdmin State
// app.use('/api/superadmin', superAdminTenantRoutes);  // SuperAdmin Tenants
// app.use('/api/superadmin', superAdminPaymentRoutes);  // SuperAdmin Payment Routes
// app.use('/api/superadmin', superAdminPlanRoutes);  // SuperAdmin Plan
// app.use('/api/superadmin', superAdminkeyRoutes);  // SuperAdmin Key


// // -----------------------------------------------------------------------
// // ----------------------------- ADMIN -----------------------------------
// // Import Routes
// const adminauthRoutes = require('./routes/admin/authRoutes');
// const adminMealPlan = require("./routes/admin/mealPlanRoutes")
// const deliveryRoutes = require("./routes/admin/deliveryRoutes")
// const customerRoutes = require("./routes/admin/customerRoutes")
// const mealExpenseRoutes = require("./routes/admin/expenseRoutes")
// const attandanceRoutes = require("./routes/admin/attandanceRoutes")
// const todayMealRoutes = require("./routes/admin/todayMealRoutes")
// const dashboardRoutes = require("./routes/admin/dashboardRoutes")
// const paymentRoutes = require("./routes/admin/paymentRoutes")


// //Admin Routes
// app.use('/api/admin', adminauthRoutes);  // Admin Authentication (Register & Login)
// app.use('/api/admin', adminMealPlan);  // Admin create Meal Plan
// app.use('/api/admin', deliveryRoutes);  // Admin getDeliveryUser
// app.use('/api/admin', customerRoutes);  // Admin Customers
// app.use('/api/admin', mealExpenseRoutes);  // Admin mealExpenseTracker
// app.use('/api/admin', attandanceRoutes);  // Admin Employee Attandance
// app.use('/api/admin', todayMealRoutes);  // Admin Todays Meal
// app.use('/api/admin', dashboardRoutes);  // Admin Dashboard Data
// app.use('/api/admin', paymentRoutes);  // Admin Dashboard Data

// // -----------------------------------------------------------------------



// // ----------------------------- User -----------------------------------
// // Import Routes
// const userauthRoutes = require('./routes/user/authRoutes');
// const userMealPurchaseRoutes = require('./routes/user/mealRoutes');
// const userdeliveryRoute = require('./routes/user/deliveryRoutes');
// const userDataRoutes = require('./routes/user/userDataRoutes');
// const userPaymentRoute = require('./routes/user/paymentRoutes');
// const userMailRoute = require('./routes/user/emailRoute');
// const userPaymentTestingRoute = require('./routes/user/testingPaymentRoutes');


// //User Routes
// app.use('/api/user', userauthRoutes);  // User Authentication (Register & Login)
// app.use("/api/user",userDataRoutes)
// app.use('/api/user', userMealPurchaseRoutes);  // MealPlanPurchase
// app.use('/api/user', userdeliveryRoute);  // Deliveiresget
// app.use('/api/user', userMailRoute);  // Send Mail
// app.use('/api/user/payment', userPaymentRoute);  // Payment

// app.use('/api/user/testingPayment', userPaymentTestingRoute);  // Payment Testing

// // -----------------------------------------------------------------------


// // ----------------------------- Delivery -----------------------------------
// // Import Routes
// const delvieryuserauthRoutes = require('./routes/delivery/authRoutes');
// // const userMealPurchaseRoutes = require('./routes/user/mealRoutes');


// //User Routes
// app.use('/api/delivery', delvieryuserauthRoutes);  // User Authentication (Register)
// // app.use('/api/delivery', userMealPurchaseRoutes);  // MealPlanPurchase

// // -----------------------------------------------------------------------



// //Direct notification
// const sendNotificationToUser = async (req, res) => {
//   console.log("Send Notification to User");
//   const { fcmToken, message } = req.body;
//   console.log("FCM Token:", fcmToken);
//   console.log("Message:", message);

//   try {
//     if (!fcmToken || !message) {
//       return res.status(400).json({
//         success: false,
//         message: "FCM token and message are required",
//       });
//     }

//     const payload = {
//       notification: {
//         title: 'Meal Notification',
//         body: message,
//       },
//     };

//     // Send the message to the specific user using their FCM token
//     const response = await admin.messaging().send({
//       token: fcmToken,
//       notification: payload.notification,
//     });

//     console.log('Successfully sent message:', response);

//     return res.status(200).json({
//       success: true,
//       message: "Notification sent successfully!",
//     });
//   } catch (error) {
//     console.error('Error sending notification:', error);
//     return res.status(500).json({
//       success: false,
//       message: "Error sending notification",
//     });
//   }

// };

// app.post('/api/send-notification-to-user', sendNotificationToUser);



// // Default route
// app.get("/", (req, res) => {
//   res.send(`<h1>This is HOMEPAGE</h1>`);
// });

// // Connect to the database
// const connect = async () => {
//   try {
//     // console.log("MONGODB_URL", process.env.BASE_MONGO_URI);
//     await mongoose.connect(`${process.env.BASE_MONGO_URI}superadmin-db`);
//     console.log('MongoDB Connected');
//   } catch (error) {
//     console.error('Error connecting to MongoDB:', error);
//     process.exit(1); // Exit process with failure
//   }
// };
// connect();


// app.listen(process.env.PORT, () => {
//   console.log(`Server is started at port ${process.env.PORT} successfully`);
// });

// module.exports = app; 



const express = require('express');
const app = express();
require("dotenv").config();
const stripe = require("stripe")("sk_test_51QcLAFSEdSgPvqXOiNJlXGZM9YmI3dBMLg85xbbtKyV1j62itxlMetUKcYGA5wsmXPRVpbi6S1bE6QObt7qSsaNH00GbFCtPEF");
const admin = require('firebase-admin');  
const mongoose = require("mongoose");

// Firebase Admin Configuration
const serviceAccount = {
  type: process.env.FIREBASE_TYPE,
  project_id: process.env.FIREBASE_PROJECT_ID,
  private_key_id: process.env.FIREBASE_PRIVATE_KEY_ID,
  private_key: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
  client_email: process.env.FIREBASE_CLIENT_EMAIL,
  client_id: process.env.FIREBASE_CLIENT_ID,
  auth_uri: process.env.FIREBASE_AUTH_URI,
  token_uri: process.env.FIREBASE_TOKEN_URI,
  auth_provider_x509_cert_url: process.env.FIREBASE_AUTH_PROVIDER_X509_CERT_URL,
  client_x509_cert_url: process.env.FIREBASE_CLIENT_X509_CERT_URL,
  universe_domain: process.env.FIREBASE_UNIVERSE_DOMAIN
};


admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});
module.exports = admin;


// Add this at the top of your file
const crypto = require("crypto");

// Middleware to capture raw body BEFORE express.json()
// const rawBodyMiddleware = (req, res, next) => {
//     let data = '';
//     req.setEncoding('utf8');
//     req.on('data', (chunk) => {
//         data += chunk;
//     });
//     req.on('end', () => {
//         req.rawBody = data;
//         next();
//     });
// };

// const rawBodyMiddleware = (req, res, next) => {
//   let data = [];
//   req.on('data', chunk => {
//       data.push(chunk);
//   });
//   req.on('end', () => {
//       req.rawBody = Buffer.concat(data).toString('utf8');
//       next();
//   });
// };

app.use((req, res, next) => {
  if (req.originalUrl === '/api/user/testingPayment/cashfree-webhook') {
      // Let the webhook middleware handle raw body
      next();
  } else {
      // For other routes, use standard JSON parsing
      express.json()(req, res, next);
  }
});

app.post('/api/user/testingPayment/cashfree-webhook', (req, res) => {
  const chunks = [];
  
  console.log("API hit!");
  req.on('data', chunk => chunks.push(chunk));
  req.on('end', async () => {
    try {
      const rawBody = Buffer.concat(chunks).toString('utf8');
      console.log("rawBody: ",rawBody);
      const signature = req.headers['x-webhook-signature'];
      
      // 1. Verify signature exists
      if (!signature) {
        console.error('🚨 Missing webhook signature');
        return res.status(401).send('Unauthorized');
      }

      // 2. Compute HMAC
      const hmac = crypto.createHmac('sha256', process.env.PG_SECRET_KEY)
                       .update(rawBody)
                       .digest('base64');

      console.log("hmac: ",hmac);
      console.log("signature: ",signature);
      // 3. Validate signature
      if (hmac !== signature) {
        console.error('❌ Invalid signature');
        return res.status(401).send('Unauthorized');
      }
      console.log("Verified Successfully!");

      // 4. Process webhook (parse only AFTER verification)
      const event = JSON.parse(rawBody);
      console.log('✅ Valid webhook:', event.event_type);
      
      // 5. Respond immediately
      res.status(200).send('OK');
      
      // 6. Process asynchronously (optional)
      handleWebhookEvent(event);
      
    } catch (error) {
      console.error('Webhook processing error:', error);
      res.status(500).send('Server Error');
    }
  });
});


// Middleware to parse JSON request body
// Apply middleware in THIS ORDER:
// app.use(rawBodyMiddleware); 
// app.use(express.json());
// app.use(express.urlencoded({ extended: true }));

// Enable CORS
const cors = require('cors');
app.use(cors());


// --------------------------- SUPER ADMIN -----------------------------
// Import Routes
const superAdminauthRoutes = require('./routes/superAdmin/authRoutes');
const superAdminStateRoutes = require('./routes/superAdmin/stateRoutes');
const superAdminTenantRoutes = require('./routes/superAdmin/tenantRoutes');
const superAdminPaymentRoutes = require("./routes/superAdmin/paymentRoutes");
const superAdminPlanRoutes = require("./routes/superAdmin/planRoutes");
const superAdminkeyRoutes = require("./routes/superAdmin/keyRoutes");

//Admin Routes
app.use('/api/superadmin', superAdminauthRoutes);  // SuperAdmin Authentication (Register & Login)
app.use('/api/superadmin', superAdminStateRoutes);  // SuperAdmin State
app.use('/api/superadmin', superAdminTenantRoutes);  // SuperAdmin Tenants
app.use('/api/superadmin', superAdminPaymentRoutes);  // SuperAdmin Payment Routes
app.use('/api/superadmin', superAdminPlanRoutes);  // SuperAdmin Plan
app.use('/api/superadmin', superAdminkeyRoutes);  // SuperAdmin Key


// -----------------------------------------------------------------------
// ----------------------------- ADMIN -----------------------------------
// Import Routes
const adminauthRoutes = require('./routes/admin/authRoutes');
const adminMealPlan = require("./routes/admin/mealPlanRoutes")
const deliveryRoutes = require("./routes/admin/deliveryRoutes")
const customerRoutes = require("./routes/admin/customerRoutes")
const mealExpenseRoutes = require("./routes/admin/expenseRoutes")
const attandanceRoutes = require("./routes/admin/attandanceRoutes")
const todayMealRoutes = require("./routes/admin/todayMealRoutes")
const dashboardRoutes = require("./routes/admin/dashboardRoutes")
const paymentRoutes = require("./routes/admin/paymentRoutes")


//Admin Routes
app.use('/api/admin', adminauthRoutes);  // Admin Authentication (Register & Login)
app.use('/api/admin', adminMealPlan);  // Admin create Meal Plan
app.use('/api/admin', deliveryRoutes);  // Admin getDeliveryUser
app.use('/api/admin', customerRoutes);  // Admin Customers
app.use('/api/admin', mealExpenseRoutes);  // Admin mealExpenseTracker
app.use('/api/admin', attandanceRoutes);  // Admin Employee Attandance
app.use('/api/admin', todayMealRoutes);  // Admin Todays Meal
app.use('/api/admin', dashboardRoutes);  // Admin Dashboard Data
app.use('/api/admin', paymentRoutes);  // Admin Dashboard Data

// -----------------------------------------------------------------------



// ----------------------------- User -----------------------------------
// Import Routes
const userauthRoutes = require('./routes/user/authRoutes');
const userMealPurchaseRoutes = require('./routes/user/mealRoutes');
const userdeliveryRoute = require('./routes/user/deliveryRoutes');
const userDataRoutes = require('./routes/user/userDataRoutes');
const userPaymentRoute = require('./routes/user/paymentRoutes');
const userMailRoute = require('./routes/user/emailRoute');
const userPaymentTestingRoute = require('./routes/user/testingPaymentRoutes');


//User Routes
app.use('/api/user', userauthRoutes);  // User Authentication (Register & Login)
app.use("/api/user",userDataRoutes)
app.use('/api/user', userMealPurchaseRoutes);  // MealPlanPurchase
app.use('/api/user', userdeliveryRoute);  // Deliveiresget
app.use('/api/user', userMailRoute);  // Send Mail
app.use('/api/user/payment', userPaymentRoute);  // Payment

app.use('/api/user/testingPayment', userPaymentTestingRoute);  // Payment Testing

// -----------------------------------------------------------------------


// ----------------------------- Delivery -----------------------------------
// Import Routes
const delvieryuserauthRoutes = require('./routes/delivery/authRoutes');
// const userMealPurchaseRoutes = require('./routes/user/mealRoutes');


//User Routes
app.use('/api/delivery', delvieryuserauthRoutes);  // User Authentication (Register)
// app.use('/api/delivery', userMealPurchaseRoutes);  // MealPlanPurchase

// -----------------------------------------------------------------------



//Direct notification
const sendNotificationToUser = async (req, res) => {
  console.log("Send Notification to User");
  const { fcmToken, message } = req.body;
  console.log("FCM Token:", fcmToken);
  console.log("Message:", message);

  try {
    if (!fcmToken || !message) {
      return res.status(400).json({
        success: false,
        message: "FCM token and message are required",
      });
    }

    const payload = {
      notification: {
        title: 'Meal Notification',
        body: message,
      },
    };

    // Send the message to the specific user using their FCM token
    const response = await admin.messaging().send({
      token: fcmToken,
      notification: payload.notification,
    });

    console.log('Successfully sent message:', response);

    return res.status(200).json({
      success: true,
      message: "Notification sent successfully!",
    });
  } catch (error) {
    console.error('Error sending notification:', error);
    return res.status(500).json({
      success: false,
      message: "Error sending notification",
    });
  }

};

app.post('/api/send-notification-to-user', sendNotificationToUser);



// Default route
app.get("/", (req, res) => {
  res.send(`<h1>This is HOMEPAGE</h1>`);
});

// Connect to the database
const connect = async () => {
  try {
    // console.log("MONGODB_URL", process.env.BASE_MONGO_URI);
    await mongoose.connect(`${process.env.BASE_MONGO_URI}superadmin-db`);
    console.log('MongoDB Connected');
  } catch (error) {
    console.error('Error connecting to MongoDB:', error);
    process.exit(1); // Exit process with failure
  }
};
connect();


app.listen(process.env.PORT, () => {
  console.log(`Server is started at port ${process.env.PORT} successfully`);
});

module.exports = app; 
