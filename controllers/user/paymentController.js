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
const { Expo } = require('expo-server-sdk');
require('dotenv').config();

const expo = new Expo({ accessToken: process.env.EXPO_ACCESS_TOKEN });


// exports.createOrder = async (req, res) => {
//   try {
//     console.log("Create order API hit!");
//     const { Payment } = req.models;

//     // const { amount, mealPlanId, tenantId,contact,name } = req.body;
//     const { amount,planDetails,tenantId,name,contact } = req.body;
//     const {mealPlanId} = planDetails;
//     const {guestUserId} = req.user;

//     console.log("Data i am receiving in body: ",req.body)
//     console.log("Data i am receiving in user: ",req.user)


//     const cacheKey = `dashboard:${tenantId}`;
//     await redisClient.del(cacheKey);
//     console.log("Deleting the cache of this new entering tenant: ",tenantId)
    
//     if (!mealPlanId || !tenantId) {
//       return res.status(400).json({ success: false, message: "Missing required fields" });
//     }

//     // Get tenant UPI ID
//     const tenant = await superAdminDB.model("Tenant", Tenant.schema).findOne({ tenantId });
//     if (!tenant?.razorpayAccountId) {
//       return res.status(400).json({ success: false, message: "Tenant UPI ID not configured" });
//     }
//     console.log("tenant: ",tenant);
//     console.log("randomUUID(): ",randomUUID())

//     const payment = new Payment({
//       tenantId, 
//       guestUserId,
//       userId:req.user.id || null,
//       transactionId: randomUUID(),
//       amount: amount, 
//       status: "PENDING",
//       planDetails,
//       name,
//       contact
//     });
//     await payment.save();
//     console.log("Order Created Successfully: ",payment);
    
//     res.json({
//       success: true,
//       message:"Order Created Successfully!",
//       upi:tenant.razorpayAccountId,
//       payment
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


