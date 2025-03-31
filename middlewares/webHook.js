// require("dotenv").config();
// const crypto = require("crypto");
// const express = require("express");
// const axios = require("axios");

// const router = express.Router();

// const CASHFREE_APP_ID = process.env.PG_CLIENT_ID;
// const CASHFREE_SECRET_KEY = process.env.PG_SECRET_KEY; 
// const BASE_URL = process.env.CASHFREE_BASE_URL;


// exports.cashfreeWebhookMiddleware = async (req, res, next) => {
//     try {
//         console.log("Webhook Middleware triggered!", req.body);

//         // ✅ Signature Verification (SHA256)
//         const clientSecret = process.env.PG_SECRET_KEY;
//         const requestBody = JSON.stringify(req.body);
//         const generatedHash = crypto.createHmac("sha256", clientSecret)
//             .update(requestBody)
//             .digest("hex");

//         if (generatedHash !== req.headers["x-webhook-signature"]) {
//             console.error("❌ Invalid webhook signature");
//             return res.status(401).json({ message: "Unauthorized request" });
//         }

//         console.log("✅ Webhook signature verified successfully!");

//         // ✅ Verify Payment Status
//         const { order_id } = req.body;
//         const verifyResponse = await fetch(`${BASE_URL}/pg/orders/${order_id}/payments`, {
//             method: "GET",
//             headers: {
//                 "x-client-id": CASHFREE_APP_ID,
//                 "x-client-secret": CASHFREE_SECRET_KEY,
//                 "x-api-version": "2022-09-01",
//             },
//         });

//         const verifyData = await verifyResponse.json();
//         if (!Array.isArray(verifyData)) {
//             return res.status(500).json({ success: false, message: "Invalid response from Cashfree" });
//         }

//         const isPaymentSuccessful = verifyData.some(payment => payment.payment_status === "SUCCESS");
//         if (!isPaymentSuccessful) {
//             console.log("❌ Payment failed.");
//             return res.status(400).json({ success: false, message: "Payment verification failed" });
//         }

//         console.log(`✅ Payment successful for Order ID: ${order_id}`);

//         //store the order_id in the req.
//         req.order_id = order_id;

//         next(); // Proceed to controller
//     } catch (error) {
//         console.error("❌ Error verifying webhook:", error);
//         return res.status(500).json({ success: false, message: "Internal server error" });
//     }
// };



// require("dotenv").config();
// const crypto = require("crypto");
// const express = require("express");
// const axios = require("axios");

// const router = express.Router();

// const CASHFREE_APP_ID = process.env.PG_CLIENT_ID;
// const CASHFREE_SECRET_KEY = process.env.PG_SECRET_KEY;
// const BASE_URL = process.env.CASHFREE_BASE_URL;

// // ✅ Middleware to Parse JSON (Required for Webhooks)
// router.use(express.json());

// exports.cashfreeWebhookMiddleware = async (req, res, next) => {
//     try {
//         console.log("✅ Webhook Middleware triggered Triggered!", req.body);
//         console.log('Webhook Headers:', req.headers);

//         // 🛑 If no body received, return error
//         if (!req.body) {
//             console.error("❌ Webhook body is empty!");
//             return res.status(400).json({ message: "Bad Request: Empty body" });
//         }

//         // ✅ Signature Verification (SHA256)
//         const clientSecret = process.env.PG_SECRET_KEY;
//         const requestBody = JSON.stringify(req.body);

//         const generatedHash = crypto.createHmac("sha256", clientSecret)
//             .update(requestBody)
//             .digest("base64");

//         const receivedSignature = req.headers["x-webhook-signature"];

//         console.log("generatedHash: ",generatedHash);
//         console.log("generatedHash: ",receivedSignature);

//         if (generatedHash !== receivedSignature) {
//             console.error("❌ Invalid webhook signature");
//             return res.status(401).json({ message: "Unauthorized request" });
//         }

//         console.log("✅ Webhook signature verified successfully!");

//         // ✅ Extract payment details
//         const { order_id, order_status, order_meta } = req.body;

//         if (order_status !== "PAID") {
//             console.log(`❌ Payment for order ${order_id} is NOT successful. Status: ${order_status}`);
//             return res.status(400).json({ success: false, message: "Payment not successful" });
//         }

