

// const Razorpay = require("razorpay");
// const crypto = require("crypto");
// const mongoose = require("mongoose");
// require("dotenv").config();
// const redisClient = require("../../config/redisClient")
// const {purchaseMealPlan} = require("../../controllers/user/mealController");
// const Tenant = require("../../models/superAdmin/Tenants");
// const GuestUser = require("../../models/superAdmin/GuestUsers");
// const UserSchema = require("../../models/stateSpecific/User");
// const mealPlanSchema = require("../../models/stateSpecific/MealPlan");
// const CreditSchema = require("../../models/stateSpecific/Credit");
// const MealOptOutSchema = require("../../models/stateSpecific/MealOptOut");
// const DeliverySchema = require("../../models/stateSpecific/Delivery");
// const { connectToStateDB } = require("../../config/database");
// const jwt = require("jsonwebtoken");
// const {superAdminDB} = require("../../config/db");
// const axios = require('axios');



// const razorpay = new Razorpay({
//   key_id:"rzp_live_dMQcuNwxfpMlsu",
//   key_secret:"1c2jVjaNPwSBiCy0LXxwvIxh"
// });
// const key_id ="rzp_live_dMQcuNwxfpMlsu";
// const key_secret = "1c2jVjaNPwSBiCy0LXxwvIxh";


// // 🛒 Create an Order (UPI Payment)
// // exports.createOrder = async (req, res) => {
// //   try {
// //     console.log("Create order API hit!");

// //     const { amount, currency,mealPlanId,tenantId } = req.body;
// //     console.log("req.body: ",req.body);

// //     const stateDB = superAdminDB;
// //     const TenantModel = stateDB.model("Tenant", Tenant.schema);
// //     const tenant = await TenantModel.findOne({ tenantId });
// //     const upiId = tenant.razorpayAccountId; 
    
      
// //     if (!upiId) {
// //       return res.status(400).json({ success: false, message: "Tenant UPI ID not configured" });
// //     }

// //     const options = {
// //       amount: amount * 100, // Convert to paise (₹1 = 100 paise)
// //       currency: currency || 'INR',
// //       description: `Payment for meal plan ${mealPlanId}`,
// //       customer: {
// //         name: req.user?.name || 'Customer',
// //         email: req.user?.email || 'customer@example.com',
// //         contact: req.user?.phone || '9999999999'
// //       },
// //       notify: {
// //         sms: false,
// //         email: false
// //       },
// //       reminder_enable: true,
// //       notes: {
// //         tenant_id: tenantId,
// //         meal_plan_id: mealPlanId,
// //         internal_reference: `mealplan_${mealPlanId}_${Date.now()}`
// //       },
// //       upi_link: true, // Enable UPI payments
// //       // This is the key part - associate with tenant's UPI ID
// //       upi: {
// //         vpa: upiId, // Tenant's UPI ID
// //         // Optional: Set to true if you want to enforce payment only to this UPI ID
// //         enforce_recipient: true 
// //       }
// //     };
    
// //     // Create the payment link
// //     const paymentLink = await razorpay.paymentLink.create(options);

// //     console.log("Payment link created successfully!", paymentLink);
    
// //     res.json({ 
// //       success: true, 
// //       paymentLink: paymentLink.short_url, // The URL to share with customer
// //       paymentLinkId: paymentLink.id,
// //       upiId: upiId // For reference
// //     });

// //   } catch (error) {
// //     console.error("Error creating order:", error);
// //     res.status(500).json({ success: false, message: "Order creation failed" });
// //   }
// // };


// // exports.createOrder = async (req, res) => {
// //   try {
// //     console.log("Create order API hit!");
// //     const { amount, currency, mealPlanId, tenantId } = req.body;

// //     const stateDB = superAdminDB;
// //     const TenantModel = stateDB.model("Tenant", Tenant.schema);
// //     const tenant = await TenantModel.findOne({ tenantId });
// //     const upiId = tenant.razorpayAccountId;

// //     if (!upiId) {
// //       return res.status(400).json({ success: false, message: "Tenant UPI ID not configured" });
// //     }

// //     if (!amount || isNaN(amount) || amount <= 0) {
// //       return res.status(400).json({ success: false, message: "Invalid amount" });
// //     }

// //     // Axios request to Razorpay API
// //     const razorpayResponse = await axios.post(
// //       'https://api.razorpay.com/v1/payment_links',
// //       {
// //         amount: amount * 100, // Razorpay expects amount in paise for payment links
// //         currency: currency || 'INR',
// //         description: `Payment for meal plan ${mealPlanId}`,
// //         customer: {
// //           name: req.user?.name || 'Customer',
// //           email: req.user?.email || 'customer@example.com',
// //           contact: req.user?.phone || '9999999999'
// //         },
// //         notify: {
// //           sms: false,
// //           email: false
// //         },
// //         notes: {
// //           tenant_id: tenantId,
// //           meal_plan_id: mealPlanId
// //         },
// //         upi_link: true,
// //         upi: {
// //           vpa: upiId,
// //           enforce_recipient: true
// //         }
// //       },
// //       {
// //         auth: {
// //           username: key_id,
// //           password: key_secret
// //         },
// //         headers: {
// //           'Content-Type': 'application/json'
// //         }
// //       }
// //     );

// //     const paymentLink = razorpayResponse.data;
// //     console.log("response.data: ",razorpayResponse.data);

// //     res.json({
// //       success: true,
// //       paymentLink: paymentLink.short_url,
// //       paymentLinkId: paymentLink.id,
// //       upiId: upiId
// //     });

// //   } catch (error) {
// //     console.error("Error creating payment link:", error.response?.data || error.message);
// //     res.status(500).json({ 
// //       success: false, 
// //       message: "Payment link creation failed",
// //       error: error.response?.data?.error?.description || error.message 
// //     });
// //   }
// // };

// exports.createOrder = async (req, res) => {
//   try {
//     console.log("Create order API hit!");
//     const { amount, currency, mealPlanId, tenantId,contact,name } = req.body;

//     // Basic validation
//     if (!amount || isNaN(amount) || amount <= 0) {
//       return res.status(400).json({ success: false, message: "Invalid amount" });
//     }
//     if (!mealPlanId || !tenantId) {
//       return res.status(400).json({ success: false, message: "Missing required fields" });
//     }

//     // Get tenant UPI ID
//     const tenant = await superAdminDB.model("Tenant", Tenant.schema).findOne({ tenantId });
//     if (!tenant?.razorpayAccountId) {
//       return res.status(400).json({ success: false, message: "Tenant UPI ID not configured" });
//     }

//     // Minimal payload for Razorpay
//     const razorpayResponse = await axios.post(
//       'https://api.razorpay.com/v1/payment_links',
//       {
//         amount: amount*100, // Amount in rupees (not paise)
//         currency: currency || 'INR',
//         upi_link: true,
//         customer: {
//           name: name || 'Customer',
//           contact: contact || '+919876543210'
//         },
//         notes: {
//           tenant_upi: tenant.razorpayAccountId,
//           order_id: `mealplan_${mealPlanId}_${Date.now()}`
//         }
//       },
//       {
//         auth: {
//           username: key_id,
//           password: key_secret
//         },
//         headers: {
//           'Content-Type': 'application/json'
//         }
//       }
//     );

//     const { short_url, id } = razorpayResponse.data;

//     console.log("reponse.data",razorpayResponse.data);
    
//     res.json({
//       success: true,
//       paymentLink: short_url,
//       paymentLinkId: id,
//       upiId: tenant.razorpayAccountId
//     });

//   } catch (error) {
//     console.error("Payment link creation failed:", error.response?.data || error.message);
//     res.status(500).json({ 
//       success: false, 
//       message: "Payment link creation failed",
//       error: error.response?.data?.error?.description || "Internal server error"
//     });
//   }
// };

// // exports.createOrder = async (req, res) => {
// //   try {
// //     console.log("Create order API hit!");
// //     const { amount, currency, mealPlanId, tenantId } = req.body;

// //     // Input validation
// //     if (!amount || isNaN(amount) || amount <= 0) {
// //       return res.status(400).json({ success: false, message: "Invalid amount" });
// //     }
// //     if (!mealPlanId || !tenantId) {
// //       return res.status(400).json({ success: false, message: "Missing required fields" });
// //     }

// //     const stateDB = superAdminDB;
// //     const TenantModel = stateDB.model("Tenant", Tenant.schema);
// //     const tenant = await TenantModel.findOne({ tenantId });
    
// //     if (!tenant) {
// //       return res.status(404).json({ success: false, message: "Tenant not found" });
// //     }

// //     const upiId = tenant.razorpayAccountId;
// //     if (!upiId) {
// //       return res.status(400).json({ success: false, message: "Tenant UPI ID not configured" });
// //     }

