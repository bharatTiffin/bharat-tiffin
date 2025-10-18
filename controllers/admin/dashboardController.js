// const mongoose = require("mongoose");
// // const redisClient = require("../../config/redisClient")
// const admin = require('../../index');
// const CreditSchema = require("../../models/stateSpecific/Credit");
// const { Expo } = require('expo-server-sdk');
// require('dotenv').config();
// const expo = new Expo({ accessToken: process.env.EXPO_ACCESS_TOKEN });


// const getDashboardData = async (req, res) => {
//     try {
//         const cacheKey = `dashboard:${req.user.tenantId}`;
        
//         // 1. Check if data is in Redis
//         // const cachedData = await redisClient.get(cacheKey);
//         // if (cachedData) {
//         //     console.log("Cache Hit: Returning Cached Data");
//         //     return res.status(200).json(JSON.parse(cachedData));
//         // }

//         // console.log("Cache Miss: Fetching from MongoDB");

//         const tenantId = new mongoose.Types.ObjectId(req.user.tenantId);
//         const { User, Credit, MealPlan, Payment, Delivery } = req.models;

//         // Customers
//         const customers = await User.find({ tenantId, role: { $in: ["customer", "guest"] } })
//             .select("_id name contact address fcmToken");
//         const customerIds = customers.map(u => u._id);

//         // Active credits
//         const activeCredits = await Credit.find({
//             tenantId,
//             user: { $in: customerIds },
//             mealPlan: { $ne: null },
//         }).select("user mealPlan mealPlanExpiryDate");
//         const activeCustomerIds = activeCredits.map(c => c.user.toString());
//         const totalCustomers = activeCustomerIds.length;

//         // Meal plan stats
//         const mealPlans = await MealPlan.find({ tenantId }).select("_id name type");
//         const lowerStats = {};
//         for (const plan of mealPlans) {
//             const count = await Credit.countDocuments({
//                 tenantId,
//                 user: { $in: activeCustomerIds },
//                 mealPlan: plan._id,
//             });
//             lowerStats[plan.name] = { type: plan.type, totalCustomers: count };
//         }

//         // Delivery partners
//         const deliveryPartners = await User.find({ tenantId, role: "delivery" })
//             .select("name email address");

//         // Plan purchased users
//         const planUsers = await Credit.find({ tenantId, user: { $in: activeCustomerIds } })
//             .populate("user", "name contact fcmToken")
//             .populate("mealPlan", "name")
//             .sort({ mealPlanExpiryDate: 1 })
//             .select("user mealPlan mealPlanExpiryDate availableCredits createdAt");

//         const PlanPurchasedUser = planUsers.map(c => ({
//             name: c.user.name,
//             contact: c.user.contact,
//             availableCredits: c.availableCredits,
//             Plan: c.mealPlan?.name || "--",
//             Date: c?.createdAt.toISOString().split("T")[0],
//             Expiry: c?.mealPlanExpiryDate.toISOString().split("T")[0],
//             fcmtoken: c.user.fcmToken,
//             _id: c._id
//         }));

//         // Revenue this month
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
//             { $group: { _id: null, total: { $sum: "$amount" } } }
//         ]);
//         const revenue = totalRevenue.length > 0 ? totalRevenue[0].total : 0;

//         // 🚀 Deliveries today (local timezone start & end)
//         const today = new Date();
//         const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 0, 0, 0, 0);
//         const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59, 999);

//         const totalDeliveriesToday = await Delivery.countDocuments({
//             tenantId,
//             createdAt: { $gte: startOfDay, $lte: endOfDay }
//         });

//         const missedDeliveriesToday = await Delivery.countDocuments({
//             tenantId,
//             createdAt: { $gte: startOfDay, $lte: endOfDay },
//             status: "Missed"
//         });

//         // Pending payments this month
//         const pendingPaymentsCount = await Payment.countDocuments({
//             tenantId,
//             status: "PENDING",
//             createdAt: { $gte: startOfMonth, $lte: endOfMonth }
//         });

