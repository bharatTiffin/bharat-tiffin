const mongoose = require("mongoose");
const redisClient = require("../../config/redisClient")
const admin = require('../../index');
const CreditSchema = require("../../models/stateSpecific/Credit");
const { Expo } = require('expo-server-sdk');
require('dotenv').config();
const expo = new Expo({ accessToken: process.env.EXPO_ACCESS_TOKEN });

// const getDashboardData = async (req, res) => {
//     try {
//         const cacheKey = `dashboard:${req.user.tenantId}`; // Unique key for caching
        
//         // 1. Check if data is in Redis
//         const cachedData = await redisClient.get(cacheKey);
//         if (cachedData) {
//             console.log("Cache Hit: Returning Cached Data");
//             return res.status(200).json(JSON.parse(cachedData)); // Return cached response
//         }

//         console.log("Cache Miss: Fetching from MongoDB");

//         // Convert tenantId to MongoDB ObjectId
//         const tenantId = new mongoose.Types.ObjectId(req.user.tenantId);
        
//         // Get models from req.models
//         const { User, Credit, MealPlan,Payment,Delivery } = req.models;

//         // // Get all customers for the tenant
//         // const customers = await User.find({ tenantId, role: "customer" })
//         //     .select("_id name contact address fcmToken");
//         const customers = await User.find({ tenantId, role: { $in: ["customer", "guest"] } })
//         .select("_id name contact address fcmToken");

//         const customerIds = customers.map(user => user._id);

//         // Filter customers who have a valid meal plan
//         const activeCredits = await Credit.find({
//             tenantId,
//             user: { $in: customerIds },
//             mealPlan: { $ne: null },
//         }).select("user mealPlan mealPlanExpiryDate");
//         const activeCustomerIds = activeCredits.map(credit => credit.user.toString());

//         // Count total customers with a meal plan
//         const totalCustomers = activeCustomerIds.length;

//         // Get all meal plans for the tenant
//         const mealPlans = await MealPlan.find({ tenantId })
//             .select("_id name type");

//         // Compute lowerStats dynamically
//         const lowerStats = {};
//         for (const plan of mealPlans) {
//             const count = await Credit.countDocuments({
//                 tenantId,
//                 user: { $in: activeCustomerIds },
//                 mealPlan: plan._id,
//             });

//             lowerStats[plan.name] = {
//                 type: plan.type,
//                 totalCustomers: count,
//             };
//         }

//         // Get all delivery partners for the tenant
//         const deliveryPartners = await User.find({ tenantId, role: "delivery" })
//             .select("name email address");

//         // Get plan purchased users sorted by expiry date (ascending order)
//         const planUsers = await Credit.find({
//             tenantId,
//             user: { $in: activeCustomerIds },
//         })
//             .populate("user", "name contact fcmToken")
//             .populate("mealPlan", "name")
//             .sort({ mealPlanExpiryDate: 1 }) // Sorting by nearest expiry
//             .select("user mealPlan mealPlanExpiryDate availableCredits  createdAt");

//         const PlanPurchasedUser = planUsers.map(credit => ({
//             name: credit.user.name,
//             contact: credit.user.contact,
//             availableCredits: credit.availableCredits,
//             Plan: credit.mealPlan?.name  || "--",
//             Date: credit?.createdAt.toISOString().split("T")[0],
//             Expiry: credit?.mealPlanExpiryDate.toISOString().split("T")[0],
//             fcmtoken: credit.user.fcmToken,
//             _id: credit._id
//         }));


//         // Calculate total revenue for this month (Added this block)
//         const startOfMonth = new Date();
//         startOfMonth.setDate(1);
//         startOfMonth.setHours(0, 0, 0, 0);

//         const endOfMonth = new Date();
//         endOfMonth.setMonth(endOfMonth.getMonth() + 1, 0);
//         endOfMonth.setHours(23, 59, 59, 999);

//         const totalRevenue = await Payment.aggregate([
//             {
//                 $match: {
//                     tenantId,
//                     status: "SUCCESS",
//                     createdAt: { $gte: startOfMonth, $lte: endOfMonth }
//                 }
//             },
//             {
//                 $group: {
//                     _id: null,
//                     total: { $sum: "$amount" }
//                 }
//             }
//         ]);

//         const revenue = totalRevenue.length > 0 ? totalRevenue[0].total : 0;

//         // Fetch today's total and missed deliveries (New Addition)
//         const startOfDay = new Date();
//         startOfDay.setHours(0, 0, 0, 0);
        