// //     // Axios request to Razorpay API
// //     const razorpayResponse = await axios.post(
// //       'https://api.razorpay.com/v1/payment_links',
// //       {
// //         // amount: amount * 100, // Amount in paise
// //         amount: amount,
// //         currency: currency || 'INR',
// //         description: `Payment for meal plan ${mealPlanId}`,
// //         customer: {
// //           name: req.user?.name || 'Customer',
// //           email: req.user?.email || 'customer@example.com',
// //           contact: req.user?.phone || '9999999999'
// //         },
// //         notes: {
// //           tenant_id: tenantId,
// //           meal_plan_id: mealPlanId
// //         },
// //         upi_link: true,
// //         upi: {
// //           vpa: upiId,
// //           enforce_recipient: true
// //         }
// //       },
// //       {
// //         auth: {
// //           username: key_id,
// //           password: key_secret
// //         },
// //         headers: {
// //           'Content-Type': 'application/json'
// //         }
// //       }
// //     );

// //     const paymentLink = razorpayResponse.data;
// //     console.log("Order Created Successfully!: ",paymentLink);
    
// //     res.json({
// //       success: true,
// //       paymentLink: paymentLink.short_url,
// //       paymentLinkId: paymentLink.id,
// //       upiId: upiId
// //     });

// //   } catch (error) {
// //     console.error("Error creating payment link:", error.response?.data || error.message);
// //     res.status(500).json({ 
// //       success: false, 
// //       message: "Payment link creation failed",
// //       error: error.response?.data?.error?.description || error.message 
// //     });
// //   }
// // };

// // exports.verifyPayment = async (req, res) => {
// //   try {
// //     console.log("Verify Payment API hit!");

// //     const {Payment,MealPlan}=req.models;
// //     const { razorpay_order_id, razorpay_payment_id, razorpay_signature, planDetails, mealPlanId } = req.body;

// //     if ( !razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !planDetails || !mealPlanId) {
// //       return res.status(400).json({ success: false, message: "Important ID are missing" });
// //     }


// //     // console.log(`Verifying payment for state: ${stateName}, tenantId: ${tenantId}`);

// //     // Verify Razorpay Signature
// //     const generatedSignature = crypto
// //       .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET) // Use Razorpay Secret Key from env
// //       .update(`${razorpay_order_id}|${razorpay_payment_id}`)
// //       .digest("hex");

// //     if (generatedSignature !== razorpay_signature) {
// //       return res.status(400).json({ success: false, message: "Invalid signature" });
// //     }

// //     console.log("Signature is correct!");
// //     // Fetch order details from Razorpay
// //     const order = await razorpay.orders.fetch(razorpay_order_id);
// //     console.log("Order: ",order);
// //     const orderAmount = order.amount;  // Amount from Razorpay in paise (multiply by 100)
// //     console.log("Order Amount: ",orderAmount);

// //     // Extract tenant ID and meal plan ID from notes
// //     const tenantId = order.notes.tenant_id;
// //     const mealPlanIdVerification = order.notes.mealPlanId;

// //     console.log("mealPlanIdVerification:", mealPlanIdVerification);

// //     // Convert mealPlanId to a Mongoose ObjectId if necessary
// //     const mealPlanObjectId = mongoose.Types.ObjectId.isValid(mealPlanId) 
// //       ? new mongoose.Types.ObjectId(mealPlanId) 
// //       : mealPlanId;

// //     // Fetch the meal plan details
// //     const mealPlan = await MealPlan.findOne({ _id: mealPlanObjectId });

// //     if (!mealPlan) {
// //       return res.status(400).json({ success: false, message: "Meal plan not found" });
// //     }

// //     console.log("order amount: ",orderAmount);
// //     console.log(" mealPlan.price * 100: ", (mealPlan.price * 100));
// //     // Verify the paid amount matches the meal plan price
// //     if (orderAmount !== mealPlan.price * 100) {
// //       return res.status(400).json({ success: false, message: "Incorrect payment amount" });
// //     }

// //     console.log("Payment amount verified successfully!");

// //     // Step 3: Retrieve the fund account ID from your database
// //     const stateDB = superAdminDB;
// //     const TenantModel = stateDB.model("Tenant", Tenant.schema);
// //     const tenant = await TenantModel.findOne({ tenantId });
// //     const upiId = tenant.razorpayAccountId; 


// //     const cacheKey = `dashboard:${tenantId}`;
// //     await redisClient.del(cacheKey);
// //     console.log("Deleting the cache of this new entering tenant: ",tenantId)


// //     const cacheKey2 = `tiffinSystemCustomers:${tenantId}`; // Unique cache key for each tenant
// //     await redisClient.del(cacheKey2);
// //     console.log("Deleting the cache of this new entering tenant: ",tenantId)

// //     const cacheKey3 = `userCreditDashboard:${tenantId}`; // Unique cache key for each tenant
// //     await redisClient.del(cacheKey3);
// //     console.log("Deleting the cache of this new entering tenant: ",tenantId)

// //     const guestUserId = req.user.guestUserId;
// //     const stateName = req.header("stateName");

// //     if (!tenantId || !guestUserId || !stateName || !mealPlanId) {
// //       return res.status(400).json({ success: false, message: "Missing required parameters" });
// //     }
// //     const guestUser = await GuestUser.findById(guestUserId);
// //     if (!guestUser) {
// //       return res.status(404).json({ success: false, message: "Guest user not found" });
// //     }

// //     const { email, password, role, name, address, contact, mealPreferences, fcmToken } = guestUser;

// //     // Step 2: Handle Past User (If tenantId is not null, means user has past)
// //     if (guestUser.tenantId) {
// //       console.log("Deleting the cache of this past user past tenant: ",guestUser.tenantId)
// //       const cacheKey = `dashboard:${guestUser.tenantId}`;
// //       await redisClient.del(cacheKey);
// //       console.log("Deleted successfully! the cache of this past user past tenant: ",guestUser.tenantId)


// //       console.log("Handling Past History of User!");
// //       // const oldTenant = await Tenant.findById(guestUser.tenantId);
// //       // const oldTenant = await Tenant.findById(new mongoose.Types.ObjectId(tenantId));
// //       const oldTenant = await Tenant.findOne({ tenantId: new mongoose.Types.ObjectId(guestUser.tenantId) });

// //       console.log("OldTenant: ",oldTenant);

// //       if (oldTenant) {
// //         const oldStateName = oldTenant.stateName;
// //         let oldDBConnection = req.dbConnection;
// //         console.log("oldTenant: ",oldTenant)

// //         // If the state has changed, establish a new database connection
// //         if (oldStateName !== stateName) {
// //           console.log("Different state")
// //           oldDBConnection = await connectToStateDB(oldStateName);
// //         }

// //         // Access the User and Credit models in the previous state
// //         const UserSchema = require("../../models/stateSpecific/User");
// //         const CreditSchema = require("../../models/stateSpecific/Credit");
// //         const OldUserModel = oldDBConnection.model("User", UserSchema);
// //         const OldCreditModel = oldDBConnection.model("Credit", CreditSchema);
        
// //         // Find the old user
// //         // const oldUser = await OldUserModel.findOne({ email, tenantId: guestUser.tenantId });
// //         console.log("Line272")
// //         const oldUser = await OldUserModel.findOne({ email });
// //         console.log("OldUser: ",oldUser);


// //         if (oldUser) {
// //           console.log("Hii i am old user!")
// //           // return res.status(200).json({ success: true, message: "Meal plan purchased successfully" });

// //           const oldUserId = oldUser._id;

// //           // Fetch the user's credit entry
// //           let oldCredit = await OldCreditModel.findOne({ user: oldUserId });

// //           // **CASE 1: Same State, Same Tenant → Just Update Credit**
// //           if (oldStateName === stateName && guestUser.tenantId.toString() === tenantId.toString()) {
// //             console.log("handling first case!");
// //             if (oldCredit) {
// //               console.log("Same state & same tenant → Updating credit model...");
// //               oldCredit.mealPlan = mealPlanId;
// //               oldCredit.availableCredits = await getMealPlanCredits(mealPlanId,oldDBConnection);
// //               oldCredit.usedCredits = 0;
// //               oldCredit.mealPlanValidity = await getMealPlanValidity(mealPlanId,oldDBConnection);
// //               oldCredit.mealPlanExpiryDate = calculateExpiryDate(oldCredit.mealPlanValidity);
// //               await oldCredit.save();
// //               // Here
// //               const payment = new Payment({
// //                 tenantId, // Save tenant ID
// //                 userId:oldUserId,
// //                 transactionId: razorpay_payment_id,
// //                 amount: req.body.amount / 100,
// //                 status: "SUCCESS",
// //                 planDetails,
// //               });
// //               await payment.save();
// //               // res.json({ success: true, message: "Payment verified", payment  });
// //               return res.status(200).json({ success: true, message: "Meal plan updated successfully and Payment verified",payment,userId:oldUserId });
// //             }
// //           }