//         // ✅ Verify Payment Status via Cashfree API
//         const verifyResponse = await axios.get(`${BASE_URL}/pg/orders/${order_id}/payments`, {
//             headers: {
//                 "x-client-id": CASHFREE_APP_ID,
//                 "x-client-secret": CASHFREE_SECRET_KEY,
//                 "x-api-version": "2023-08-01",
//             },
//         });

//         const verifyData = verifyResponse.data;

//         if (!verifyData || !Array.isArray(verifyData.payments)) {
//             return res.status(500).json({ success: false, message: "Invalid response from Cashfree" });
//         }

//         const isPaymentSuccessful = verifyData.payments.some(payment => payment.payment_status === "SUCCESS");
//         if (!isPaymentSuccessful) {
//             console.log("❌ Payment verification failed.");
//             return res.status(400).json({ success: false, message: "Payment verification failed" });
//         }

//         console.log(`✅ Payment verified for Order ID: ${order_id}`);

//         // ✅ Extract Business Logic Data
//         const { tenantId, mealId, stateName } = order_meta;

//         // 🛑 Ensure these values exist
//         if (!tenantId || !mealId || !stateName) {
//             console.error("❌ Missing order_meta values.");
//             return res.status(400).json({ success: false, message: "Missing required metadata" });
//         }

//         console.log(`✅ Processing Order: Tenant: ${tenantId}, Meal: ${mealId}, State: ${stateName}`);

//         // Store `order_id` in the request for further processing
//         req.order_id = order_id;
//         req.tenantId = tenantId;
//         req.mealId = mealId;
//         req.stateName = stateName;

//         next(); // Pass control to the next function (business logic)
//     } catch (error) {
//         console.error("❌ Error in webhook processing:", error.message || error);
//         return res.status(500).json({ success: false, message: "Internal server error" });
//     }
// };


// require("dotenv").config();
// const crypto = require("crypto");
// const express = require("express");
// const axios = require("axios");

// const router = express.Router();

// const CASHFREE_APP_ID = process.env.PG_CLIENT_ID;
// const CASHFREE_SECRET_KEY = process.env.PG_SECRET_KEY;
// const BASE_URL = process.env.CASHFREE_BASE_URL;

// // Middleware to parse JSON
// router.use(express.json());

// exports.cashfreeWebhookMiddleware = async (req, res, next) => {
//   try {
//     console.log("✅ Webhook Triggered!", req.body);
//     console.log("Webhook Headers:", req.headers);

//     if (!req.body) {
//       console.error("❌ Webhook body is empty!");
//       return res.status(400).json({ message: "Bad Request: Empty body" });
//     }

//     const clientSecret = process.env.PG_SECRET_KEY;
//     const requestBody = JSON.stringify(req.body);

//     // Debug: Log the exact string being hashed
//     console.log("Request Body for Hashing:", requestBody);

//     const generatedHash = crypto
//       .createHmac("sha256", clientSecret)
//       .update(requestBody)
//       .digest("base64"); // Changed to Base64

//     const receivedSignature = req.headers["x-webhook-signature"];

//     console.log("Generated Hash (Base64):", generatedHash);
//     console.log("Received Signature:", receivedSignature);

//     if (generatedHash !== receivedSignature) {
//       console.error("❌ Invalid webhook signature");
//       return res.status(401).json({ message: "Unauthorized request" });
//     }

//     console.log("✅ Webhook signature verified successfully!");

//     const { order_id, order_status, order_meta } = req.body;

//     if (order_status !== "PAID") {
//       console.log(`❌ Payment for order ${order_id} is NOT successful. Status: ${order_status}`);
//       return res.status(400).json({ success: false, message: "Payment not successful" });
//     }

//     // Verify Payment Status via Cashfree API
//     const verifyResponse = await axios.get(`${BASE_URL}/pg/orders/${order_id}/payments`, {
//       headers: {
//         "x-client-id": CASHFREE_APP_ID,
//         "x-client-secret": CASHFREE_SECRET_KEY,
//         "x-api-version": "2022-09-01", // Note: Using 2022-09-01 here, not 2023-08-01
//       },
//     });

//     const verifyData = verifyResponse.data;

