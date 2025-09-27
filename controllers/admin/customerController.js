const mongoose = require('mongoose');
const redisClient = require("../../config/redisClient")

//Testing done working
// const getAllCustomers = async (req, res) => {
//     console.log("Fetching all customers with their credit details and meal plans...");
//     const { User, Credit, MealPlan } = req.models;
//     try {
//         let { tenantId } = req.user;

//         const cacheKey = `userCreditDashboard:${tenantId}`; // Unique key for caching
//         console.log("cahchekey: ",cacheKey)
//         // 1. Check if data is in Redis
//         const cachedData = await redisClient.get(cacheKey);
//         if (cachedData) {
//             console.log("Cache Hit: Returning Cached Data userCreditDashboard");
//             return res.status(200).json(JSON.parse(cachedData));
//         }
//         console.log("Cache Miss: Fetching from MongoDB");


//         console.log("🔍 Received Tenant ID:", tenantId, "Type:", typeof tenantId);

//         // Convert tenantId string to ObjectId
//         if (!mongoose.Types.ObjectId.isValid(tenantId)) {
//             return res.status(400).json({ message: "Invalid Tenant ID format" });
//         }
//         const objectIdTenantId = new mongoose.Types.ObjectId(tenantId);

//         // Fetch all users with their credit details and meal plan
//         const customers = await User.aggregate([
//             {
//                 $match: { tenantId: objectIdTenantId } // Convert to ObjectId
//             },
//             {
//                 $lookup: {
//                     from: 'credits', // Join with the Credit collection
//                     localField: '_id',
//                     foreignField: 'user',
//                     as: 'creditDetails',
//                 },
//             },
//             {
//                 $unwind: {
//                     path: '$creditDetails',
//                     preserveNullAndEmptyArrays: true, // If no credits found, still return user
//                 },
//             },
//             {
//                 $lookup: {
//                     from: 'mealplans', // Join with the MealPlan collection
//                     localField: 'creditDetails.mealPlan',
//                     foreignField: '_id',
//                     as: 'mealPlanDetails',
//                 },
//             },
//             {
//                 $unwind: {
//                     path: '$mealPlanDetails',
//                     preserveNullAndEmptyArrays: true, // If no meal plan, still return user
//                 },
//             },
//             {
//                 $project: {
//                     name: 1,
//                     email: 1,
//                     availableCredits: '$creditDetails.availableCredits',
//                     usedCredits: '$creditDetails.usedCredits',
//                     mealPlanName: '$mealPlanDetails.name',
//                     mealPlanDescription: '$mealPlanDetails.description',
//                     mealPlanType: '$mealPlanDetails.type',
//                     mealPlanCredits: '$mealPlanDetails.credits',
//                     mealPlanExpiryDate: '$creditDetails.mealPlanExpiryDate',
//                 },
//             },
//         ]);

//         // 2. Store data in Redis (Set Expiry for 10 minutes)
//         await redisClient.set(cacheKey, JSON.stringify(customers), {
//             EX: 600, // Expire after 600 seconds (10 minutes)
//         });

//         console.log("👀 Found Customers:", customers);

//         res.status(200).json(customers);  // Return the data as a JSON response
//     } catch (error) {
//         console.error('❌ Error fetching customers:', error);
//         res.status(500).json({ message: 'Error fetching customers' });
//     }
// };