// //           // **CASE 2: Same State, Different Tenant → Update Tenant IDs & Credit**
// //           if (oldStateName === stateName && guestUser.tenantId.toString() !== tenantId.toString()) {
// //             console.log("handling Second case!");
// //             console.log("Same state & different tenant → Updating tenant IDs...");
// //             oldUser.tenantId = tenantId;
// //             guestUser.tenantId = tenantId;
// //             await guestUser.save();
// //             await oldUser.save();

// //             if (oldCredit) {
// //               oldCredit.tenantId = tenantId;
// //               oldCredit.mealPlan = mealPlanId;
// //               oldCredit.availableCredits = await getMealPlanCredits(mealPlanId,oldDBConnection);
// //               oldCredit.usedCredits = 0;
// //               oldCredit.mealPlanValidity = await getMealPlanValidity(mealPlanId,oldDBConnection);
// //               oldCredit.mealPlanExpiryDate = calculateExpiryDate(oldCredit.mealPlanValidity);
// //               await oldCredit.save();
// //             } else {
// //               // Create new Credit entry
// //               console.log("Create new Credit entry")
// //               await createNewCreditEntry(tenantId, oldUserId, mealPlanId, req.dbConnection);
// //             }

// //             const guestToken = jwt.sign(
// //               { email, id: guestUser.userId,guestUserId:guestUser._id, role: guestUser.role, tenantId: guestUser.tenantId || null },
// //               process.env.JWT_SECRET,
// //               // { expiresIn: "12h" }
// //             );

// //             const payment = new Payment({
// //               tenantId, // Save tenant ID
// //               userId:guestUser.userId,
// //               transactionId: razorpay_payment_id,
// //               amount: req.body.amount / 100,
// //               status: "SUCCESS",
// //               planDetails,
// //             });
// //             await payment.save();
// //             // res.json({ success: true, message: "Payment verified", payment  });
// //             return res.status(200).json({ success: true,newToken:guestToken, message: "User tenant updated & meal plan linked and Payment verified",payment,userId:oldUserId });
// //           }

// //           // **CASE 3: Different State → Delete Old User & Create New One**
// //           console.log("Handling third case")
// //           console.log("Different state → Deleting old user & creating new one...");
// //           // await OldUserModel.deleteOne({ _id: oldUserId });
// //           // if (oldCredit) {
// //           //   await OldCreditModel.deleteOne({ user: oldUserId });
// //           // }

// //             // Delete the specific user using _id and tenantId
// //             await OldUserModel.deleteOne({ _id: oldUserId, tenantId: oldUser.tenantId });

// //             // Delete the corresponding credit entry if it exists
// //             if (oldCredit) {
// //               await OldCreditModel.deleteOne({ user: oldUserId, tenantId: oldUser.tenantId });
// //             }
// //         }
// //       }
// //     }


// //         // Step 3: Create New User in the Current State DB
// //         const UserSchema = require("../../models/stateSpecific/User");
// //         const User = req.dbConnection.model("User", UserSchema);
    
// //         const newUser = new User({
// //           tenantId,
// //           state: stateName,
// //           email,
// //           password,
// //           role,
// //           name,
// //           address,
// //           contact,
// //           mealPreferences,
// //           fcmToken
// //         });
    
// //         await newUser.save();


// //         // Step 4: Update GuestUser in Super Admin DB with new state & tenantId
// //         guestUser.tenantId = tenantId;
// //         guestUser.state = stateName;
// //         guestUser.userId = newUser._id;
// //         // await GuestUser.findByIdAndUpdate(guestUser._id, { _id: newUser._id });
// //         await guestUser.save();
    
// //         const guestToken = jwt.sign(
// //               { email, id: newUser._id,guestUserId:guestUser._id, role: guestUser.role, tenantId: guestUser.tenantId || null },
// //               process.env.JWT_SECRET,
// //               // { expiresIn: "12h" }
// //             );


// //     // Step 5: Initialize Credit Model with Meal Plan Details
// //     await createNewCreditEntry(tenantId, newUser._id, mealPlanId, req.dbConnection);
// //             //here
// //             const payment = new Payment({
// //               tenantId, // Save tenant ID
// //               userId:newUser._id,
// //               transactionId: razorpay_payment_id,
// //               amount: req.body.amount /100,
// //               status: "SUCCESS",
// //               planDetails,
// //             });
// //             await payment.save();
// //     return res.status(201).json({ success: true,newToken:guestToken, message: "Meal plan purchased successfully and Payment verified", user: newUser,userId:newUser._id,payment });


    
// //     // const mealPlanResponse = await purchaseMealPlan({
// //     //   tenantId,
// //     //   mealPlanId: planDetails.mealPlanId,
// //     // });
// //     // const guestUserId = req.user.guestUserId;
// //     // const {mealPlanId} = req.body;
// //     // const stateName = req.header("stateName");
// //     // const token =  req.header("Authorization").replace("Bearer ", "");
// //     // const mealPlanResponse = await purchaseMealPlan({ body: { tenantId, mealPlanId,guestUserId ,stateName  } });

// //     // const response = await axios.post(
// //       // "https://bharat-tiffin-backend.vercel.app/api/user/updatePlan",
// //       // "http://192.168.18.235:5173/api/user/updatePlan",
// //       // { 
// //         // tenantId,
// //         // mealPlanId
// //       // },
// //       // {
// //         // headers: {
// //     //       "Content-Type": "application/json",
// //     //       Authorization: `Bearer ${token}`,
// //     //       stateName: `${stateName}`, 
// //     //     },
// //     //   }
// //     // );

// //     // console.log("response.data:",response.data)
// //     // console.log("response.data.user._id:",response.data?.user?._id)
// //     // console.log("response.data.newToken:",response.data?.newToken)
// //     // const newData= response.data;

// //     // Store Payment in Database
// //     // const payment = new Payment({
// //     //   tenantId, // Save tenant ID
// //     //   userId:newData?.user?._id,
// //     //   transactionId: razorpay_payment_id,
// //     //   amount: req.body.amount,
// //     //   status: "SUCCESS",
// //     //   planDetails,
// //     // });

// //     // await payment.save();

// //     // res.json({ success: true, message: "Payment verified", payment , newData  });
    
// //   } catch (error) {
// //     console.error("Error verifying payment:", error);
// //     res.status(500).json({ success: false, message: "Payment verification failed" });
// //   }
// // };


// // exports.verifyPayment = async (req, res) => {
// //   try {
// //     console.log("Verify Payment API hit!");
// //     const {Payment,MealPlan}=req.models;
// //     const { planDetails, mealPlanId, tenantId } = req.body;
// //     const { razorpay_payment_id, razorpay_order_id, razorpay_signature, payment_link_id } = req.body;
// //     if ( !razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !payment_link_id || !planDetails || !mealPlanId) {
// //       return res.status(400).json({ success: false, message: "Important ID are missing" });
// //     }

// //     // Verify Razorpay Signature
// //     const generatedSignature = crypto
// //       .createHmac("sha256", key_secret) // Use Razorpay Secret Key from env
// //       .update(`${razorpay_order_id}|${razorpay_payment_id}`)
// //       .digest("hex");

// //     if (generatedSignature !== razorpay_signature) {
// //       return res.status(400).json({ success: false, message: "Invalid signature" });
// //     }

// //     console.log("Signature is correct!");

// //     // 2. Fetch payment details
// //     // const paymentDetails = await razorpay.payments.fetch(razorpay_payment_id);
// //     const paymentDetails = await axios.get(
// //       `https://api.razorpay.com/v1/payments/${razorpay_payment_id}`,
// //       {
// //         auth: {
// //           username: key_id,
// //           password: key_secret
// //         },
// //         headers: {
// //           'Content-Type': 'application/json'
// //         }
// //       }
// //     ).then(response => response.data)
// //     .catch(error => {
// //       console.error("Error fetching payment details:", error.response?.data || error.message);
// //       throw error;
// //     });

// //     console.log("payment: ",paymentDetails.data);

// //     // Verify payment status
// //     if (paymentDetails.data.status !== 'captured') {
// //       return res.status(400).json({ success: false, message: "Payment not captured" });
// //     }


// //     const stateDB = superAdminDB;
// //     const TenantModel = stateDB.model("Tenant", Tenant.schema);
// //     const tenant = await TenantModel.findOne({ tenantId });

// //     if (!tenant) {
// //       return res.status(404).json({ success: false, message: "Tenant not found" });
// //     }
    
// //     console.log("tenant: ",tenant);
// //     if (paymentDetails.data.upi.vpa !== tenant.razorpayAccountId) {
// //       return res.status(400).json({ success: false, message: "Payment not received by tenant" });
// //     }