//         // Prepare response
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

//         // Cache response for 10 minutes
//         // await redisClient.set(cacheKey, JSON.stringify(responseData), { EX: 600 });

//         res.status(200).json(responseData);
//     } catch (error) {
//         console.error(error);
//         res.status(500).json({ message: "Internal Server Error" });
//     }
// };




// const deductCredit = async (req, res) => {
//   try {
//     const { fcmtoken, id } = req.body;
//     // const { Credit } = req.models;
//     console.log("Deduct CREDIT gOT HIT!!")

//     const Credit = req.dbConnection.model("Credit", CreditSchema);

    
//     if (!id) {
//       return res.status(400).json({ success: false, message: 'User id is required' });
//     }

//     // const cacheKey = `dashboard:${req.user.tenantId}`; // Unique key for caching
//     // if(cacheKey){
//     //     await redisClient.del(cacheKey);
//     //     console.log(`Deleted cache for tenant: ${req.user.tenantId}`);
//     // }
    
//     const validId = new mongoose.Types.ObjectId(id);
//     const creditDoc = await Credit.findOne(validId);

//     if (!creditDoc) {
//       return res.status(404).json({ success: false, message: 'Credit document not found' });
//     }

//     if (creditDoc.availableCredits <= 0) {
//       return res.status(400).json({ success: false, message: 'No credits available to deduct' });
//     }

//     creditDoc.availableCredits -= 1;
//     creditDoc.usedCredits += 1;
//     await creditDoc.save();

//     if (fcmtoken) {
//       // If it's an Expo push token
//       if (Expo.isExpoPushToken(fcmtoken)) {
//         console.log("Expo push token is valid, sending notification...");

//         const expoMessage = [{
//           to: fcmtoken,
//           sound: 'default',
//           title: 'Credit Update',
//           body: `Admin has deducted 1 credit from your account.`,
//           data: { type: 'credit_deduction' },
//         }];

//         try {
//           const tickets = await expo.sendPushNotificationsAsync(expoMessage);
//           console.log("Expo notification sent:", tickets);
//         } catch (expoError) {
//           console.error("Expo notification error:", expoError);
//         }

//       } else {
//         // Regular FCM notification
//         console.log("Sending FCM notification...");
//         const message = {
//           token: fcmtoken,
//           notification: {
//             title: "Credit Update",
//             body: "Admin has deducted 1 credit from your account.",
//           },
//           data: {
//             type: "credit_deduction"
//           },
//         };

//         try {
//           const response = await admin.messaging().send(message);
//           console.log("FCM notification sent:", response);
//         } catch (fcmError) {
//           console.error("FCM notification error:", fcmError);
//         }
//       }
//     }

//     return res.status(200).json({
//       success: true,
//       message: 'Credit deducted successfully',
//       data: {
//         availableCredits: creditDoc.availableCredits,
//         usedCredits: creditDoc.usedCredits,
//       },
//     });

//   } catch (error) {
//     console.error('Error deducting credit:', error);
//     return res.status(500).json({ success: false, message: 'Server error' });
//   }
// };


// module.exports = {getDashboardData,deductCredit};




















const mongoose = require("mongoose");
// const redisClient = require("../../config/redisClient")
const admin = require('../../index');
const CreditSchema = require("../../models/stateSpecific/Credit");
const { Expo } = require('expo-server-sdk');
require('dotenv').config();
const expo = new Expo({ accessToken: process.env.EXPO_ACCESS_TOKEN });


// const getDashboardData = async (req, res) => {
//     try {
//         const cacheKey = `dashboard:${req.user.tenantId}`;
        
//         // 1. Check if data is in Redis
//         // const cachedData = await redisClient.get(cacheKey);
//         // if (cachedData) {
//         //     console.log("Cache Hit: Returning Cached Data");
//         //     return res.status(200).json(JSON.parse(cachedData));
//         // }

