require("dotenv").config();
const express = require("express");
const axios = require("axios");
const crypto = require('crypto');

const CASHFREE_APP_ID = process.env.PG_CLIENT_ID;
const CASHFREE_SECRET_KEY = process.env.PG_SECRET_KEY;
const BASE_URL = process.env.CASHFREE_BASE_URL;
const API_VERSION = process.env.API_VERSION;

exports.createPayment = async (req, res) => {
    try {
        console.log("Create Payment API hit!");
        console.log("req.body: ", req.body);

        const { amount, customerEmail, customerPhone, mealId,tenantId,userId ,stateName} = req.body;

        const tenantUPI = "anu01730@okhdfcbank";

        const response = await axios.post(
            `${BASE_URL}/pg/orders`,
            {
                order_amount: amount,
                order_currency: "INR",
                customer_details: {
                    customer_id: userId,
                    customer_name: customerEmail, // Added customer_name
                    customer_email: customerEmail,
                    customer_phone: customerPhone,
                },
                order_meta: {
                    return_url: "https://bharat-tiffin.vercel.app/",
                    notify_url: "https://bharat-tiffin-backend.up.railway.app/api/user/testingPayment/cashfree-webhook",
                    tenantId: tenantId,
                    mealId: mealId,
                    stateName: stateName,
                    payment_method_type: "upi",
                    order_token: true,  
                },
                payment_methods: {
                    upi: {
                        // channel: "intent",
                        channel: "collect",
                        upi_id: tenantUPI,
                    },
                },
            },
            {
                headers: {
                    "x-client-id": CASHFREE_APP_ID,  
                    "x-client-secret": CASHFREE_SECRET_KEY, 
                    "x-api-version": "2022-09-01",
                    "Content-Type": "application/json",
                },
            }
        );
        console.log("Response.data: ", response.data);

        res.json(response.data);
    } catch (error) {
        console.error("❌ Error creating payment:", error.response?.data || error.message);
        res.status(500).json({ error: "Failed to create payment" });
    }
};

// exports.createPayment = async (req, res) => {
//     try {
//         console.log("Create Payment API hit!");
//         console.log("req.body: ", req.body);

//         const { amount, customerEmail, customerPhone, mealId, tenantId, userId, stateName } = req.body;
//         const tenantUPI = "anu01730@okhdfcbank";

//         // Ensure BASE_URL is defined (add this at the top of your file)
//         const BASE_URL ='https://api.cashfree.com/pg' 

//         const response = await axios.post(
//             `${BASE_URL}/orders`, // Removed redundant '/pg' since BASE_URL already has it
//             {
//                 order_id: `order_${Date.now()}_${Math.floor(Math.random() * 1000)}`, // Required field
//                 order_amount: Number(amount), // Convert to number
//                 order_currency: "INR",
//                 customer_details: {
//                     customer_id: userId,
//                     customer_name: customerEmail, 
//                     customer_email: customerEmail,
//                     customer_phone: customerPhone,
//                 },
//                 order_meta: {
//                     return_url: "https://bharat-tiffin.vercel.app/",
//                     notify_url: "https://bharat-tiffin-backend.up.railway.app/api/user/testingPayment/cashfree-webhook",
//                     payment_method_type: "upi",
//                     order_token: true,
//                 },
//                 order_note: `Meal ID: ${mealId}, Tenant: ${tenantId}, State: ${stateName}`,
//                 payment_methods: {
//                     upi: {
//                         channel: "collect", // or "intent" for UPI apps
//                         upi_id: tenantUPI,
//                     },
//                 },
//                 // Moved tenantId, mealId to order_tags for better organization
//                 order_tags: {
//                     tenantId,
//                     mealId,
//                     stateName
//                 }
//             },
//             {
//                 headers: {
//                     "x-client-id": CASHFREE_APP_ID, // Use env variables directly
//                     "x-client-secret": CASHFREE_SECRET_KEY,
//                     "x-api-version": "2022-09-01",
//                     "Content-Type": "application/json",
//                 },
//             }
//         );

//         console.log("Response.data: ", response.data);
//         res.json(response.data);
//     } catch (error) {
//         console.error("❌ Error creating payment:", error.response?.data || error.message);
//         res.status(500).json({ 
//             error: "Failed to create payment",
//             details: error.response?.data || error.message 
//         });
//     }
// };

exports.cashfreeWebhookController = async (req, res) => {
    try {
        console.log("🔹 Webhook Controller triggered:", req.body);
        const [order_id,tenantId,mealId,stateName ] = req;
        console.log("Data: ",req);

        // Perform your business logic using the retrieved data
        // ...

        return res.json({ success: true, message: "Webhook processed successfully!" });
    } catch (error) {
        console.error("❌ Error processing webhook:", error);
        return res.status(500).json({ success: false, message: "Internal server error" });
    }
};