// //     // 4. Verify payment link association (if needed)
// //     if (payment_link_id) {
// //       // const paymentLink = await razorpay.paymentLink.fetch(payment_link_id);
// //       const paymentLink = await axios.get(
// //         `https://api.razorpay.com/v1/payment_links/${payment_link_id}`,
// //         {
// //           auth: {
// //             username: key_id,
// //             password: key_secret
// //           },
// //           headers: {
// //             'Content-Type': 'application/json'
// //           }
// //         }
// //       ).then(response => response.data)
// //       .catch(error => {
// //         console.error("Error fetching payment link:", error.response?.data || error.message);
// //         throw new Error("Failed to fetch payment link details");
// //       });

// //       if (paymentLink.data.status !== 'paid') {
// //         return res.status(400).json({ success: false, message: "Payment link not completed" });
// //       }
// //     }

// //     console.log("mealPlanIdVerification:", mealPlanIdVerification);

// //     // Convert mealPlanId to a Mongoose ObjectId if necessary
// //     const mealPlanObjectId = mongoose.Types.ObjectId.isValid(mealPlanId) 
// //     ? new mongoose.Types.ObjectId(mealPlanId) 
// //     : mealPlanId;

// //     const mealPlan = await MealPlan.findOne({ _id: mealPlanObjectId });
// //     if (!mealPlan) {
// //       return res.status(404).json({ success: false, message: "Meal plan not found" });
// //     }

// //     // Verify payment amount
// //     if (paymentDetails.data.amount !== mealPlan.price * 100) {
// //       return res.status(400).json({ 
// //         success: false, 
// //         message: `Payment amount mismatch. Expected ${mealPlan.price * 100}, got ${paymentDetails.amount}`
// //       });
// //     }


// //     console.log("Payment amount verified successfully!");

// //     //Rest Business Logic
// //     const cacheKey = `dashboard:${tenantId}`;
// //     await redisClient.del(cacheKey);
// //     console.log("Deleting the cache of this new entering tenant: ",tenantId)


// //     const cacheKey2 = `tiffinSystemCustomers:${tenantId}`; // Unique cache key for each tenant
// //     await redisClient.del(cacheKey2);
// //     console.log("Deleting the cache of this new entering tenant: ",tenantId)

// //     const cacheKey3 = `userCreditDashboard:${tenantId}`; // Unique cache key for each tenant
// //     await redisClient.del(cacheKey3);
// //     console.log("Deleting the cache of this new entering tenant: ",tenantId)

// //     const guestUserId = req.user.guestUserId;
// //     const stateName = req.header("stateName");

// //     if (!tenantId || !guestUserId || !stateName || !mealPlanId) {
// //       return res.status(400).json({ success: false, message: "Missing required parameters" });
// //     }
// //     const guestUser = await GuestUser.findById(guestUserId);
// //     if (!guestUser) {
// //       return res.status(404).json({ success: false, message: "Guest user not found" });
// //     }

// //     const { email, password, role, name, address, contact, mealPreferences, fcmToken } = guestUser;

// //     // Step 2: Handle Past User (If tenantId is not null, means user has past)
// //     if (guestUser.tenantId) {
// //       console.log("Deleting the cache of this past user past tenant: ",guestUser.tenantId)
// //       const cacheKey = `dashboard:${guestUser.tenantId}`;
// //       await redisClient.del(cacheKey);
// //       console.log("Deleted successfully! the cache of this past user past tenant: ",guestUser.tenantId)


// //       console.log("Handling Past History of User!");
// //       // const oldTenant = await Tenant.findById(guestUser.tenantId);
// //       // const oldTenant = await Tenant.findById(new mongoose.Types.ObjectId(tenantId));
// //       const oldTenant = await Tenant.findOne({ tenantId: new mongoose.Types.ObjectId(guestUser.tenantId) });

// //       console.log("OldTenant: ",oldTenant);

// //       if (oldTenant) {
// //         const oldStateName = oldTenant.stateName;
// //         let oldDBConnection = req.dbConnection;
// //         console.log("oldTenant: ",oldTenant)

// //         // If the state has changed, establish a new database connection
// //         if (oldStateName !== stateName) {
// //           console.log("Different state")
// //           oldDBConnection = await connectToStateDB(oldStateName);
// //         }

// //         // Access the User and Credit models in the previous state
// //         const UserSchema = require("../../models/stateSpecific/User");
// //         const CreditSchema = require("../../models/stateSpecific/Credit");
// //         const OldUserModel = oldDBConnection.model("User", UserSchema);
// //         const OldCreditModel = oldDBConnection.model("Credit", CreditSchema);
        
// //         // Find the old user
// //         // const oldUser = await OldUserModel.findOne({ email, tenantId: guestUser.tenantId });
// //         console.log("Line272")
// //         const oldUser = await OldUserModel.findOne({ email });
// //         console.log("OldUser: ",oldUser);


// //         if (oldUser) {
// //           console.log("Hii i am old user!")
// //           // return res.status(200).json({ success: true, message: "Meal plan purchased successfully" });

// //           const oldUserId = oldUser._id;

// //           // Fetch the user's credit entry
// //           let oldCredit = await OldCreditModel.findOne({ user: oldUserId });

// //           // **CASE 1: Same State, Same Tenant → Just Update Credit**
// //           if (oldStateName === stateName && guestUser.tenantId.toString() === tenantId.toString()) {
// //             console.log("handling first case!");
// //             if (oldCredit) {
// //               console.log("Same state & same tenant → Updating credit model...");
// //               oldCredit.mealPlan = mealPlanId;
// //               oldCredit.availableCredits = await getMealPlanCredits(mealPlanId,oldDBConnection);
// //               oldCredit.usedCredits = 0;
// //               oldCredit.mealPlanValidity = await getMealPlanValidity(mealPlanId,oldDBConnection);
// //               oldCredit.mealPlanExpiryDate = calculateExpiryDate(oldCredit.mealPlanValidity);
// //               await oldCredit.save();
// //               // Here
// //               const payment = new Payment({
// //                 tenantId, // Save tenant ID
// //                 userId:oldUserId,
// //                 transactionId: razorpay_payment_id,
// //                 amount: req.body.amount / 100,
// //                 status: "SUCCESS",
// //                 planDetails,
// //               });
// //               await payment.save();
// //               // res.json({ success: true, message: "Payment verified", payment  });
// //               return res.status(200).json({ success: true, message: "Meal plan updated successfully and Payment verified",payment,userId:oldUserId });
// //             }
// //           }

// //           // **CASE 2: Same State, Different Tenant → Update Tenant IDs & Credit**
// //           if (oldStateName === stateName && guestUser.tenantId.toString() !== tenantId.toString()) {
// //             console.log("handling Second case!");
// //             console.log("Same state & different tenant → Updating tenant IDs...");
// //             oldUser.tenantId = tenantId;
// //             guestUser.tenantId = tenantId;
// //             await guestUser.save();
// //             await oldUser.save();

// //             if (oldCredit) {
// //               oldCredit.tenantId = tenantId;
// //               oldCredit.mealPlan = mealPlanId;
// //               oldCredit.availableCredits = await getMealPlanCredits(mealPlanId,oldDBConnection);
// //               oldCredit.usedCredits = 0;
// //               oldCredit.mealPlanValidity = await getMealPlanValidity(mealPlanId,oldDBConnection);
// //               oldCredit.mealPlanExpiryDate = calculateExpiryDate(oldCredit.mealPlanValidity);
// //               await oldCredit.save();
// //             } else {
// //               // Create new Credit entry
// //               console.log("Create new Credit entry")
// //               await createNewCreditEntry(tenantId, oldUserId, mealPlanId, req.dbConnection);
// //             }

// //             const guestToken = jwt.sign(
// //               { email, id: guestUser.userId,guestUserId:guestUser._id, role: guestUser.role, tenantId: guestUser.tenantId || null },
// //               process.env.JWT_SECRET,
// //               // { expiresIn: "12h" }
// //             );

// //             const payment = new Payment({
// //               tenantId, // Save tenant ID
// //               userId:guestUser.userId,
// //               transactionId: razorpay_payment_id,
// //               amount: req.body.amount / 100,
// //               status: "SUCCESS",
// //               planDetails,
// //             });
// //             await payment.save();
// //             // res.json({ success: true, message: "Payment verified", payment  });
// //             return res.status(200).json({ success: true,newToken:guestToken, message: "User tenant updated & meal plan linked and Payment verified",payment,userId:oldUserId });
// //           }

// //           // **CASE 3: Different State → Delete Old User & Create New One**
// //           console.log("Handling third case")
// //           console.log("Different state → Deleting old user & creating new one...");
// //           // await OldUserModel.deleteOne({ _id: oldUserId });
// //           // if (oldCredit) {
// //           //   await OldCreditModel.deleteOne({ user: oldUserId });
// //           // }