//         // console.log("Cache Miss: Fetching from MongoDB");

//         const tenantId = new mongoose.Types.ObjectId(req.user.tenantId);
//         const { User, Credit, MealPlan, Payment, Delivery } = req.models;

//         // Customers
//         const customers = await User.find({ tenantId, role: { $in: ["customer", "guest"] } })
//             .select("_id name contact address fcmToken");
//         const customerIds = customers.map(u => u._id);

//         // Active credits
//         const activeCredits = await Credit.find({
//             tenantId,
//             user: { $in: customerIds },
//             mealPlan: { $ne: null },
//         }).select("user mealPlan mealPlanExpiryDate");
//         const activeCustomerIds = activeCredits.map(c => c.user.toString());
//         const totalCustomers = activeCustomerIds.length;

//         // Meal plan stats
//         const mealPlans = await MealPlan.find({ tenantId }).select("_id name type");
//         const lowerStats = {};
//         for (const plan of mealPlans) {
//             const count = await Credit.countDocuments({
//                 tenantId,
//                 user: { $in: activeCustomerIds },
//                 mealPlan: plan._id,
//             });
//             lowerStats[plan.name] = { type: plan.type, totalCustomers: count };
//         }

//         // Delivery partners
//         const deliveryPartners = await User.find({ tenantId, role: "delivery" })
//             .select("name email address");

//         // Plan purchased users
//         const planUsers = await Credit.find({ tenantId, user: { $in: activeCustomerIds } })
//             .populate("user", "name contact fcmToken")
//             .populate("mealPlan", "name")
//             .sort({ mealPlanExpiryDate: 1 })
//             .select("user mealPlan mealPlanExpiryDate availableCredits createdAt");

//         const PlanPurchasedUser = planUsers.map(c => ({
//             name: c.user.name,
//             contact: c.user.contact,
//             availableCredits: c.availableCredits,
//             Plan: c.mealPlan?.name || "--",
//             Date: c?.createdAt.toISOString().split("T")[0],
//             Expiry: c?.mealPlanExpiryDate.toISOString().split("T")[0],
//             fcmtoken: c.user.fcmToken,
//             _id: c._id
//         }));

//         // Revenue this month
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
//             { $group: { _id: null, total: { $sum: "$amount" } } }
//         ]);
//         const revenue = totalRevenue.length > 0 ? totalRevenue[0].total : 0;

//         // 🚀 Deliveries today (local timezone start & end)
//         const today = new Date();
//         const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 0, 0, 0, 0);
//         const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59, 999);

//         const totalDeliveriesToday = await Delivery.countDocuments({
//             tenantId,
//             createdAt: { $gte: startOfDay, $lte: endOfDay }
//         });

//         const missedDeliveriesToday = await Delivery.countDocuments({
//             tenantId,
//             createdAt: { $gte: startOfDay, $lte: endOfDay },
//             status: "Missed"
//         });

//         // Pending payments this month
//         const pendingPaymentsCount = await Payment.countDocuments({
//             tenantId,
//             status: "PENDING",
//             createdAt: { $gte: startOfMonth, $lte: endOfMonth }
//         });

//         // Prepare response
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

//         // Cache response for 10 minutes
//         // await redisClient.set(cacheKey, JSON.stringify(responseData), { EX: 600 });

//         res.status(200).json(responseData);
//     } catch (error) {
//         console.error(error);
//         res.status(500).json({ message: "Internal Server Error" });
//     }
// };