//         const endOfDay = new Date();
//         endOfDay.setHours(23, 59, 59, 999);

//         const startOfDayUTC = new Date(Date.UTC(
//             startOfDay.getUTCFullYear(), 
//             startOfDay.getUTCMonth(), 
//             startOfDay.getUTCDate(), 
//             0, 0, 0, 0
//         ));
        
//         const endOfDayUTC = new Date(Date.UTC(
//             endOfDay.getUTCFullYear(), 
//             endOfDay.getUTCMonth(), 
//             endOfDay.getUTCDate(), 
//             23, 59, 59, 999
//         ));

        
//         const totalDeliveriesToday = await Delivery.countDocuments({ 
//             tenantId, 
//             createdAt: { 
//                 $gte: startOfDayUTC, 
//                 $lte: endOfDayUTC
//             }
//         });
        
//         const missedDeliveriesToday = await Delivery.countDocuments({ 
//             tenantId, 
//             createdAt: { 
//                 $gte: startOfDayUTC, 
//                 $lte: endOfDayUTC
//             }, 
//             status: "Missed" 
//         });

//         const pendingPaymentsCount = await Payment.countDocuments({
//             tenantId,
//             status: "PENDING",
//             createdAt: { $gte: startOfMonth, $lte: endOfMonth }
//         });

        
//         const responseData = {
//             totalCustomer: totalCustomers,
//             lowerStats,
//             DeliveryPartners: deliveryPartners,
//             PlanPurchasedUser,
//             totalRevenue: revenue,
//             totalDeliveriesToday,
//             missedDeliveriesToday,
//             pendingPaymentsCount
//         };

//         // 2. Store data in Redis (Set Expiry for 10 minutes)
//         await redisClient.set(cacheKey, JSON.stringify(responseData), {
//             EX: 600, // Expire after 600 seconds (10 minutes)
//         });
        
//         res.status(200).json({
//             totalCustomer: totalCustomers,
//             lowerStats,
//             DeliveryPartners: deliveryPartners,
//             PlanPurchasedUser,
//             totalRevenue: revenue,
//             totalDeliveriesToday,
//             missedDeliveriesToday
//         });
//     } catch (error) {
//         console.error(error);
//         res.status(500).json({ message: "Internal Server Error" });
//     }
// };



const getDashboardData = async (req, res) => {
    try {
        const cacheKey = `dashboard:${req.user.tenantId}`;
        
        // 1. Check if data is in Redis
        const cachedData = await redisClient.get(cacheKey);
        if (cachedData) {
            console.log("Cache Hit: Returning Cached Data");
            return res.status(200).json(JSON.parse(cachedData));
        }

        console.log("Cache Miss: Fetching from MongoDB");

        const tenantId = new mongoose.Types.ObjectId(req.user.tenantId);
        const { User, Credit, MealPlan, Payment, Delivery } = req.models;

        // Customers
        const customers = await User.find({ tenantId, role: { $in: ["customer", "guest"] } })
            .select("_id name contact address fcmToken");
        const customerIds = customers.map(u => u._id);

        // Active credits
        const activeCredits = await Credit.find({
            tenantId,
            user: { $in: customerIds },
            mealPlan: { $ne: null },
        }).select("user mealPlan mealPlanExpiryDate");
        const activeCustomerIds = activeCredits.map(c => c.user.toString());
        const totalCustomers = activeCustomerIds.length;

        // Meal plan stats
        const mealPlans = await MealPlan.find({ tenantId }).select("_id name type");
        const lowerStats = {};
        for (const plan of mealPlans) {
            const count = await Credit.countDocuments({
                tenantId,
                user: { $in: activeCustomerIds },
                mealPlan: plan._id,
            });
            lowerStats[plan.name] = { type: plan.type, totalCustomers: count };
        }

        // Delivery partners
        const deliveryPartners = await User.find({ tenantId, role: "delivery" })
            .select("name email address");

        // Plan purchased users
        const planUsers = await Credit.find({ tenantId, user: { $in: activeCustomerIds } })
            .populate("user", "name contact fcmToken")
            .populate("mealPlan", "name")
            .sort({ mealPlanExpiryDate: 1 })
            .select("user mealPlan mealPlanExpiryDate availableCredits createdAt");

        const PlanPurchasedUser = planUsers.map(c => ({
            name: c.user.name,
            contact: c.user.contact,
            availableCredits: c.availableCredits,
            Plan: c.mealPlan?.name || "--",
            Date: c?.createdAt.toISOString().split("T")[0],
            Expiry: c?.mealPlanExpiryDate.toISOString().split("T")[0],
            fcmtoken: c.user.fcmToken,
            _id: c._id
        }));

        // Revenue this month
        const startOfMonth = new Date();
        startOfMonth.setDate(1);
        startOfMonth.setHours(0, 0, 0, 0);

        const endOfMonth = new Date();
        endOfMonth.setMonth(endOfMonth.getMonth() + 1, 0);
        endOfMonth.setHours(23, 59, 59, 999);

        const totalRevenue = await Payment.aggregate([
            {
                $match: {
                    tenantId,
                    status: "SUCCESS",
                    createdAt: { $gte: startOfMonth, $lte: endOfMonth }
                }
            },
            { $group: { _id: null, total: { $sum: "$amount" } } }
        ]);
        const revenue = totalRevenue.length > 0 ? totalRevenue[0].total : 0;

        // 🚀 Deliveries today (local timezone start & end)
        const today = new Date();
        const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 0, 0, 0, 0);
        const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59, 999);

        const totalDeliveriesToday = await Delivery.countDocuments({
            tenantId,
            createdAt: { $gte: startOfDay, $lte: endOfDay }
        });

        const missedDeliveriesToday = await Delivery.countDocuments({
            tenantId,
            createdAt: { $gte: startOfDay, $lte: endOfDay },
            status: "Missed"
        });

        // Pending payments this month
        const pendingPaymentsCount = await Payment.countDocuments({
            tenantId,
            status: "PENDING",
            createdAt: { $gte: startOfMonth, $lte: endOfMonth }
        });

        // Prepare response
        const responseData = {
            totalCustomer: totalCustomers,
            lowerStats,
            DeliveryPartners: deliveryPartners,
            PlanPurchasedUser,
            totalRevenue: revenue,
            totalDeliveriesToday,
            missedDeliveriesToday,
            pendingPaymentsCount
        };

        // Cache response for 10 minutes
        await redisClient.set(cacheKey, JSON.stringify(responseData), { EX: 600 });

        res.status(200).json(responseData);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Internal Server Error" });
    }
};