// //             // Delete the specific user using _id and tenantId
// //             await OldUserModel.deleteOne({ _id: oldUserId, tenantId: oldUser.tenantId });

// //             // Delete the corresponding credit entry if it exists
// //             if (oldCredit) {
// //               await OldCreditModel.deleteOne({ user: oldUserId, tenantId: oldUser.tenantId });
// //             }
// //         }
// //       }
// //     }


// //         // Step 3: Create New User in the Current State DB
// //         const UserSchema = require("../../models/stateSpecific/User");
// //         const User = req.dbConnection.model("User", UserSchema);
    
// //         const newUser = new User({
// //           tenantId,
// //           state: stateName,
// //           email,
// //           password,
// //           role,
// //           name,
// //           address,
// //           contact,
// //           mealPreferences,
// //           fcmToken
// //         });
    
// //         await newUser.save();


// //         // Step 4: Update GuestUser in Super Admin DB with new state & tenantId
// //         guestUser.tenantId = tenantId;
// //         guestUser.state = stateName;
// //         guestUser.userId = newUser._id;
// //         // await GuestUser.findByIdAndUpdate(guestUser._id, { _id: newUser._id });
// //         await guestUser.save();
    
// //         const guestToken = jwt.sign(
// //               { email, id: newUser._id,guestUserId:guestUser._id, role: guestUser.role, tenantId: guestUser.tenantId || null },
// //               process.env.JWT_SECRET,
// //               // { expiresIn: "12h" }
// //             );


// //     // Step 5: Initialize Credit Model with Meal Plan Details
// //     await createNewCreditEntry(tenantId, newUser._id, mealPlanId, req.dbConnection);
// //             //here
// //             const payment = new Payment({
// //               tenantId, // Save tenant ID
// //               userId:newUser._id,
// //               transactionId: razorpay_payment_id,
// //               amount: req.body.amount /100,
// //               status: "SUCCESS",
// //               planDetails,
// //             });
// //             await payment.save();
// //     return res.status(201).json({ success: true,newToken:guestToken, message: "Meal plan purchased successfully and Payment verified", user: newUser,userId:newUser._id,payment });


    
// //     // const mealPlanResponse = await purchaseMealPlan({
// //     //   tenantId,
// //     //   mealPlanId: planDetails.mealPlanId,
// //     // });
// //     // const guestUserId = req.user.guestUserId;
// //     // const {mealPlanId} = req.body;
// //     // const stateName = req.header("stateName");
// //     // const token =  req.header("Authorization").replace("Bearer ", "");
// //     // const mealPlanResponse = await purchaseMealPlan({ body: { tenantId, mealPlanId,guestUserId ,stateName  } });

// //     // const response = await axios.post(
// //       // "https://bharat-tiffin-backend.vercel.app/api/user/updatePlan",
// //       // "http://192.168.18.235:5173/api/user/updatePlan",
// //       // { 
// //         // tenantId,
// //         // mealPlanId
// //       // },
// //       // {
// //         // headers: {
// //     //       "Content-Type": "application/json",
// //     //       Authorization: `Bearer ${token}`,
// //     //       stateName: `${stateName}`, 
// //     //     },
// //     //   }
// //     // );

// //     // console.log("response.data:",response.data)
// //     // console.log("response.data.user._id:",response.data?.user?._id)
// //     // console.log("response.data.newToken:",response.data?.newToken)
// //     // const newData= response.data;

// //     // Store Payment in Database
// //     // const payment = new Payment({
// //     //   tenantId, // Save tenant ID
// //     //   userId:newData?.user?._id,
// //     //   transactionId: razorpay_payment_id,
// //     //   amount: req.body.amount,
// //     //   status: "SUCCESS",
// //     //   planDetails,
// //     // });

// //     // await payment.save();

// //     // res.json({ success: true, message: "Payment verified", payment , newData  });
    
// //   } catch (error) {
// //     console.error("Error verifying payment:", error);
// //     res.status(500).json({ success: false, message: "Payment verification failed" });
// //   }
// // };

// exports.verifyPayment = async (req, res) => {

//   try {
//     console.log("Verify Payment API hit!");
//     const { Payment, MealPlan } = req.models;
//     const { mealPlanId, tenantId } = req.body;
//     const { razorpay_payment_id, razorpay_order_id, razorpay_signature, payment_link_id } = req.body;

//     // Validate required fields
//     if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || 
//         !payment_link_id || !mealPlanId || !tenantId) {
//       return res.status(400).json({ success: false, message: "Required fields are missing" });
//     }

//     // Verify Razorpay Signature
//     const generatedSignature = crypto
//       .createHmac("sha256", key_secret)
//       .update(`${razorpay_order_id}|${razorpay_payment_id}`)
//       .digest("hex");
    
//       console.log("generatedSignature: ",generatedSignature);
//       console.log("RazorpaySignature: ",razorpay_signature);

//     if (generatedSignature !== razorpay_signature) {
//       return res.status(400).json({ success: false, message: "Invalid signature" });
//     }

//     // Fetch payment details using Axios
//     const paymentResponse = await axios.get(
//       `https://api.razorpay.com/v1/payments/${razorpay_payment_id}`,
//       {
//         auth: {
//           username: key_id,
//           password: key_secret
//         },
//         headers: {
//           'Content-Type': 'application/json'
//         }
//       }
//     );
//     const paymentDetails = paymentResponse.data;
//     console.log("paymentDetails: ",paymentDetails);

//     // Verify payment status
//     if (paymentDetails.status !== 'captured') {
//       return res.status(400).json({ success: false, message: "Payment not captured" });
//     }

//     // Verify tenant UPI ID
//     const stateDB = superAdminDB;
//     const TenantModel = stateDB.model("Tenant", Tenant.schema);
//     const tenant = await TenantModel.findOne({ tenantId });

//     console.log("tenant: ",tenant);

//     if (!tenant) {
//       return res.status(404).json({ success: false, message: "Tenant not found" });
//     }

//     if (paymentDetails.upi?.vpa !== tenant.razorpayAccountId) {
//       return res.status(400).json({ 
//         success: false, 
//         message: `Payment not received by tenant. Expected ${tenant.razorpayAccountId}, got ${paymentDetails.upi?.vpa}`
//       });
//     }

//     // Verify payment link status
//     if (payment_link_id) {
//       const paymentLinkResponse = await axios.get(
//         `https://api.razorpay.com/v1/payment_links/${payment_link_id}`,
//         {
//           auth: {
//             username: key_id,
//             password: key_secret
//           },
//           headers: {
//             'Content-Type': 'application/json'
//           }
//         }
//       );
//       const paymentLink = paymentLinkResponse.data;
//       console.log("paymentLink: ",paymentLink);

//       if (paymentLink.status !== 'paid') {
//         return res.status(400).json({ success: false, message: "Payment link not completed" });
//       }
//     }

//     // Get meal plan details
//     const mealPlanObjectId = mongoose.Types.ObjectId.isValid(mealPlanId) 
//       ? new mongoose.Types.ObjectId(mealPlanId) 
//       : mealPlanId;

//     const mealPlan = await MealPlan.findOne({ _id: mealPlanObjectId });
//     if (!mealPlan) {
//       return res.status(404).json({ success: false, message: "Meal plan not found" });
//     }

//     console.log("paymentDetails.amount: ",paymentDetails.amount);
//     console.log("mealPlan.price * 100: ",(mealPlan.price * 100));
//     // Verify payment amount
//     if (paymentDetails.amount !== mealPlan.price * 100) {
//       return res.status(400).json({ 
//         success: false, 
//         message: `Payment amount mismatch. Expected ${mealPlan.price * 100}, got ${paymentDetails.amount}`
//       });
//     }


//     console.log("Payment amount verified successfully!");











    
//     //Rest Business Logic
//     const cacheKey = `dashboard:${tenantId}`;
//     await redisClient.del(cacheKey);
//     console.log("Deleting the cache of this new entering tenant: ",tenantId)


//     const cacheKey2 = `tiffinSystemCustomers:${tenantId}`; // Unique cache key for each tenant
//     await redisClient.del(cacheKey2);
//     console.log("Deleting the cache of this new entering tenant: ",tenantId)

//     const cacheKey3 = `userCreditDashboard:${tenantId}`; // Unique cache key for each tenant
//     await redisClient.del(cacheKey3);
//     console.log("Deleting the cache of this new entering tenant: ",tenantId)

//     const guestUserId = req.user.guestUserId;
//     const stateName = req.header("stateName");

//     if (!tenantId || !guestUserId || !stateName || !mealPlanId) {
//       return res.status(400).json({ success: false, message: "Missing required parameters" });
//     }
//     const guestUser = await GuestUser.findById(guestUserId);
//     if (!guestUser) {
//       return res.status(404).json({ success: false, message: "Guest user not found" });
//     }