//     if (!verifyData || !Array.isArray(verifyData)) { // Adjusted for payments array
//       return res.status(500).json({ success: false, message: "Invalid response from Cashfree" });
//     }

//     const isPaymentSuccessful = verifyData.some(payment => payment.payment_status === "SUCCESS");
//     if (!isPaymentSuccessful) {
//       console.log("❌ Payment verification failed.");
//       return res.status(400).json({ success: false, message: "Payment verification failed" });
//     }

//     console.log(`✅ Payment verified for Order ID: ${order_id}`);

//     const { tenantId, mealId, stateName } = order_meta || {};

//     if (!tenantId || !mealId || !stateName) {
//       console.error("❌ Missing order_meta values.");
//       return res.status(400).json({ success: false, message: "Missing required metadata" });
//     }

//     console.log(`✅ Processing Order: Tenant: ${tenantId}, Meal: ${mealId}, State: ${stateName}`);

//     req.order_id = order_id;
//     req.tenantId = tenantId;
//     req.mealId = mealId;
//     req.stateName = stateName;

//     next();
//   } catch (error) {
//     console.error("❌ Error in webhook processing:", error.message || error);
//     return res.status(500).json({ success: false, message: "Internal server error" });
//   }
// };

// require("dotenv").config();
// const crypto = require("crypto");
// const express = require("express");
// const axios = require("axios");

// const router = express.Router();

// const CASHFREE_APP_ID = process.env.PG_CLIENT_ID;
// const CASHFREE_SECRET_KEY = process.env.PG_SECRET_KEY;
// const BASE_URL = process.env.CASHFREE_BASE_URL;

// // Middleware to parse JSON
// router.use(express.json());

// exports.cashfreeWebhookMiddleware = async (req, res, next) => {
//   try {
//     console.log("✅ Webhook Triggered!", req.body);
//     console.log("Webhook Headers:", req.headers);

//     if (!req.body) {
//       console.error("❌ Webhook body is empty!");
//       return res.status(400).json({ message: "Bad Request: Empty body" });
//     }

//     const clientSecret = process.env.PG_SECRET_KEY;
//     const requestBody = req.rawBody || req.body.toString(); // Use raw body

//     // Debug: Log the exact string being hashed
//     console.log("Request Body for Hashing:", requestBody);

//     const generatedHash = crypto
//     .createHmac("sha256", clientSecret)
//     .update(requestBody)
//     .digest("hex"); // Hexadecimal encoding
  
//   const receivedSignature = req.headers["x-webhook-signature"];
  
//   // Convert received signature from Base64 to hexadecimal
//   const receivedSignatureHex = Buffer.from(receivedSignature, "base64").toString("hex");
  
//   console.log("Generated Hash (Hex):", generatedHash);
//   console.log("Received Signature (Hex):", receivedSignatureHex);
  
//   if (!crypto.timingSafeEqual(Buffer.from(generatedHash, "hex"), Buffer.from(receivedSignatureHex, "hex"))) {
//     console.error("❌ Invalid webhook signature");
//     return res.status(401).json({ message: "Unauthorized request" });
//   }

//     console.log("✅ Webhook signature verified successfully!");

//     const { order_id, order_status, order_meta } = req.body;

//     if (order_status !== "PAID") {
//       console.log(`❌ Payment for order ${order_id} is NOT successful. Status: ${order_status}`);
//       return res.status(400).json({ success: false, message: "Payment not successful" });
//     }

//     // Verify Payment Status via Cashfree API
//     const verifyResponse = await axios.get(`${BASE_URL}/pg/orders/${order_id}/payments`, {
//       headers: {
//         "x-client-id": CASHFREE_APP_ID,
//         "x-client-secret": CASHFREE_SECRET_KEY,
//         "x-api-version": "2022-09-01", // Note: Using 2022-09-01 here, not 2023-08-01
//       },
//     });

//     const verifyData = verifyResponse.data;

//     if (!verifyData || !Array.isArray(verifyData)) { // Adjusted for payments array
//       return res.status(500).json({ success: false, message: "Invalid response from Cashfree" });
//     }