const getDashboardData = async (req, res) => {
    try {
        const cacheKey = `dashboard:${req.user.tenantId}`;
        
        // 1. Check if data is in Redis
        // const cachedData = await redisClient.get(cacheKey);
        // if (cachedData) {
        //     console.log("Cache Hit: Returning Cached Data");
        //     return res.status(200).json(JSON.parse(cachedData));
        // }

        // console.log("Cache Miss: Fetching from MongoDB");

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

        // Separate meal plans by type
        const tiffinCustomPlanIds = mealPlans
            .filter(mp => mp.type === 'Custom Plan' || mp.type === 'Tiffin System')
            .map(mp => mp._id);
        const dineInPlanIds = mealPlans.filter(mp => mp.type === 'Dine In').map(mp => mp._id);

        // Plan purchased users (Tiffin & Custom plans)
        const planUsers = await Credit.find({ tenantId, user: { $in: activeCustomerIds }, mealPlan: { $in: tiffinCustomPlanIds } })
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

        // Dine In plan users (handle creditBalances)
        const dineInPlanUsers = await Credit.find({ tenantId, user: { $in: activeCustomerIds }, mealPlan: { $in: dineInPlanIds } })
            .populate("user", "name contact fcmToken")
            .populate("mealPlan", "name")
            .sort({ mealPlanExpiryDate: 1 })
            .select("user mealPlan mealPlanExpiryDate creditBalances createdAt");

        const DineInPlanUsers = dineInPlanUsers.map(c => ({
            name: c.user.name,
            contact: c.user.contact,
            creditBalances: c.creditBalances, // array of { mealType, remaining }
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
        const { Bill } = req.models;  // Add Bill model to destructuring

        const totalExpensesThisMonth = await Bill.aggregate([
            {
                $match: {
                    tenantId,
                    date: { $gte: startOfMonth, $lte: endOfMonth }
                }
            },
            { $group: { _id: null, total: { $sum: "$price" } } }
        ]);

        const monthlyExpenses = totalExpensesThisMonth.length > 0 ? totalExpensesThisMonth[0].total : 0;


        // Prepare response
        const responseData = {
            totalCustomer: totalCustomers,
            lowerStats,
            DeliveryPartners: deliveryPartners,
            PlanPurchasedUser,
            DineInPlanUsers,
            totalRevenue: revenue,
            totalDeliveriesToday,
            missedDeliveriesToday,
            pendingPaymentsCount,
            monthlyExpenses
        };

        // Cache response for 10 minutes
        // await redisClient.set(cacheKey, JSON.stringify(responseData), { EX: 600 });

        console.log("responseData: ",responseData);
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

    // const cacheKey = `dashboard:${req.user.tenantId}`; // Unique key for caching
    // if(cacheKey){
    //     await redisClient.del(cacheKey);
    //     console.log(`Deleted cache for tenant: ${req.user.tenantId}`);
    // }
    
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


// const deductCreditFromDineIn = async (req, res) => {
//   try {
//     console.log("deductCreditFromDineIn");
//     const { creditId, creditBalanceItemId } = req.body;

//     console.log("req.body: ", req.body);

//     if (!creditId || !creditBalanceItemId) {
//       return res.status(400).json({ message: "creditId and creditBalanceItemId are required" });
//     }

//     const Credit = req.dbConnection.model("Credit", CreditSchema);

//     // Convert string IDs to ObjectId
//     let creditObjectId, creditBalanceObjectId;
//     try {
//       creditObjectId = new mongoose.Types.ObjectId(creditId);
//       creditBalanceObjectId = new mongoose.Types.ObjectId(creditBalanceItemId);
//     } catch (idError) {
//       console.error("Invalid ObjectId format:", idError);
//       return res.status(400).json({ message: "Invalid creditId or creditBalanceItemId format" });
//     }

//     // Use $elemMatch to ensure BOTH conditions apply to the SAME array element
//     const credit = await Credit.findOneAndUpdate(
//       {
//         _id: creditObjectId,
//         creditBalances: {
//           $elemMatch: {
//             _id: creditBalanceObjectId,
//             remaining: { $gt: 0 }
//           }
//         }
//       },
//       {
//         $inc: { "creditBalances.$.remaining": -1 }
//       },
//       { new: true }
//     );

//     if (!credit) {
//       return res.status(404).json({ message: "Credit or credit balance item not found or already zero" });
//     }

//     return res.status(200).json({ message: "Credit deducted successfully", credit });
//   } catch (error) {
//     console.error("Error deducting credit:", error);
//     return res.status(500).json({ message: "Internal Server Error" });
//   }
// };



const deductCreditFromDineIn = async (req, res) => {
  try {
    console.log("deductCreditFromDineIn");
    const { creditId, creditBalanceItemId, fcmtoken } = req.body;

    console.log("req.body: ", req.body);

    if (!creditId || !creditBalanceItemId) {
      return res.status(400).json({ message: "creditId and creditBalanceItemId are required" });
    }

    const Credit = req.dbConnection.model("Credit", CreditSchema);
    const User = req.dbConnection.model("User", require('../../models/stateSpecific/User'));

    // Convert string IDs to ObjectId
    let creditObjectId, creditBalanceObjectId;
    try {
      creditObjectId = new mongoose.Types.ObjectId(creditId);
      creditBalanceObjectId = new mongoose.Types.ObjectId(creditBalanceItemId);
    } catch (idError) {
      console.error("Invalid ObjectId format:", idError);
      return res.status(400).json({ message: "Invalid creditId or creditBalanceItemId format" });
    }

    // Use $elemMatch to ensure BOTH conditions apply to the SAME array element
    const credit = await Credit.findOneAndUpdate(
      {
        _id: creditObjectId,
        creditBalances: {
          $elemMatch: {
            _id: creditBalanceObjectId,
            remaining: { $gt: 0 }
          }
        }
      },
      {
        $inc: { "creditBalances.$.remaining": -1 }
      },
      { new: true }
    ).populate('user', 'name');

    if (!credit) {
      return res.status(404).json({ message: "Credit or credit balance item not found or already zero" });
    }

    // Find the deducted credit balance item to get meal type
    const deductedCreditBalance = credit.creditBalances.find(
      cb => cb._id.toString() === creditBalanceObjectId.toString()
    );

    const mealType = deductedCreditBalance?.mealType || 'meal';
    const remainingCredits = deductedCreditBalance?.remaining || 0;

    // Send notification if fcmtoken is provided
    if (fcmtoken) {
      const messageTitle = "Credit Deducted";
      const messageBody = `Admin has deducted 1 ${mealType} credit. Remaining: ${remainingCredits}`;

      // Check if it's an Expo push token
      if (fcmtoken.startsWith('ExponentPushToken')) {
        if (Expo.isExpoPushToken(fcmtoken)) {
          const expoMessage = [{
            to: fcmtoken,
            sound: 'default',
            title: messageTitle,
            body: messageBody,
            data: { 
              type: 'creditDeduction',
              mealType: mealType,
              remaining: remainingCredits
            }
          }];
          try {
            const tickets = await expo.sendPushNotificationsAsync(expoMessage);
            console.log("Expo notification sent:", tickets);
          } catch (expoError) {
            console.error("Expo notification error:", expoError);
          }
        } else {
          console.warn(`Invalid Expo push token`);
        }
      } else {
        // FCM push notification
        const fcmMessage = {
          notification: {
            title: messageTitle,
            body: messageBody
          },
          data: { 
            type: 'creditDeduction',
            mealType: mealType,
            remaining: remainingCredits.toString()
          },
          token: fcmtoken
        };
        try {
          const fcmResponse = await admin.messaging().send(fcmMessage);
          console.log("FCM notification sent:", fcmResponse);
        } catch (fcmError) {
          console.error("FCM notification error:", fcmError);
        }
      }
    }

    return res.status(200).json({ 
      message: "Credit deducted successfully", 
      credit,
      deductedMealType: mealType,
      remaining: remainingCredits
    });
  } catch (error) {
    console.error("Error deducting credit:", error);
    return res.status(500).json({ message: "Internal Server Error" });
  }
};

module.exports = { deductCreditFromDineIn };


module.exports = {getDashboardData,deductCredit,deductCreditFromDineIn};