const getAllCustomers = async (req, res) => {
    const { User, Credit, MealPlan } = req.models;
    try {
        let { tenantId } = req.user;

        const cacheKey = `userCreditDashboard:${tenantId}`; // Unique key for caching
        console.log("cachekey: ", cacheKey)
        
        // 1. Check if data is in Redis
        const cachedData = await redisClient.get(cacheKey);
        if (cachedData) {
            console.log("Cache Hit: Returning Cached Data userCreditDashboard");
            return res.status(200).json(JSON.parse(cachedData));
        }
        console.log("Cache Miss: Fetching from MongoDB");

        console.log("🔍 Received Tenant ID:", tenantId, "Type:", typeof tenantId);

        // Convert tenantId string to ObjectId
        if (!mongoose.Types.ObjectId.isValid(tenantId)) {
            return res.status(400).json({ message: "Invalid Tenant ID format" });
        }
        const objectIdTenantId = new mongoose.Types.ObjectId(tenantId);

        // Fetch all users with their credit details and meal plan
        const customers = await User.aggregate([
            {
                $match: { tenantId: objectIdTenantId } // Convert to ObjectId
            },
            {
                $lookup: {
                    from: 'credits', // Join with the Credit collection
                    localField: '_id',
                    foreignField: 'user',
                    as: 'creditDetails',
                },
            },
            {
                $unwind: {
                    path: '$creditDetails',
                    preserveNullAndEmptyArrays: true, // If no credits found, still return user
                },
            },
            {
                $lookup: {
                    from: 'mealplans', // Join with the MealPlan collection
                    localField: 'creditDetails.mealPlan',
                    foreignField: '_id',
                    as: 'mealPlanDetails',
                },
            },
            {
                $unwind: {
                    path: '$mealPlanDetails',
                    preserveNullAndEmptyArrays: true, // If no meal plan, still return user
                },
            },
            {
                $project: {
                    name: 1,
                    email: 1,
                    availableCredits: '$creditDetails.availableCredits',
                    usedCredits: '$creditDetails.usedCredits',
                    mealPlanName: '$mealPlanDetails.name',
                    mealPlanDescription: '$mealPlanDetails.description',
                    mealPlanType: '$mealPlanDetails.type',
                    mealPlanCredits: '$mealPlanDetails.credits',
                    mealPlanExpiryDate: '$creditDetails.mealPlanExpiryDate',
                    // Conditionally include allowances for Dine In plans
                    mealPlanAllowances: {
                        $cond: {
                            if: { $eq: ['$mealPlanDetails.type', 'Dine In'] },
                            then: '$mealPlanDetails.allowances',
                            else: '$$REMOVE' // Remove field if not Dine In
                        }
                    },
                    // Include creditBalances array for all users (especially useful for Dine In)
                    creditBalances: '$creditDetails.creditBalances',
                    // Include additional fields that might be useful
                    lowCreditThreshold: '$creditDetails.lowCreditThreshold',
                    mealPlanValidity: '$creditDetails.mealPlanValidity'
                },
            },
        ]);

        // 2. Store data in Redis (Set Expiry for 10 minutes)
        await redisClient.set(cacheKey, JSON.stringify(customers), {
            EX: 600, // Expire after 600 seconds (10 minutes)
        });

        // console.log("👀 Found Customers:", customers);

        res.status(200).json(customers);  // Return the data as a JSON response
    } catch (error) {
        console.error('❌ Error fetching customers:', error);
        res.status(500).json({ message: 'Error fetching customers' });
    }
};






// Update credits, validity, and payment price for a user

// const updateCustomerCreditAndPayment = async (req, res) => {
//   console.log("🔄 Updating customer credit and payment...");
//   const { Credit, Payment } = req.models;
//   const { userId, newCredits, newValidity, newPrice, transactionId } = req.body;
//   const { tenantId } = req.user;

//   console.log("Data received for update:", {
//     userId,
//     newCredits,
//     newValidity,
//     newPrice,
//     transactionId,
//     tenantId
//   });

//   // Validate userId
//   if (!mongoose.Types.ObjectId.isValid(userId)) {
//     return res.status(400).json({ message: "Invalid User ID format" });
//   }

//   const objectIdTenantId = new mongoose.Types.ObjectId(tenantId);
//   const objectIdUserId = new mongoose.Types.ObjectId(userId);

//   try {
//     // ✅ Update Credit document for the user
//     const updatedCredit = await Credit.findOneAndUpdate(
//       { user: objectIdUserId, tenantId: objectIdTenantId },
//       {
//         availableCredits: newCredits,
//         mealPlanValidity: newValidity,
//       },
//       { new: true }
//     );