//     const { email, password, role, name, address, contact, mealPreferences, fcmToken } = guestUser;

//     // Step 2: Handle Past User (If tenantId is not null, means user has past)
//     if (guestUser.tenantId) {
//       console.log("Deleting the cache of this past user past tenant: ",guestUser.tenantId)
//       const cacheKey = `dashboard:${guestUser.tenantId}`;
//       await redisClient.del(cacheKey);
//       console.log("Deleted successfully! the cache of this past user past tenant: ",guestUser.tenantId)


//       console.log("Handling Past History of User!");
//       // const oldTenant = await Tenant.findById(guestUser.tenantId);
//       // const oldTenant = await Tenant.findById(new mongoose.Types.ObjectId(tenantId));
//       const oldTenant = await Tenant.findOne({ tenantId: new mongoose.Types.ObjectId(guestUser.tenantId) });

//       console.log("OldTenant: ",oldTenant);

//       if (oldTenant) {
//         const oldStateName = oldTenant.stateName;
//         let oldDBConnection = req.dbConnection;
//         console.log("oldTenant: ",oldTenant)

//         // If the state has changed, establish a new database connection
//         if (oldStateName !== stateName) {
//           console.log("Different state")
//           oldDBConnection = await connectToStateDB(oldStateName);
//         }

//         // Access the User and Credit models in the previous state
//         const UserSchema = require("../../models/stateSpecific/User");
//         const CreditSchema = require("../../models/stateSpecific/Credit");
//         const OldUserModel = oldDBConnection.model("User", UserSchema);
//         const OldCreditModel = oldDBConnection.model("Credit", CreditSchema);
        
//         // Find the old user
//         // const oldUser = await OldUserModel.findOne({ email, tenantId: guestUser.tenantId });
//         console.log("Line272")
//         const oldUser = await OldUserModel.findOne({ email });
//         console.log("OldUser: ",oldUser);


//         if (oldUser) {
//           console.log("Hii i am old user!")
//           // return res.status(200).json({ success: true, message: "Meal plan purchased successfully" });

//           const oldUserId = oldUser._id;

//           // Fetch the user's credit entry
//           let oldCredit = await OldCreditModel.findOne({ user: oldUserId });

//           // **CASE 1: Same State, Same Tenant → Just Update Credit**
//           if (oldStateName === stateName && guestUser.tenantId.toString() === tenantId.toString()) {
//             console.log("handling first case!");
//             if (oldCredit) {
//               console.log("Same state & same tenant → Updating credit model...");
//               oldCredit.mealPlan = mealPlanId;
//               oldCredit.availableCredits = await getMealPlanCredits(mealPlanId,oldDBConnection);
//               oldCredit.usedCredits = 0;
//               oldCredit.mealPlanValidity = await getMealPlanValidity(mealPlanId,oldDBConnection);
//               oldCredit.mealPlanExpiryDate = calculateExpiryDate(oldCredit.mealPlanValidity);
//               await oldCredit.save();
//               // Here
//               const payment = new Payment({
//                 tenantId, // Save tenant ID
//                 userId:oldUserId,
//                 transactionId: razorpay_payment_id,
//                 amount: req.body.amount / 100,
//                 status: "SUCCESS",
//                 planDetails,
//               });
//               await payment.save();
//               // res.json({ success: true, message: "Payment verified", payment  });
//               return res.status(200).json({ success: true, message: "Meal plan updated successfully and Payment verified",payment,userId:oldUserId });
//             }
//           }

//           // **CASE 2: Same State, Different Tenant → Update Tenant IDs & Credit**
//           if (oldStateName === stateName && guestUser.tenantId.toString() !== tenantId.toString()) {
//             console.log("handling Second case!");
//             console.log("Same state & different tenant → Updating tenant IDs...");
//             oldUser.tenantId = tenantId;
//             guestUser.tenantId = tenantId;
//             await guestUser.save();
//             await oldUser.save();

//             if (oldCredit) {
//               oldCredit.tenantId = tenantId;
//               oldCredit.mealPlan = mealPlanId;
//               oldCredit.availableCredits = await getMealPlanCredits(mealPlanId,oldDBConnection);
//               oldCredit.usedCredits = 0;
//               oldCredit.mealPlanValidity = await getMealPlanValidity(mealPlanId,oldDBConnection);
//               oldCredit.mealPlanExpiryDate = calculateExpiryDate(oldCredit.mealPlanValidity);
//               await oldCredit.save();
//             } else {
//               // Create new Credit entry
//               console.log("Create new Credit entry")
//               await createNewCreditEntry(tenantId, oldUserId, mealPlanId, req.dbConnection);
//             }

//             const guestToken = jwt.sign(
//               { email, id: guestUser.userId,guestUserId:guestUser._id, role: guestUser.role, tenantId: guestUser.tenantId || null },
//               process.env.JWT_SECRET,
//               // { expiresIn: "12h" }
//             );

//             const payment = new Payment({
//               tenantId, // Save tenant ID
//               userId:guestUser.userId,
//               transactionId: razorpay_payment_id,
//               amount: req.body.amount / 100,
//               status: "SUCCESS",
//               planDetails,
//             });
//             await payment.save();
//             // res.json({ success: true, message: "Payment verified", payment  });
//             return res.status(200).json({ success: true,newToken:guestToken, message: "User tenant updated & meal plan linked and Payment verified",payment,userId:oldUserId });
//           }

//           // **CASE 3: Different State → Delete Old User & Create New One**
//           console.log("Handling third case")
//           console.log("Different state → Deleting old user & creating new one...");
//           // await OldUserModel.deleteOne({ _id: oldUserId });
//           // if (oldCredit) {
//           //   await OldCreditModel.deleteOne({ user: oldUserId });
//           // }

//             // Delete the specific user using _id and tenantId
//             await OldUserModel.deleteOne({ _id: oldUserId, tenantId: oldUser.tenantId });

//             // Delete the corresponding credit entry if it exists
//             if (oldCredit) {
//               await OldCreditModel.deleteOne({ user: oldUserId, tenantId: oldUser.tenantId });
//             }
//         }
//       }
//     }


//         // Step 3: Create New User in the Current State DB
//         const UserSchema = require("../../models/stateSpecific/User");
//         const User = req.dbConnection.model("User", UserSchema);
    
//         const newUser = new User({
//           tenantId,
//           state: stateName,
//           email,
//           password,
//           role,
//           name,
//           address,
//           contact,
//           mealPreferences,
//           fcmToken
//         });
    
//         await newUser.save();


//         // Step 4: Update GuestUser in Super Admin DB with new state & tenantId
//         guestUser.tenantId = tenantId;
//         guestUser.state = stateName;
//         guestUser.userId = newUser._id;
//         // await GuestUser.findByIdAndUpdate(guestUser._id, { _id: newUser._id });
//         await guestUser.save();
    
//         const guestToken = jwt.sign(
//               { email, id: newUser._id,guestUserId:guestUser._id, role: guestUser.role, tenantId: guestUser.tenantId || null },
//               process.env.JWT_SECRET,
//               // { expiresIn: "12h" }
//             );


//     // Step 5: Initialize Credit Model with Meal Plan Details
//     await createNewCreditEntry(tenantId, newUser._id, mealPlanId, req.dbConnection);
//             //here
//             const payment = new Payment({
//               tenantId, // Save tenant ID
//               userId:newUser._id,
//               transactionId: razorpay_payment_id,
//               amount: req.body.amount /100,
//               status: "SUCCESS",
//               planDetails,
//             });
//             await payment.save();
//     return res.status(201).json({ success: true,newToken:guestToken, message: "Meal plan purchased successfully and Payment verified", user: newUser,userId:newUser._id,payment });
    
//   } catch (error) {
//     console.error("Error verifying payment:", error);
//     res.status(500).json({ success: false, message: "Payment verification failed" });
//   }
// };


// exports.getUserPayments = async (req, res) => {
//   try {
//     console.log("I am hitting , getUserPayment")
//     const userId = req.user.id;
//     const tenantId = req.user.tenantId; // Tenant ID from request

//     // Convert tenantId to Mongoose ObjectId for efficient querying
//     const tenantObjectId = new mongoose.Types.ObjectId(tenantId);

//     // Import the Payment model from req.models
//     const { Payment } = req.models;

//     // Find payments for the user under the specific tenant, sorted by createdAt (latest first)
//     const payments = await Payment.find({ userId, tenantId: tenantObjectId })
//       .sort({ createdAt: -1 });

//     res.json({ success: true, payments });
//   } catch (error) {
//     console.error("Error fetching user payments:", error);
//     res.status(500).json({ success: false, message: "Failed to fetch payment history" });
//   }
// };