//     const isPaymentSuccessful = verifyData.some(payment => payment.payment_status === "SUCCESS");
//     if (!isPaymentSuccessful) {
//       console.log("❌ Payment verification failed.");
//       return res.status(400).json({ success: false, message: "Payment verification failed" });
//     }

//     console.log(`✅ Payment verified for Order ID: ${order_id}`);

//     const { tenantId, mealId, stateName } = order_meta || {};

//     if (!tenantId || !mealId || !stateName) {
//       console.error("❌ Missing order_meta values.");
//       return res.status(400).json({ success: false, message: "Missing required metadata" });
//     }

//     console.log(`✅ Processing Order: Tenant: ${tenantId}, Meal: ${mealId}, State: ${stateName}`);

//     req.order_id = order_id;
//     req.tenantId = tenantId;
//     req.mealId = mealId;
//     req.stateName = stateName;

//     next();
//   } catch (error) {
//     console.error("❌ Error in webhook processing:", error.message || error);
//     return res.status(500).json({ success: false, message: "Internal server error" });
//   }
// };

// require("dotenv").config();
// const crypto = require("crypto");
// const express = require("express");
// const axios = require("axios");

// const router = express.Router();

// const CASHFREE_APP_ID = process.env.PG_CLIENT_ID;
// const CASHFREE_SECRET_KEY = process.env.PG_SECRET_KEY;
// const BASE_URL = process.env.CASHFREE_BASE_URL;

// // Middleware to parse raw JSON
// router.use(express.raw({ type: 'application/json' })); // Important!

// exports.cashfreeWebhookMiddleware = async (req, res, next) => {
//   try {
//     console.log("✅ Webhook Triggered!", req.body);
//     console.log("Webhook Headers:", req.headers);

//     if (!req.body) {
//       console.error("❌ Webhook body is empty!");
//       return res.status(400).json({ message: "Bad Request: Empty body" });
//     }

//     const clientSecret = process.env.PG_SECRET_KEY;
//     const requestBody = req.body.toString(); // Get raw body as string

//     // Debug: Log the exact string being hashed
//     console.log("Request Body for Hashing:", requestBody);

//     const generatedHash = crypto
//       .createHmac("sha256", clientSecret)
//       .update(requestBody)
//       .digest("hex");

//     const receivedSignature = req.headers["x-webhook-signature"];

//     // Convert received signature from Base64 to hexadecimal
//     const receivedSignatureHex = Buffer.from(receivedSignature, "base64").toString("hex");

//     console.log("Generated Hash (Hex):", generatedHash);
//     console.log("Received Signature (Hex):", receivedSignatureHex);

//     if (!crypto.timingSafeEqual(Buffer.from(generatedHash, "hex"), Buffer.from(receivedSignatureHex, "hex"))) {
//       console.error("❌ Invalid webhook signature");
//       return res.status(401).json({ message: "Unauthorized request" });
//     }

//     console.log("✅ Webhook signature verified successfully!");

//     const { order_id, order_status, order_meta } = JSON.parse(requestBody); // Parse JSON from raw string

//     if (order_status !== "PAID") {
//       console.log(`❌ Payment for order ${order_id} is NOT successful. Status: ${order_status}`);
//       return res.status(400).json({ success: false, message: "Payment not successful" });
//     }

//     // Verify Payment Status via Cashfree API
//     const verifyResponse = await axios.get(`${BASE_URL}/pg/orders/${order_id}/payments`, {
//       headers: {
//         "x-client-id": CASHFREE_APP_ID,
//         "x-client-secret": CASHFREE_SECRET_KEY,
//         "x-api-version": "2022-09-01",
//       },
//     });

//     const verifyData = verifyResponse.data;

//     if (!verifyData || !Array.isArray(verifyData)) {
//       return res.status(500).json({ success: false, message: "Invalid response from Cashfree" });
//     }

//     const isPaymentSuccessful = verifyData.some(payment => payment.payment_status === "SUCCESS");
//     if (!isPaymentSuccessful) {
//       console.log("❌ Payment verification failed.");
//       return res.status(400).json({ success: false, message: "Payment verification failed" });
//     }

//     console.log(`✅ Payment verified for Order ID: ${order_id}`);

//     const { tenantId, mealId, stateName } = order_meta || {};