const deductCredit = async (req, res) => {
  try {
    const { fcmtoken, id } = req.body;
    // const { Credit } = req.models;
    console.log("Deduct CREDIT gOT HIT!!")

    const Credit = req.dbConnection.model("Credit", CreditSchema);

    
    if (!id) {
      return res.status(400).json({ success: false, message: 'User id is required' });
    }

    const cacheKey = `dashboard:${req.user.tenantId}`; // Unique key for caching
    if(cacheKey){
        await redisClient.del(cacheKey);
        console.log(`Deleted cache for tenant: ${req.user.tenantId}`);
    }
    
    const validId = new mongoose.Types.ObjectId(id);
    const creditDoc = await Credit.findOne(validId);

    if (!creditDoc) {
      return res.status(404).json({ success: false, message: 'Credit document not found' });
    }

    if (creditDoc.availableCredits <= 0) {
      return res.status(400).json({ success: false, message: 'No credits available to deduct' });
    }

    creditDoc.availableCredits -= 1;
    creditDoc.usedCredits += 1;
    await creditDoc.save();

    if (fcmtoken) {
      // If it's an Expo push token
      if (Expo.isExpoPushToken(fcmtoken)) {
        console.log("Expo push token is valid, sending notification...");

        const expoMessage = [{
          to: fcmtoken,
          sound: 'default',
          title: 'Credit Update',
          body: `Admin has deducted 1 credit from your account.`,
          data: { type: 'credit_deduction' },
        }];

        try {
          const tickets = await expo.sendPushNotificationsAsync(expoMessage);
          console.log("Expo notification sent:", tickets);
        } catch (expoError) {
          console.error("Expo notification error:", expoError);
        }

      } else {
        // Regular FCM notification
        console.log("Sending FCM notification...");
        const message = {
          token: fcmtoken,
          notification: {
            title: "Credit Update",
            body: "Admin has deducted 1 credit from your account.",
          },
          data: {
            type: "credit_deduction"
          },
        };

        try {
          const response = await admin.messaging().send(message);
          console.log("FCM notification sent:", response);
        } catch (fcmError) {
          console.error("FCM notification error:", fcmError);
        }
      }
    }

    return res.status(200).json({
      success: true,
      message: 'Credit deducted successfully',
      data: {
        availableCredits: creditDoc.availableCredits,
        usedCredits: creditDoc.usedCredits,
      },
    });

  } catch (error) {
    console.error('Error deducting credit:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};


module.exports = {getDashboardData,deductCredit};