exports.createOrder = async (req, res) => {
  try {
    console.log("Create order API hit!");
    const { Payment } = req.models;

    const { amount, planDetails, tenantId, name, contact,notification } = req.body;
    const { mealPlanId } = planDetails;
    const { guestUserId } = req.user;


    console.log("Data i am receiving in body: ", req.body)
    console.log("Data i am receiving in user: ", req.user)

    const cacheKey = `dashboard:${tenantId}`;
    await redisClient.del(cacheKey);
    console.log("Deleting cache for tenant: ", tenantId)

    if (!mealPlanId || !tenantId) {
      return res.status(400).json({ success: false, message: "Missing required fields" });
    }

    // Fetch Tenant
    const tenant = await superAdminDB.model("Tenant", Tenant.schema).findOne({ tenantId });

    if (!tenant) {
      return res.status(404).json({ success: false, message: "Tenant not found" });
    }

    if (!tenant.razorpayAccountId) {
      return res.status(400).json({ success: false, message: "Tenant Razorpay Account ID not configured" });
    }

    // Create Payment
    const payment = new Payment({
      tenantId,
      guestUserId,
      userId: req.user.id || null,
      transactionId: randomUUID(),
      amount,
      status: "PENDING",
      planDetails,
      name,
      contact
    });
    await payment.save();
    console.log("Order Created Successfully: ", payment);

    // ✅ Now send notification to Tenant (if token exists)
    const pushToken = tenant.fcmToken;

  
    if (pushToken && notification) {
      if (pushToken.startsWith('ExponentPushToken')) {
        // Expo Notification
        if (!Expo.isExpoPushToken(pushToken)) {
          console.log("Invalid Expo token for tenant!");
        } else {
          console.log("Sending Expo notification to tenant");

          const expoMessage = [{
            to: pushToken,
            sound: 'default',
            title: 'New Tiffin Order',
            body: `A new order has been placed`,
            data: {
              status: "order-created",
              paymentId: payment._id.toString()
            },
          }];

          try {
            const tickets = await expo.sendPushNotificationsAsync(expoMessage);
            console.log("Expo notification sent to tenant: ", tickets);
          } catch (expoError) {
            console.error("Expo notification error: ", expoError);
          }
        }

      } else {
        // FCM Notification
        console.log("Sending FCM notification to tenant");

        const message = {
          token: pushToken,
          notification: {
            title: "New Tiffin Order",
            body: `A new order has been placed`,
          },
          data: {
            status: "order-created",
            paymentId: payment._id.toString()
          },
        };

        try {
          await admin.messaging().send(message);
          console.log("FCM notification sent to tenant");
        } catch (notificationError) {
          console.error("FCM notification error: ", notificationError);
        }
      }
    } else {
      console.log("No FCM/Expo token found for this tenant");
    }

    console.log("Returning Success")
    // Return Success
    res.json({
      success: true,
      message: "Order Created Successfully!",
      upi: tenant.razorpayAccountId,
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



exports.createOrderByAdmin = async (req, res) => {
  try {
    console.log("Create order API hit!");
    const { Payment } = req.models;

    const { amount, planDetails, tenantId, name, contact,notification,guestUserId } = req.body;
    const { mealPlanId } = planDetails;
    

    console.log("Data i am receiving in body: ", req.body)
    console.log("Data i am receiving in user: ", req.user)

    const cacheKey = `dashboard:${tenantId}`;
    await redisClient.del(cacheKey);
    console.log("Deleting cache for tenant: ", tenantId)

    if (!mealPlanId || !tenantId) {
      return res.status(400).json({ success: false, message: "Missing required fields" });
    }

    // Fetch Tenant
    const tenant = await superAdminDB.model("Tenant", Tenant.schema).findOne({ tenantId });

    if (!tenant) {
      return res.status(404).json({ success: false, message: "Tenant not found" });
    }

    if (!tenant.razorpayAccountId) {
      return res.status(400).json({ success: false, message: "Tenant Razorpay Account ID not configured" });
    }

    // Create Payment
    const payment = new Payment({
      tenantId,
      guestUserId,
      userId: req.user.id || null,
      transactionId: randomUUID(),
      amount,
      status: "PENDING",
      planDetails,
      name,
      contact
    });
    await payment.save();
    console.log("Order Created Successfully: ", payment);

    res.json({
      success: true,
      // message: "Order Created Successfully!",
      upi: tenant.razorpayAccountId,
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


// exports.verifyPayment = async (req, res) => {

//   try {
//     console.log("Verify Payment API hit!");
//     const { Payment } = req.models;
//     const { User } = req.models;
//     const {id,status} =req.body;

//     if (!id) {
//       return res.status(400).json({ success: false, message: "Payment ID is required" });
//     }

//     const payment = await Payment.findById(id);

//     if(status==='FAILED'){
//       payment.status = status;
//       payment.response=true;
//       await payment.save();
//       return res.status(200).json({ success: false, message: "Payment Failed"});
//     }

//     if (!payment) {
//       return res.status(404).json({ success: false, message: "Payment not found" });
//     }


//     //Rest Business Logic
//     const cacheKey = `dashboard:${payment.tenantId}`;
//     await redisClient.del(cacheKey);
//     console.log("Deleting the cache of this new entering tenant: ",payment.tenantId)


//     const cacheKey2 = `tiffinSystemCustomers:${payment.tenantId}`; // Unique cache key for each tenant
//     await redisClient.del(cacheKey2);
//     console.log("Deleting the cache of this new entering tenant: ",payment.tenantId)

//     const cacheKey3 = `userCreditDashboard:${payment.tenantId}`; // Unique cache key for each tenant
//     await redisClient.del(cacheKey3);
//     console.log("Deleting the cache of this new entering tenant: ",payment.tenantId)



//     //-----------------------Starting---------------------------//

//     const guestUserId = payment.guestUserId;
//     const stateName = req.header("stateName");

//     if (!payment.tenantId || !payment.guestUserId || !stateName || !payment.planDetails.mealPlanId) {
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

//       const cacheKey3 = `tiffinSystemCustomers:${guestUser.tenantId}`; // Unique cache key for each tenant
//       await redisClient.del(cacheKey3);
//       console.log("Deleting the cache of this new entering tenant: ",guestUser.tenantId)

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
//           const oldUserId = oldUser._id;

//           let oldCredit = await OldCreditModel.findOne({ user: oldUserId });

//           // **CASE 1: Same State, Same Tenant → Just Update Credit**
//           if (oldStateName === stateName && guestUser.tenantId.toString() === payment.tenantId.toString()) {
//             console.log("handling first case!");
//             if (oldCredit) {
//               console.log("Same state & same tenant → Updating credit model...");
//               oldCredit.mealPlan = payment.planDetails.mealPlanId;
//               oldCredit.availableCredits = await getMealPlanCredits(payment.planDetails.mealPlanId,oldDBConnection);
//               oldCredit.usedCredits = 0;
//               oldCredit.mealPlanValidity = await getMealPlanValidity(payment.planDetails.mealPlanId,oldDBConnection);
//               oldCredit.mealPlanExpiryDate = calculateExpiryDate(oldCredit.mealPlanValidity);
//               await oldCredit.save();

//               payment.status="SUCCESS";
//               payment.userId = oldUserId;
//               payment.response = true;
//               await payment.save();

//               return res.status(200).json({ success: true, message: "Meal plan updated successfully and Payment verified",payment,userId:oldUserId });
//             }
//           }

//           // **CASE 2: Same State, Different Tenant → Update Tenant IDs & Credit**
//           if (oldStateName === stateName && guestUser.tenantId.toString() !== payment.tenantId.toString()) {
//             console.log("handling Second case!");
//             console.log("Same state & different tenant → Updating tenant IDs...");
//             oldUser.tenantId = payment.tenantId;
//             guestUser.tenantId = payment.tenantId;
//             await guestUser.save();
//             await oldUser.save();

//             if (oldCredit) {
//               oldCredit.tenantId = payment.tenantId;
//               oldCredit.mealPlan = payment.planDetails.mealPlanId;
//               oldCredit.availableCredits = await getMealPlanCredits(payment.planDetails.mealPlanId,oldDBConnection);
//               oldCredit.usedCredits = 0;
//               oldCredit.mealPlanValidity = await getMealPlanValidity(payment.planDetails.mealPlanId,oldDBConnection);
//               oldCredit.mealPlanExpiryDate = calculateExpiryDate(oldCredit.mealPlanValidity);
//               await oldCredit.save();
//             } else {
//               // Create new Credit entry
//               console.log("Create new Credit entry")
//               await createNewCreditEntry(payment.tenantId, oldUserId, payment.planDetails.mealPlanId, req.dbConnection);
//             }

//             //Generate new token for the this user
//             const guestToken = jwt.sign(
//               { email, id: guestUser.userId,guestUserId:guestUser._id, role: guestUser.role, tenantId: guestUser.tenantId || null },
//               process.env.JWT_SECRET,
//               // { expiresIn: "12h" }
//             );
//             payment.status="SUCCESS";
//             payment.userId = oldUserId;
//             payment.response = true;
//             await payment.save();

//             const fcmToken = guestUser.fcmToken;
//             const pushToken = fcmToken || guestUser.pushToken;


//              // Check if Expo token or FCM token
//                 if (pushToken && pushToken.startsWith('ExponentPushToken')) {
//                   // ✅ Expo notification
//                   if (!Expo.isExpoPushToken(pushToken)) {
//                     return res.status(400).json({ success: false, message: 'Invalid Expo push token' });
//                   }
//                   console.log("Expo push token is valid, sending notification to iOS device...");
            
//                   const expoMessage = [{
//                     to: pushToken,
//                     sound: 'default',
//                     title: 'Tiffin Service Update',
//                     body: `Your Payment has been confirmed!`,
//                     data: {
//                       status: "confirmed",
//                       guestToken 
//                     },
//                   }];
            
//                   console.log("Expo message: ", expoMessage);
            
//                   try {
//                     const tickets = await expo.sendPushNotificationsAsync(expoMessage);
//                     console.log("Expo notification sent:", tickets);
//                   } catch (expoError) {
//                     console.error("Expo notification error:", expoError);
//                   }
//                 }
//                 else{

//               //Send notification to the user
//               console.log("Send notification to the user!")
//               const message = {
//                 token: fcmToken,
//                 notification: {
//                   title: "Tiffin Service Update",
//                   body: "Your Payment has been confirmed!",
//                 },
//                 data: {
//                   status: "confirmed",
//                   guestToken
//                 },
//               };
            
//               try {
//                 await admin.messaging().send(message);
//                 console.log("Notification sent successfully");
//               } catch (notificationError) {
//                 console.error("Failed to send notification, but continuing:", notificationError);
//               }

//             }
//             // const response = await admin.messaging().send(message);
//             // console.log("FCM Notification Sent:", response);

//             return res.status(200).json({ success: true,newToken:guestToken, message: "User tenant updated & meal plan linked and Payment verified",payment,userId:oldUserId });
//           }

//           // **CASE 3: Different State → Delete Old User & Create New One**
//           console.log("Handling third case")
//           console.log("Different state → Deleting old user & creating new one...");
//           await OldUserModel.deleteOne({ _id: oldUserId, tenantId: oldUser.tenantId });
//           // Delete the corresponding credit entry if it exists
//           if (oldCredit) {
//             await OldCreditModel.deleteOne({ user: oldUserId, tenantId: oldUser.tenantId });
//           }
//         }
//       }
//     }

//         // Step 3: Create New User in the Current State DB
//         const newUser = new User({
//           tenantId:payment.tenantId,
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
//         guestUser.tenantId = payment.tenantId;
//         guestUser.state = stateName;
//         guestUser.userId = newUser._id;
//         await guestUser.save();
    
//         const guestToken = jwt.sign(
//               { email, id: newUser._id,guestUserId:guestUser._id, role: guestUser.role, tenantId: guestUser.tenantId || null },
//               process.env.JWT_SECRET,
//               // { expiresIn: "12h" }
//             );
          

//             // Make sure to update the guest user token

//             // Step 5: Initialize Credit Model with Meal Plan Details
//             await createNewCreditEntry(payment.tenantId, newUser._id, payment.planDetails.mealPlanId, req.dbConnection);

//             payment.status="SUCCESS";
//             payment.userId = newUser._id;  // Update userId
//             payment.response = true;       // Mark response as true
  
//             await payment.save();

//             const pushToken = fcmToken;

//             if (pushToken && pushToken.startsWith('ExponentPushToken')) {
//                   // ✅ Expo notification
//                   if (!Expo.isExpoPushToken(pushToken)) {
//                     return res.status(400).json({ success: false, message: 'Invalid Expo push token' });
//                   }
//                   console.log("Expo push token is valid, sending notification to iOS device...");
            
//                   const expoMessage = [{
//                     to: pushToken,
//                     sound: 'default',
//                     title: 'Tiffin Service Update',
//                     body: `Your Payment has been confirmed!`,
//                     data: {
//                       status: "confirmed",
//                       stateName:stateName,
//                       guestToken 
//                     },
//                   }];
            
//                   console.log("Expo message: ", expoMessage);
            
//                   try {
//                     const tickets = await expo.sendPushNotificationsAsync(expoMessage);
//                     console.log("Expo notification sent:", tickets);
//                   } catch (expoError) {
//                     console.error("Expo notification error:", expoError);
//                   }
//                 }
//             else{

//             //Send notification to the user
//             console.log("Send notification to the user!")
//             const message = {
//               token: fcmToken,
//               notification: {
//                 title: "Tiffin Service Update",
//                 body: "Your Payment has been confirmed!",
//               },
//               data: {
//                 status: "confirmed",
//                 stateName:stateName,
//                 guestToken
//               },
//             };
        
//             // const response = await admin.messaging().send(message);
//             // console.log("FCM Notification Sent:", response);
//             try {
//               await admin.messaging().send(message);
//               console.log("Notification sent successfully");
//             } catch (notificationError) {
//               console.error("Failed to send notification, but continuing:", notificationError);
//             }
            
//           }

//     return res.status(200).json({ success: true,newToken:guestToken, message: "Meal plan purchased successfully and Payment verified", user: newUser,userId:newUser._id,payment });
    
//   } catch (error) {
//     console.error("Error verifying payment:", error);
//     res.status(500).json({ success: false, message: "Payment verification failed" });
//   }
// };

exports.verifyPayment = async (req, res) => {
  try {
    console.log("Verify Payment API hit!");
    const { Payment } = req.models;
    const { User } = req.models;
    const { id, status } = req.body;

    if (!id) {
      return res.status(400).json({ success: false, message: "Payment ID is required" });
    }

    const payment = await Payment.findById(id);

    if (status === 'FAILED') {
      payment.status = status;
      payment.response = true;
      await payment.save();
      return res.status(200).json({ success: false, message: "Payment Failed" });
    }

    if (!payment) {
      return res.status(404).json({ success: false, message: "Payment not found" });
    }

    //Rest Business Logic
    const cacheKey = `dashboard:${payment.tenantId}`;
    await redisClient.del(cacheKey);
    console.log("Deleting the cache of this new entering tenant: ", payment.tenantId);

    const cacheKey2 = `tiffinSystemCustomers:${payment.tenantId}`;
    await redisClient.del(cacheKey2);
    console.log("Deleting the cache of this new entering tenant: ", payment.tenantId);

    const cacheKey3 = `userCreditDashboard:${payment.tenantId}`;
    await redisClient.del(cacheKey3);
    console.log("Deleting the cache of this new entering tenant: ", payment.tenantId);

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
      console.log("Deleting the cache of this past user past tenant: ", guestUser.tenantId);
      const cacheKey = `dashboard:${guestUser.tenantId}`;
      await redisClient.del(cacheKey);
      console.log("Deleted successfully! the cache of this past user past tenant: ", guestUser.tenantId);

      const cacheKey3 = `tiffinSystemCustomers:${guestUser.tenantId}`;
      await redisClient.del(cacheKey3);
      console.log("Deleting the cache of this new entering tenant: ", guestUser.tenantId);

      console.log("Handling Past History of User!");
      const oldTenant = await Tenant.findOne({ tenantId: new mongoose.Types.ObjectId(guestUser.tenantId) });

      console.log("OldTenant: ", oldTenant);

      if (oldTenant) {
        const oldStateName = oldTenant.stateName;
        let oldDBConnection = req.dbConnection;
        console.log("oldTenant: ", oldTenant);

        // If the state has changed, establish a new database connection
        if (oldStateName !== stateName) {
          console.log("Different state");
          oldDBConnection = await connectToStateDB(oldStateName);
        }

        // Access the User and Credit models in the previous state
        const UserSchema = require("../../models/stateSpecific/User");
        const CreditSchema = require("../../models/stateSpecific/Credit");
        const OldUserModel = oldDBConnection.model("User", UserSchema);
        const OldCreditModel = oldDBConnection.model("Credit", CreditSchema);

        // Find the old user
        console.log("Line272");
        const oldUser = await OldUserModel.findOne({ email });
        console.log("OldUser: ", oldUser);

        if (oldUser) {
          console.log("Hi i am old user!");
          const oldUserId = oldUser._id;

          let oldCredit = await OldCreditModel.findOne({ user: oldUserId });

          // **CASE 1: Same State, Same Tenant → Just Update Credit**
          if (oldStateName === stateName && guestUser.tenantId.toString() === payment.tenantId.toString()) {
            console.log("handling first case!");
            if (oldCredit) {
              console.log("Same state & same tenant → Updating credit model...");
              
              // Get meal plan to determine type - NEW LOGIC FOR DINE IN
              const MealPlanSchema = require("../../models/stateSpecific/MealPlan");
              const MealPlan = oldDBConnection.model("MealPlan", MealPlanSchema);
              const mealPlan = await MealPlan.findById(payment.planDetails.mealPlanId);
              
              oldCredit.mealPlan = payment.planDetails.mealPlanId;
              oldCredit.usedCredits = 0;
              oldCredit.mealPlanValidity = await getMealPlanValidity(payment.planDetails.mealPlanId, oldDBConnection);
              oldCredit.mealPlanExpiryDate = calculateExpiryDate(oldCredit.mealPlanValidity);
              
              if (mealPlan && mealPlan.type === 'Dine In') {
                // For Dine In: use creditBalances instead of availableCredits
                oldCredit.availableCredits = 0;
                oldCredit.creditBalances = mealPlan.allowances.map(allowance => ({
                  mealType: allowance.mealType,
                  remaining: allowance.quantity
                }));
              } else {
                // For regular plans: use availableCredits as before
                oldCredit.availableCredits = await getMealPlanCredits(payment.planDetails.mealPlanId, oldDBConnection);
                oldCredit.creditBalances = [];
              }
              
              await oldCredit.save();

              payment.status = "SUCCESS";
              payment.userId = oldUserId;
              payment.response = true;
              await payment.save();

              return res.status(200).json({ success: true, message: "Meal plan updated successfully and Payment verified", payment, userId: oldUserId });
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
              // Get meal plan to determine type - NEW LOGIC FOR DINE IN
              const MealPlanSchema = require("../../models/stateSpecific/MealPlan");
              const MealPlan = oldDBConnection.model("MealPlan", MealPlanSchema);
              const mealPlan = await MealPlan.findById(payment.planDetails.mealPlanId);
              
              oldCredit.tenantId = payment.tenantId;
              oldCredit.mealPlan = payment.planDetails.mealPlanId;
              oldCredit.usedCredits = 0;
              oldCredit.mealPlanValidity = await getMealPlanValidity(payment.planDetails.mealPlanId, oldDBConnection);
              oldCredit.mealPlanExpiryDate = calculateExpiryDate(oldCredit.mealPlanValidity);
              
              if (mealPlan && mealPlan.type === 'Dine In') {
                // For Dine In: use creditBalances instead of availableCredits
                oldCredit.availableCredits = 0;
                oldCredit.creditBalances = mealPlan.allowances.map(allowance => ({
                  mealType: allowance.mealType,
                  remaining: allowance.quantity
                }));
              } else {
                // For regular plans: use availableCredits as before
                oldCredit.availableCredits = await getMealPlanCredits(payment.planDetails.mealPlanId, oldDBConnection);
                oldCredit.creditBalances = [];
              }
              
              await oldCredit.save();
            } else {
              // Create new Credit entry - MODIFIED TO HANDLE DINE IN
              console.log("Create new Credit entry");
              await createNewCreditEntryWithDineIn(payment.tenantId, oldUserId, payment.planDetails.mealPlanId, req.dbConnection);
            }

            //Generate new token for the this user
            const guestToken = jwt.sign(
              { email, id: guestUser.userId, guestUserId: guestUser._id, role: guestUser.role, tenantId: guestUser.tenantId || null },
              process.env.JWT_SECRET,
            );
            payment.status = "SUCCESS";
            payment.userId = oldUserId;
            payment.response = true;
            await payment.save();

            const fcmToken = guestUser.fcmToken;
            const pushToken = fcmToken || guestUser.pushToken;

            // Check if Expo token or FCM token
            if (pushToken && pushToken.startsWith('ExponentPushToken')) {
              // ✅ Expo notification
              if (!Expo.isExpoPushToken(pushToken)) {
                return res.status(400).json({ success: false, message: 'Invalid Expo push token' });
              }
              console.log("Expo push token is valid, sending notification to iOS device...");

              const expoMessage = [{
                to: pushToken,
                sound: 'default',
                title: 'Tiffin Service Update',
                body: `Your Payment has been confirmed!`,
                data: {
                  status: "confirmed",
                  guestToken
                },
              }];

              console.log("Expo message: ", expoMessage);

              try {
                const tickets = await expo.sendPushNotificationsAsync(expoMessage);
                console.log("Expo notification sent:", tickets);
              } catch (expoError) {
                console.error("Expo notification error:", expoError);
              }
            }
            else {
              //Send notification to the user
              console.log("Send notification to the user!");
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
            }

            return res.status(200).json({ success: true, newToken: guestToken, message: "User tenant updated & meal plan linked and Payment verified", payment, userId: oldUserId });
          }

          // **CASE 3: Different State → Delete Old User & Create New One**
          console.log("Handling third case");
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
      tenantId: payment.tenantId,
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
      { email, id: newUser._id, guestUserId: guestUser._id, role: guestUser.role, tenantId: guestUser.tenantId || null },
      process.env.JWT_SECRET,
    );

    // Step 5: Initialize Credit Model with Meal Plan Details - MODIFIED FOR DINE IN
    await createNewCreditEntryWithDineIn(payment.tenantId, newUser._id, payment.planDetails.mealPlanId, req.dbConnection);

    payment.status = "SUCCESS";
    payment.userId = newUser._id;  // Update userId
    payment.response = true;       // Mark response as true

    await payment.save();

    const pushToken = fcmToken;

    if (pushToken && pushToken.startsWith('ExponentPushToken')) {
      // ✅ Expo notification
      if (!Expo.isExpoPushToken(pushToken)) {
        return res.status(400).json({ success: false, message: 'Invalid Expo push token' });
      }
      console.log("Expo push token is valid, sending notification to iOS device...");

      const expoMessage = [{
        to: pushToken,
        sound: 'default',
        title: 'Tiffin Service Update',
        body: `Your Payment has been confirmed!`,
        data: {
          status: "confirmed",
          stateName: stateName,
          guestToken
        },
      }];

      console.log("Expo message: ", expoMessage);

      try {
        const tickets = await expo.sendPushNotificationsAsync(expoMessage);
        console.log("Expo notification sent:", tickets);
      } catch (expoError) {
        console.error("Expo notification error:", expoError);
      }
    }
    else {
      //Send notification to the user
      console.log("Send notification to the user!");
      const message = {
        token: fcmToken,
        notification: {
          title: "Tiffin Service Update",
          body: "Your Payment has been confirmed!",
        },
        data: {
          status: "confirmed",
          stateName: stateName,
          guestToken
        },
      };

      try {
        await admin.messaging().send(message);
        console.log("Notification sent successfully");
      } catch (notificationError) {
        console.error("Failed to send notification, but continuing:", notificationError);
      }
    }

    return res.status(200).json({ success: true, newToken: guestToken, message: "Meal plan purchased successfully and Payment verified", user: newUser, userId: newUser._id, payment });

  } catch (error) {
    console.error("Error verifying payment:", error);
    res.status(500).json({ success: false, message: "Payment verification failed" });
  }
};

// NEW HELPER FUNCTION - ADD THIS TO THE BOTTOM OF YOUR FILE
const createNewCreditEntryWithDineIn = async (tenantId, userId, mealPlanId, dbConnection) => {
  const CreditSchema = require("../../models/stateSpecific/Credit");
  const Credit = dbConnection.model("Credit", CreditSchema);
  
  // Get meal plan to check type
  const MealPlanSchema = require("../../models/stateSpecific/MealPlan");
  const MealPlan = dbConnection.model("MealPlan", MealPlanSchema);
  const mealPlan = await MealPlan.findById(mealPlanId);
  
  const validity = await getMealPlanValidity(mealPlanId, dbConnection);
  const expiryDate = calculateExpiryDate(validity);
  
  let creditData = {
    tenantId,
    user: userId,
    mealPlan: mealPlanId,
    usedCredits: 0,
    mealPlanValidity: validity,
    mealPlanExpiryDate: expiryDate,
  };
  
  if (mealPlan && mealPlan.type === 'Dine In') {
    // For Dine In: use creditBalances
    creditData.availableCredits = 0;
    creditData.creditBalances = mealPlan.allowances ? mealPlan.allowances.map(allowance => ({
      mealType: allowance.mealType,
      remaining: allowance.quantity
    })) : [];
  } else {
    // For regular plans: use availableCredits
    const credits = await getMealPlanCredits(mealPlanId, dbConnection);
    creditData.availableCredits = credits;
    creditData.creditBalances = [];
  }
  
  const newCredit = new Credit(creditData);
  await newCredit.save();
  return newCredit;
};



exports.verifyPaymentByAdmin = async (req, res) => {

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
            const pushToken = fcmToken || guestUser.pushToken;


             // Check if Expo token or FCM token
            //     if (pushToken && pushToken.startsWith('ExponentPushToken')) {
            //       // ✅ Expo notification
            //       if (!Expo.isExpoPushToken(pushToken)) {
            //         return res.status(400).json({ success: false, message: 'Invalid Expo push token' });
            //       }
            //       console.log("Expo push token is valid, sending notification to iOS device...");
            
            //       const expoMessage = [{
            //         to: pushToken,
            //         sound: 'default',
            //         title: 'Tiffin Service Update',
            //         body: `Your Payment has been confirmed!`,
            //         data: {
            //           status: "confirmed",
            //           guestToken 
            //         },
            //       }];
            
            //       console.log("Expo message: ", expoMessage);
            
            //       try {
            //         const tickets = await expo.sendPushNotificationsAsync(expoMessage);
            //         console.log("Expo notification sent:", tickets);
            //       } catch (expoError) {
            //         console.error("Expo notification error:", expoError);
            //       }
            //     }
            //     else{

            //   //Send notification to the user
            //   console.log("Send notification to the user!")
            //   const message = {
            //     token: fcmToken,
            //     notification: {
            //       title: "Tiffin Service Update",
            //       body: "Your Payment has been confirmed!",
            //     },
            //     data: {
            //       status: "confirmed",
            //       guestToken
            //     },
            //   };
            
            //   try {
            //     await admin.messaging().send(message);
            //     console.log("Notification sent successfully");
            //   } catch (notificationError) {
            //     console.error("Failed to send notification, but continuing:", notificationError);
            //   }

            // }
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

            payment.status="SUCCESS";
            payment.userId = newUser._id;  // Update userId
            payment.response = true;       // Mark response as true
  
            await payment.save();

          //   const pushToken = fcmToken;

          //   if (pushToken && pushToken.startsWith('ExponentPushToken')) {
          //         // ✅ Expo notification
          //         if (!Expo.isExpoPushToken(pushToken)) {
          //           return res.status(400).json({ success: false, message: 'Invalid Expo push token' });
          //         }
          //         console.log("Expo push token is valid, sending notification to iOS device...");
            
          //         const expoMessage = [{
          //           to: pushToken,
          //           sound: 'default',
          //           title: 'Tiffin Service Update',
          //           body: `Your Payment has been confirmed!`,
          //           data: {
          //             status: "confirmed",
          //             stateName:stateName,
          //             guestToken 
          //           },
          //         }];
            
          //         console.log("Expo message: ", expoMessage);
            
          //         try {
          //           const tickets = await expo.sendPushNotificationsAsync(expoMessage);
          //           console.log("Expo notification sent:", tickets);
          //         } catch (expoError) {
          //           console.error("Expo notification error:", expoError);
          //         }
          //       }
          //   else{

          //   //Send notification to the user
          //   console.log("Send notification to the user!")
          //   const message = {
          //     token: fcmToken,
          //     notification: {
          //       title: "Tiffin Service Update",
          //       body: "Your Payment has been confirmed!",
          //     },
          //     data: {
          //       status: "confirmed",
          //       stateName:stateName,
          //       guestToken
          //     },
          //   };
        
          //   // const response = await admin.messaging().send(message);
          //   // console.log("FCM Notification Sent:", response);
          //   try {
          //     await admin.messaging().send(message);
          //     console.log("Notification sent successfully");
          //   } catch (notificationError) {
          //     console.error("Failed to send notification, but continuing:", notificationError);
          //   }
            
          // }

    return res.status(200).json({ success: true,newToken:guestToken, message: "Meal plan purchased successfully and Payment verified", user: newUser,userId:newUser._id,payment });
    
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