//     if (!tenantId || !mealId || !stateName) {
//       console.error("❌ Missing order_meta values.");
//       return res.status(400).json({ success: false, message: "Missing required metadata" });
//     }

//     console.log(`✅ Processing Order: Tenant: ${tenantId}, Meal: ${mealId}, State: ${stateName}`);

//     req.order_id = order_id;
//     req.tenantId = tenantId;
//     req.mealId = mealId;
//     req.stateName = stateName;

//     next();
//   } catch (error) {
//     console.error("❌ Error in webhook processing:", error.message || error);
//     return res.status(500).json({ success: false, message: "Internal server error" });
//   }
// };

// require("dotenv").config();
// const crypto = require("crypto");
// const axios = require("axios");

// const CASHFREE_APP_ID = process.env.PG_CLIENT_ID;
// const CASHFREE_SECRET_KEY = process.env.PG_SECRET_KEY;
// const BASE_URL = process.env.CASHFREE_BASE_URL;

// exports.cashfreeWebhookMiddleware = async (req, res, next) => {
//   try {
//     console.log("✅ Webhook Triggered!", req.body);
//     console.log("Webhook Headers:", req.headers);

//     console.log("Raw Request Body (Buffer):", req.body);
//     console.log("Raw Request Body (String):", req.body.toString());

//     if (!req.body) {
//       console.error("❌ Webhook body is empty!");
//       return res.status(400).json({ message: "Bad Request: Empty body" });
//     }

//     const clientSecret = process.env.PG_SECRET_KEY;
//     const requestBody = req.body.toString(); // Get raw body as string

//     // Debug: Log the exact string being hashed
//     console.log("Request Body for Hashing:", requestBody);

//     const generatedHash = crypto
//       .createHmac("sha256", clientSecret)
//       .update(requestBody)
//       .digest("hex");

//     const receivedSignature = req.headers["x-webhook-signature"];

//     // Convert received signature from Base64 to hexadecimal
//     const receivedSignatureHex = Buffer.from(receivedSignature, "base64").toString("hex");

//     console.log("Generated Hash (Hex):", generatedHash);
//     console.log("Received Signature (Hex):", receivedSignatureHex);

//     if (!crypto.timingSafeEqual(Buffer.from(generatedHash, "hex"), Buffer.from(receivedSignatureHex, "hex"))) {
//       console.error("❌ Invalid webhook signature");
//       return res.status(401).json({ message: "Unauthorized request" });
//     }

//     console.log("✅ Webhook signature verified successfully!");

//     const { order_id, order_status, order_meta } = JSON.parse(requestBody); // Parse JSON from raw string

//     // ... (rest of your code)

//   } catch (error) {
//     // ... (error handling)
//   }
// };


// cashfreeWebhookMiddleware.js (Conceptual - Requires Cashfree Docs)


require("dotenv").config();
const crypto = require("crypto");

exports.cashfreeWebhookMiddleware = (req, res, next) => {
    // Skip body parsing for non-POST requests
    if (req.method !== 'POST') return next();

    let chunks = [];
    req.on('data', chunk => chunks.push(chunk));
    req.on('end', () => {
        try {
            const rawBody = Buffer.concat(chunks).toString('utf8');
            console.log("rawBody: ",rawBody);
            // Verify signature exists
            const signature = req.headers['x-webhook-signature'];
            if (!signature) {
                console.error('⚠️ Missing webhook signature');
                return res.status(401).json({ error: 'Unauthorized' });
            }

            // Compute signature
            const computedSignature = crypto
                .createHmac('sha256', process.env.PG_SECRET_KEY)
                .update(rawBody)
                .digest('base64');

            // Validate signature
            if (computedSignature !== signature) {
                console.error('❌ Invalid signature');
                console.log('Expected:', computedSignature);
                console.log('Received:', signature);
                return res.status(401).json({ error: 'Invalid signature' });
            }

            // Attach parsed JSON to request
            try {
                req.webhookData = JSON.parse(rawBody);
                next();
            } catch (parseError) {
                console.error('JSON parse error:', parseError);
                return res.status(400).json({ error: 'Invalid JSON' });
            }
        } catch (error) {
            console.error('Webhook processing error:', error);
            res.status(500).json({ error: 'Server error' });
        }
    });
};