// /**
//  * Fetches the number of credits from the meal plan.
//  */
// const getMealPlanCredits = async (mealPlanId,dbConnection) => {
//   const MealPlanSchema = require("../../models/stateSpecific/MealPlan");
//   const MealPlan = dbConnection.model("MealPlan", MealPlanSchema);
//   const mealPlan = await MealPlan.findById(mealPlanId);
//   return mealPlan ? mealPlan.credits : 0;
// };

// /**
//  * Fetches the validity period from the meal plan.
//  */
// const getMealPlanValidity = async (mealPlanId,dbConnection) => {
//   const MealPlanSchema = require("../../models/stateSpecific/MealPlan");
//   const MealPlan = dbConnection.model("MealPlan", MealPlanSchema);
//   const mealPlan = await MealPlan.findById(mealPlanId);
//   return mealPlan ? mealPlan.validity : 0;
// };

// /**
//  * Calculates the expiration date for a meal plan.
//  */
// const calculateExpiryDate = (validity) => {
//   const expiryDate = new Date();
//   expiryDate.setDate(expiryDate.getDate() + validity);
//   return expiryDate;
// };

// /**
//  * Creates a new credit entry.
//  */
// const createNewCreditEntry = async (tenantId, userId, mealPlanId, dbConnection) => {
//   const CreditSchema = require("../../models/stateSpecific/Credit");
//   const Credit = dbConnection.model("Credit", CreditSchema);
//   const credits = await getMealPlanCredits(mealPlanId,dbConnection);
//   const validity = await getMealPlanValidity(mealPlanId,dbConnection);
//   const expiryDate = calculateExpiryDate(validity);

//   const newCredit = new Credit({
//     tenantId,
//     user: userId,
//     mealPlan: mealPlanId,
//     availableCredits: credits,
//     usedCredits: 0,
//     mealPlanValidity: validity,
//     mealPlanExpiryDate: expiryDate,
//   });

//   await newCredit.save();
// };




const Razorpay = require("razorpay");
const crypto = require("crypto");
const mongoose = require("mongoose");
require("dotenv").config();
const redisClient = require("../../config/redisClient")
const {purchaseMealPlan} = require("../../controllers/user/mealController");
const Tenant = require("../../models/superAdmin/Tenants");
const GuestUser = require("../../models/superAdmin/GuestUsers");
const UserSchema = require("../../models/stateSpecific/User");
const mealPlanSchema = require("../../models/stateSpecific/MealPlan");
const CreditSchema = require("../../models/stateSpecific/Credit");
const MealOptOutSchema = require("../../models/stateSpecific/MealOptOut");
const DeliverySchema = require("../../models/stateSpecific/Delivery");
const { connectToStateDB } = require("../../config/database");
const jwt = require("jsonwebtoken");
const {superAdminDB} = require("../../config/db");
const axios = require('axios');
const { randomUUID } = require('crypto');
const admin = require('../../index');


exports.createOrder = async (req, res) => {
  try {
    console.log("Create order API hit!");
    const { Payment } = req.models;

    // const { amount, mealPlanId, tenantId,contact,name } = req.body;
    const { amount,planDetails,tenantId,name,contact } = req.body;
    const {mealPlanId} = planDetails;
    const {guestUserId} = req.user;

    console.log("Data i am receiving in body: ",req.body)
    console.log("Data i am receiving in user: ",req.user)


    const cacheKey = `dashboard:${tenantId}`;
    await redisClient.del(cacheKey);
    console.log("Deleting the cache of this new entering tenant: ",tenantId)

    // const stateDB = superAdminDB;
    // Basic validation
    if (!amount || isNaN(amount) || amount <= 0) {
      return res.status(400).json({ success: false, message: "Invalid amount" });
    }
    if (!mealPlanId || !tenantId) {
      return res.status(400).json({ success: false, message: "Missing required fields" });
    }

    // Get tenant UPI ID
    const tenant = await superAdminDB.model("Tenant", Tenant.schema).findOne({ tenantId });
    if (!tenant?.razorpayAccountId) {
      return res.status(400).json({ success: false, message: "Tenant UPI ID not configured" });
    }
    console.log("tenant: ",tenant);
    console.log("randomUUID(): ",randomUUID())

    const payment = new Payment({
      tenantId, 
      guestUserId,
      userId:req.user.id || null,
      transactionId: randomUUID(),
      amount: amount, 
      status: "PENDING",
      planDetails,
      name,
      contact
    });
    await payment.save();
    console.log("Order Created Successfully: ",payment);
    
    res.json({
      success: true,
      message:"Order Created Successfully!",
      upi:tenant.razorpayAccountId,
      payment
    });

  } catch (error) {
    console.error("Payment link creation failed:", error.response?.data || error.message);
    res.status(500).json({ 
      success: false, 
      message: "Payment link creation failed",
      error: error.response?.data?.error?.description || "Internal server error"
    });
  }
};