//     if (!updatedCredit) {
//         console.log("❌ Credit record not found for user:", userId);
//         console.log("Tenant ID:", tenantId);
//       return res.status(404).json({ message: "Credit record not found for this user" });
//     }

//     // ✅ Update Payment document for the user
//     const updatedPayment = await Payment.findOneAndUpdate(
//       { userId: objectIdUserId, tenantId: objectIdTenantId, transactionId:transactionId},
//       {
//         amount: newPrice,
//       },
//       { new: true }
//     );

//     console.log("🔄 Updated Credit:", updatedCredit)
//     console.log("🔄 Updated Payment:", updatedPayment);
//     if (!updatedPayment) {
//         console.log("❌ Payment record not found for user:", userId);
//         console.log("Tenant ID:", tenantId);
//       return res.status(404).json({ message: "Payment record not found for this user" });
//     }

//     return res.status(200).json({
//       message: "Credit and Payment updated successfully",
//       credit: updatedCredit,
//       payment: updatedPayment,
//     });

//   } catch (error) {
//     console.error("❌ Error updating credit and payment:", error);
//     res.status(500).json({ message: "Internal Server Error" });
//   }
// };

const updateCustomerCreditAndPayment = async (req, res) => {
  console.log("🔄 Updating customer credit and payment...");
  const { Credit, Payment } = req.models;
  const { paymentId, newCredits, newValidity, newPrice } = req.body;
  const { tenantId } = req.user;

  console.log("Data received for update:", {
    paymentId,
    newCredits,
    newValidity,
    newPrice,
    tenantId
  });

  // Validate paymentId
  if (!mongoose.Types.ObjectId.isValid(paymentId)) {
    console.log("❌ Invalid Payment ID format:", paymentId)
    return res.status(400).json({ message: "Invalid Payment ID format" });
  }

  const objectIdTenantId = new mongoose.Types.ObjectId(tenantId);
  const objectIdPaymentId = new mongoose.Types.ObjectId(paymentId);

  console.log("🔍 Received Tenant ID:", tenantId, "Type:", typeof tenantId);
  try {
    console.log("fetching payment")
    console.log("objectIdPaymentId: ",objectIdPaymentId);
    console.log("objectIdTenantId: ",objectIdTenantId);
    // ✅ Fetch Payment document
    const paymentDoc = await Payment.findOne({
      _id: objectIdPaymentId,
      tenantId: objectIdTenantId
    });

    if (!paymentDoc) {
      console.log("❌ Payment record not found:", paymentId);
      return res.status(404).json({ message: "Payment record not found" });
    }

    const userId = paymentDoc.userId;
    if (!userId) {
      console.log("❌ Payment does not have a userId associated:", paymentId);
      return res.status(400).json({ message: "Payment does not have a userId associated" });
    }

    // ✅ Update Credit document for the user
    const updatedCredit = await Credit.findOneAndUpdate(
      { user: userId, tenantId: objectIdTenantId },
      {
        availableCredits: newCredits,
        mealPlanValidity: newValidity,
      },
      { new: true }
    );

    if (!updatedCredit) {
      console.log("❌ Credit record not found for user:", userId);
      return res.status(404).json({ message: "Credit record not found for this user" });
    }

    // ✅ Update Payment document itself
    paymentDoc.amount = newPrice;
    await paymentDoc.save();

    console.log("Everything is safe till now!");
    console.log("🔄 Updated Credit:", updatedCredit);
    console.log("🔄 Updated Payment:", paymentDoc);

    return res.status(200).json({
      message: "Credit and Payment updated successfully",
      credit: updatedCredit,
      payment: paymentDoc,
    });

  } catch (error) {
    console.error("❌ Error updating credit and payment:", error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};


module.exports = { getAllCustomers, updateCustomerCreditAndPayment };