exports.verifyPayment = async (req, res) => {

  try {
    console.log("Verify Payment API hit!");
    const { Payment } = req.models;
    const { User } = req.models;
    const {id,status} =req.body;

    if (!id) {
      return res.status(400).json({ success: false, message: "Payment ID is required" });
    }

    const payment = await Payment.findById(id);

    if(status==='FAILED'){
      payment.status = status;
      payment.response=true;
      await payment.save();
      return res.status(200).json({ success: false, message: "Payment Failed"});
    }

    if (!payment) {
      return res.status(404).json({ success: false, message: "Payment not found" });
    }


    //Rest Business Logic
    const cacheKey = `dashboard:${payment.tenantId}`;
    await redisClient.del(cacheKey);
    console.log("Deleting the cache of this new entering tenant: ",payment.tenantId)


    const cacheKey2 = `tiffinSystemCustomers:${payment.tenantId}`; // Unique cache key for each tenant
    await redisClient.del(cacheKey2);
    console.log("Deleting the cache of this new entering tenant: ",payment.tenantId)

    const cacheKey3 = `userCreditDashboard:${payment.tenantId}`; // Unique cache key for each tenant
    await redisClient.del(cacheKey3);
    console.log("Deleting the cache of this new entering tenant: ",payment.tenantId)



    //-----------------------Starting---------------------------//

    const guestUserId = payment.guestUserId;
    const stateName = req.header("stateName");

    if (!payment.tenantId || !payment.guestUserId || !stateName || !payment.planDetails.mealPlanId) {
      return res.status(400).json({ success: false, message: "Missing required parameters" });
    }

    const guestUser = await GuestUser.findById(guestUserId);
    if (!guestUser) {
      return res.status(404).json({ success: false, message: "Guest user not found" });
    }

    const { email, password, role, name, address, contact, mealPreferences, fcmToken } = guestUser;

    // Step 2: Handle Past User (If tenantId is not null, means user has past)
    if (guestUser.tenantId) {
      console.log("Deleting the cache of this past user past tenant: ",guestUser.tenantId)
      const cacheKey = `dashboard:${guestUser.tenantId}`;
      await redisClient.del(cacheKey);
      console.log("Deleted successfully! the cache of this past user past tenant: ",guestUser.tenantId)

      const cacheKey3 = `tiffinSystemCustomers:${guestUser.tenantId}`; // Unique cache key for each tenant
      await redisClient.del(cacheKey3);
      console.log("Deleting the cache of this new entering tenant: ",guestUser.tenantId)

      console.log("Handling Past History of User!");
      // const oldTenant = await Tenant.findById(guestUser.tenantId);
      // const oldTenant = await Tenant.findById(new mongoose.Types.ObjectId(tenantId));
      const oldTenant = await Tenant.findOne({ tenantId: new mongoose.Types.ObjectId(guestUser.tenantId) });

      console.log("OldTenant: ",oldTenant);

      if (oldTenant) {
        const oldStateName = oldTenant.stateName;
        let oldDBConnection = req.dbConnection;
        console.log("oldTenant: ",oldTenant)

        // If the state has changed, establish a new database connection
        if (oldStateName !== stateName) {
          console.log("Different state")
          oldDBConnection = await connectToStateDB(oldStateName);
        }

        // Access the User and Credit models in the previous state
        const UserSchema = require("../../models/stateSpecific/User");
        const CreditSchema = require("../../models/stateSpecific/Credit");
        const OldUserModel = oldDBConnection.model("User", UserSchema);
        const OldCreditModel = oldDBConnection.model("Credit", CreditSchema);
        
        // Find the old user
        // const oldUser = await OldUserModel.findOne({ email, tenantId: guestUser.tenantId });
        console.log("Line272")
        const oldUser = await OldUserModel.findOne({ email });
        console.log("OldUser: ",oldUser);


        if (oldUser) {
          console.log("Hii i am old user!")
          const oldUserId = oldUser._id;

          let oldCredit = await OldCreditModel.findOne({ user: oldUserId });

          // **CASE 1: Same State, Same Tenant → Just Update Credit**
          if (oldStateName === stateName && guestUser.tenantId.toString() === payment.tenantId.toString()) {
            console.log("handling first case!");
            if (oldCredit) {
              console.log("Same state & same tenant → Updating credit model...");
              oldCredit.mealPlan = payment.planDetails.mealPlanId;
              oldCredit.availableCredits = await getMealPlanCredits(payment.planDetails.mealPlanId,oldDBConnection);
              oldCredit.usedCredits = 0;
              oldCredit.mealPlanValidity = await getMealPlanValidity(payment.planDetails.mealPlanId,oldDBConnection);
              oldCredit.mealPlanExpiryDate = calculateExpiryDate(oldCredit.mealPlanValidity);
              await oldCredit.save();

              payment.status="SUCCESS";
              payment.userId = oldUserId;
              payment.response = true;
              await payment.save();

              return res.status(200).json({ success: true, message: "Meal plan updated successfully and Payment verified",payment,userId:oldUserId });
            }
          }

          // **CASE 2: Same State, Different Tenant → Update Tenant IDs & Credit**
          if (oldStateName === stateName && guestUser.tenantId.toString() !== payment.tenantId.toString()) {
            console.log("handling Second case!");
            console.log("Same state & different tenant → Updating tenant IDs...");
            oldUser.tenantId = payment.tenantId;
            guestUser.tenantId = payment.tenantId;
            await guestUser.save();
            await oldUser.save();

            if (oldCredit) {
              oldCredit.tenantId = payment.tenantId;
              oldCredit.mealPlan = payment.planDetails.mealPlanId;
              oldCredit.availableCredits = await getMealPlanCredits(payment.planDetails.mealPlanId,oldDBConnection);
              oldCredit.usedCredits = 0;
              oldCredit.mealPlanValidity = await getMealPlanValidity(payment.planDetails.mealPlanId,oldDBConnection);
              oldCredit.mealPlanExpiryDate = calculateExpiryDate(oldCredit.mealPlanValidity);
              await oldCredit.save();
            } else {
              // Create new Credit entry
              console.log("Create new Credit entry")
              await createNewCreditEntry(payment.tenantId, oldUserId, payment.planDetails.mealPlanId, req.dbConnection);
            }

            //Generate new token for the this user
            const guestToken = jwt.sign(
              { email, id: guestUser.userId,guestUserId:guestUser._id, role: guestUser.role, tenantId: guestUser.tenantId || null },
              process.env.JWT_SECRET,
              // { expiresIn: "12h" }
            );
            payment.status="SUCCESS";
            payment.userId = oldUserId;
            payment.response = true;
            await payment.save();

            const fcmToken = guestUser.fcmToken;

            //Send notification to the user
            console.log("Send notification to the user!")
            const message = {
              token: fcmToken,
              notification: {
                title: "Tiffin Service Update",
                body: "Your Payment has been confirmed!",
              },
              data: {
                status: "confirmed",
                guestToken
              },
            };
        
            try {
              await admin.messaging().send(message);
              console.log("Notification sent successfully");
            } catch (notificationError) {
              console.error("Failed to send notification, but continuing:", notificationError);
            }
            // const response = await admin.messaging().send(message);
            // console.log("FCM Notification Sent:", response);

            return res.status(200).json({ success: true,newToken:guestToken, message: "User tenant updated & meal plan linked and Payment verified",payment,userId:oldUserId });
          }

          // **CASE 3: Different State → Delete Old User & Create New One**
          console.log("Handling third case")
          console.log("Different state → Deleting old user & creating new one...");
          await OldUserModel.deleteOne({ _id: oldUserId, tenantId: oldUser.tenantId });
          // Delete the corresponding credit entry if it exists
          if (oldCredit) {
            await OldCreditModel.deleteOne({ user: oldUserId, tenantId: oldUser.tenantId });
          }
        }
      }
    }


        // Step 3: Create New User in the Current State DB
        const newUser = new User({
          tenantId:payment.tenantId,
          state: stateName,
          email,
          password,
          role,
          name,
          address,
          contact,
          mealPreferences,
          fcmToken
        });
    
        await newUser.save();


        // Step 4: Update GuestUser in Super Admin DB with new state & tenantId
        guestUser.tenantId = payment.tenantId;
        guestUser.state = stateName;
        guestUser.userId = newUser._id;
        await guestUser.save();
    
        const guestToken = jwt.sign(
              { email, id: newUser._id,guestUserId:guestUser._id, role: guestUser.role, tenantId: guestUser.tenantId || null },
              process.env.JWT_SECRET,
              // { expiresIn: "12h" }
            );
          

            // Make sure to update the guest user token

    // Step 5: Initialize Credit Model with Meal Plan Details
    await createNewCreditEntry(payment.tenantId, newUser._id, payment.planDetails.mealPlanId, req.dbConnection);
            //here
            // const payment = new Payment({
            //   tenantId, // Save tenant ID
            //   userId:newUser._id,
            //   transactionId: razorpay_payment_id,
            //   amount: req.body.amount /100,
            //   status: "SUCCESS",
            //   planDetails,
            // });
            payment.status="SUCCESS";
            payment.userId = newUser._id;  // Update userId
            payment.response = true;       // Mark response as true
  
            await payment.save();

            //Send notification to the user
            console.log("Send notification to the user!")
            const message = {
              token: fcmToken,
              notification: {
                title: "Tiffin Service Update",
                body: "Your Payment has been confirmed!",
              },
              data: {
                status: "confirmed",
                guestToken
              },
            };
        
            // const response = await admin.messaging().send(message);
            // console.log("FCM Notification Sent:", response);
            try {
              await admin.messaging().send(message);
              console.log("Notification sent successfully");
            } catch (notificationError) {
              console.error("Failed to send notification, but continuing:", notificationError);
            }
            

    return res.status(201).json({ success: true,newToken:guestToken, message: "Meal plan purchased successfully and Payment verified", user: newUser,userId:newUser._id,payment });
    
  } catch (error) {
    console.error("Error verifying payment:", error);
    res.status(500).json({ success: false, message: "Payment verification failed" });
  }
};

exports.getUserPayments = async (req, res) => {
  try {
    console.log("I am hitting , getUserPayment")
    const userId = req.user.id;
    const tenantId = req.user.tenantId; // Tenant ID from request

    // Convert tenantId to Mongoose ObjectId for efficient querying
    const tenantObjectId = new mongoose.Types.ObjectId(tenantId);

    // Import the Payment model from req.models
    const { Payment } = req.models;

    // Find payments for the user under the specific tenant, sorted by createdAt (latest first)
    const payments = await Payment.find({ userId, tenantId: tenantObjectId })
      .sort({ createdAt: -1 });

    res.json({ success: true, payments });
  } catch (error) {
    console.error("Error fetching user payments:", error);
    res.status(500).json({ success: false, message: "Failed to fetch payment history" });
  }
};





/**
 * Fetches the number of credits from the meal plan.
 */
const getMealPlanCredits = async (mealPlanId,dbConnection) => {
  const MealPlanSchema = require("../../models/stateSpecific/MealPlan");
  const MealPlan = dbConnection.model("MealPlan", MealPlanSchema);
  const mealPlan = await MealPlan.findById(mealPlanId);
  return mealPlan ? mealPlan.credits : 0;
};

/**
 * Fetches the validity period from the meal plan.
 */
const getMealPlanValidity = async (mealPlanId,dbConnection) => {
  const MealPlanSchema = require("../../models/stateSpecific/MealPlan");
  const MealPlan = dbConnection.model("MealPlan", MealPlanSchema);
  const mealPlan = await MealPlan.findById(mealPlanId);
  return mealPlan ? mealPlan.validity : 0;
};

/**
 * Calculates the expiration date for a meal plan.
 */
const calculateExpiryDate = (validity) => {
  const expiryDate = new Date();
  expiryDate.setDate(expiryDate.getDate() + validity);
  return expiryDate;
};

/**
 * Creates a new credit entry.
 */
const createNewCreditEntry = async (tenantId, userId, mealPlanId, dbConnection) => {
  const CreditSchema = require("../../models/stateSpecific/Credit");
  const Credit = dbConnection.model("Credit", CreditSchema);
  const credits = await getMealPlanCredits(mealPlanId,dbConnection);
  const validity = await getMealPlanValidity(mealPlanId,dbConnection);
  const expiryDate = calculateExpiryDate(validity);

  const newCredit = new Credit({
    tenantId,
    user: userId,
    mealPlan: mealPlanId,
    availableCredits: credits,
    usedCredits: 0,
    mealPlanValidity: validity,
    mealPlanExpiryDate: expiryDate,
  });

  await newCredit.save();
};
