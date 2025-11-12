const mongoose = require('mongoose');
// const redisClient = require("../../config/redisClient")


const getAllCustomers = async (req, res) => {
    const { User, Credit, MealPlan } = req.models;
    try {
        let { tenantId } = req.user;

        const cacheKey = `userCreditDashboard:${tenantId}`; // Unique key for caching
        console.log("cachekey: ", cacheKey)
        
        // 1. Check if data is in Redis
        // const cachedData = await redisClient.get(cacheKey);
        // if (cachedData) {
        //     console.log("Cache Hit: Returning Cached Data userCreditDashboard");
        //     return res.status(200).json(JSON.parse(cachedData));
        // }
        // console.log("Cache Miss: Fetching from MongoDB");

        console.log("🔍 Received Tenant ID:", tenantId, "Type:", typeof tenantId);

        // Convert tenantId string to ObjectId
        if (!mongoose.Types.ObjectId.isValid(tenantId)) {
            return res.status(400).json({ message: "Invalid Tenant ID format" });
        }
        const objectIdTenantId = new mongoose.Types.ObjectId(tenantId);

        // Fetch all users with their credit details and meal plan
        const customers = await User.aggregate([
            {
                $match: { tenantId: objectIdTenantId,role: { $in: ["customer", "guest"] } }, // Convert to ObjectId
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
                    // isQRScannerActive: 1,
                    isQRScannerActive: { 
                      $ifNull: ['$isQRScannerActive', true] 
                    },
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
                    mealPlanValidity: '$creditDetails.mealPlanValidity',
                    companionCount: {
                        $ifNull: ['$creditDetails.companionCount', 1]
                    }
                },
            },
        ]);

        // 2. Store data in Redis (Set Expiry for 10 minutes)
        // await redisClient.set(cacheKey, JSON.stringify(customers), {
        //     EX: 600, // Expire after 600 seconds (10 minutes)
        // });

        // console.log("👀 Found Customers:", customers);
        console.log("customers: ",customers);
        res.status(200).json(customers);  // Return the data as a JSON response
    } catch (error) {
        console.error('❌ Error fetching customers:', error);
        res.status(500).json({ message: 'Error fetching customers' });
    }
};


const updateCustomerCreditAndPayment = async (req, res) => {
  try {
    console.log('🔄 Updating customer credit and payment...');
    const { paymentId, newCredits, newValidity, newPrice, tenantId } = req.body;
    
    console.log('Data received for update:', { paymentId, newCredits, newValidity, newPrice, tenantId });

    // Get models
    const { Payment, Credit } = req.models;

    // Convert to ObjectId for database queries - FIX: Handle undefined tenantId
    const objectIdPaymentId = new mongoose.Types.ObjectId(paymentId);
    
    // First get the payment to extract tenantId if not provided
    let actualTenantId = tenantId;
    if (!actualTenantId) {
      const tempPayment = await Payment.findById(objectIdPaymentId);
      if (tempPayment) {
        actualTenantId = tempPayment.tenantId;
      }
    }
    
    const objectIdTenantId = new mongoose.Types.ObjectId(actualTenantId);
    
    console.log('objectIdPaymentId: ', objectIdPaymentId);
    console.log('objectIdTenantId: ', objectIdTenantId);

    // Find the payment
    const payment = await Payment.findOne({
      _id: objectIdPaymentId,
      tenantId: objectIdTenantId
    });

    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment not found' });
    }

    console.log('Everything is safe till now!');

    // Find the credit record for this user
    const credit = await Credit.findOne({
      user: payment.userId,
      tenantId: objectIdTenantId
    });

    if (!credit) {
      return res.status(404).json({ success: false, message: 'Credit record not found' });
    }

    // Get meal plan to determine type - NEW LOGIC FOR DINE IN
    const MealPlanSchema = require('../../models/stateSpecific/MealPlan');
    const MealPlan = req.dbConnection.model('MealPlan', MealPlanSchema);
    const mealPlan = await MealPlan.findById(payment.planDetails.mealPlanId);

    // Update credit based on meal plan type
    if (mealPlan && mealPlan.type === 'Dine In') {
      // For Dine In: keep availableCredits at 0 and update creditBalances if needed
      credit.availableCredits = 0;
      if (mealPlan.allowances) {
        credit.creditBalances = mealPlan.allowances.map(allowance => ({
          mealType: allowance.mealType,
          remaining: allowance.quantity
        }));
      }
    } else {
      // For regular plans: use newCredits or fallback to current credits
      credit.availableCredits = newCredits !== null && newCredits !== undefined ? newCredits : credit.availableCredits;
      credit.creditBalances = []; // Clear creditBalances for non-Dine In plans
    }

    // Update other fields
    credit.mealPlanValidity = newValidity;
    credit.mealPlanExpiryDate = calculateExpiryDate(newValidity);
    
    await credit.save();

    // Update payment
    payment.planDetails.validity = newValidity;
    payment.planDetails.price = newPrice;
    payment.amount = newPrice;
    
    await payment.save();

    console.log('🔄 Updated Credit:', credit);
    console.log('🔄 Updated Payment:', payment);

    res.status(200).json({
      success: true,
      message: 'Credit and payment updated successfully',
      credit,
      payment
    });

  } catch (error) {
    console.error('❌ Error updating credit and payment:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update credit and payment',
      error: error.message
    });
  }
};

const calculateExpiryDate = (validity) => {
  const expiryDate = new Date();
  expiryDate.setDate(expiryDate.getDate() + validity);
  return expiryDate;
};




const renewCustomerPlan = async (req, res) => {
  try {
    console.log("renewCustomerPlan API Hit!!!");
    const { customerId } = req.body;
    const tenantId = req.user.tenantId;
    
    const { Credit, MealPlan, Payment, User } = req.models;
    
    // 1. Get customer's current credit/plan info
    const credit = await Credit.findOne({ user: customerId, tenantId });
    if (!credit) {
      return res.status(404).json({ message: "Customer not found" });
    }
    
    // 2. Get the meal plan details
    const mealPlan = await MealPlan.findById(credit.mealPlan);
    if (!mealPlan) {
      return res.status(404).json({ message: "Meal plan not found" });
    }
    
    // 3. Get user details for payment
    const user = await User.findById(customerId);
    
    // 4. Create payment record automatically (marked as SUCCESS since admin is doing it)
    const payment = new Payment({
      tenantId,
      userId: customerId,
      guestUserId: customerId,
      transactionId: `ADMIN_RENEW_${Date.now()}`,
      amount: mealPlan.price,
      status: "SUCCESS",
      name: user.name,
      contact: user.contact,
      planDetails: {
        mealPlanId: mealPlan._id,
        name: mealPlan.name,
        type: mealPlan.type,
        price: mealPlan.price,
        validity: mealPlan.validity
      },
      response: true
    });
    await payment.save();
    
    // 5. Update credits based on plan type
    if (mealPlan.type === "Dine In") {
      // For Dine In: Add new allowances to existing creditBalances
      const newAllowances = mealPlan.allowances.map(allowance => ({
        mealType: allowance.mealType,
        remaining: allowance.quantity
      }));
      
      newAllowances.forEach(newAllowance => {
        const existingBalance = credit.creditBalances.find(
          cb => cb.mealType === newAllowance.mealType
        );
        if (existingBalance) {
          existingBalance.remaining += newAllowance.remaining; // ADD to existing
        } else {
          credit.creditBalances.push(newAllowance); // Add new meal type
        }
      });
    } else {
      // For Tiffin System/Custom Plan: Add new credits
      credit.availableCredits += mealPlan.credits;
    }
    
    // 6. Extend expiry date
    // const newExpiryDate = new Date(credit.mealPlanExpiryDate);
    // newExpiryDate.setDate(newExpiryDate.getDate() + mealPlan.validity);
    // credit.mealPlanExpiryDate = newExpiryDate;
    // credit.mealPlanValidity += mealPlan.validity;

// 6. Extend expiry date - ALWAYS start from TODAY
const currentDate = new Date();
currentDate.setHours(0, 0, 0, 0);  // Normalize to midnight

const newExpiryDate = new Date(currentDate);
newExpiryDate.setDate(newExpiryDate.getDate() + mealPlan.validity);

credit.mealPlanExpiryDate = newExpiryDate;
credit.mealPlanValidity = mealPlan.validity;

    
    await credit.save();
    
    // 7. Clear cache
    // await redisClient.del(`dashboard:${tenantId}`);
    // await redisClient.del(`userCreditDashboard:${tenantId}`);
    
    return res.status(200).json({
      success: true,
      message: "Customer plan renewed successfully!",
      credit,
      payment
    });
    
  } catch (error) {
    console.error("Error renewing customer plan:", error);
    return res.status(500).json({ message: "Server error" });
  }
};



//repeated customer
// New function: Get repeated customers with full details
// const getRepeatedCustomers = async (req, res) => {
//   try {
//     const { month, year } = req.body; // Optional: for custom month/year, defaults to current
//     const tenantId = req.user.tenantId; // From auth middleware
//     const { Payment, User, Credit, MealPlan } = req.models;

//     // Validate tenantId
//     if (!mongoose.Types.ObjectId.isValid(tenantId)) {
//       return res.status(400).json({ message: 'Invalid Tenant ID format' });
//     }
//     const objectIdTenantId = new mongoose.Types.ObjectId(tenantId);

//     // Cache key (include month/year if provided for specificity)
//     // const cacheKey = `repeatedCustomers_${tenantId}_${year || new Date().getFullYear()}_${month || (new Date().getMonth() + 1)}`;

//     // console.log('Cache key:', cacheKey);

//     // 1. Check Redis cache
//     // const cachedData = await redisClient.get(cacheKey);
//     // if (cachedData) {
//     //   console.log('Cache Hit: Returning Cached Repeated Customers');
//     //   return res.status(200).json(JSON.parse(cachedData));
//     // }

//     console.log('Cache Miss: Fetching repeated customers from MongoDB');
//     console.log('Received Tenant ID:', tenantId, 'Type:', typeof tenantId);

//     // Set current month dates (or use provided month/year)
//     const targetDate = month && year ? new Date(year, month - 1, 1) : new Date();
//     const currentMonthStart = new Date(targetDate.getFullYear(), targetDate.getMonth(), 1);
//     const currentMonthEnd = new Date(targetDate.getFullYear(), targetDate.getMonth() + 1, 0, 23, 59, 59, 999);

//     // 2. First, identify repeated users via payments (same logic as report controller)
//     const repeatedUsersAggregation = await Payment.aggregate([
//       {
//         $match: {
//           tenantId: objectIdTenantId,
//           status: "SUCCESS",
//           createdAt: { $gte: currentMonthStart, $lte: currentMonthEnd }
//         }
//       },
//       {
//         $group: {
//           _id: "$userId",
//           paymentCount: { $sum: 1 },
//           totalSpent: { $sum: "$amount" },
//           customerName: { $first: "$name" }
//         }
//       },
//       {
//         $match: {
//           paymentCount: { $gt: 1 } // More than 1 payment = repeated
//         }
//       },
//       {
//         $lookup: {
//           from: "credits", // Join with Credit collection
//           let: { userId: "$_id" },
//           pipeline: [
//             {
//               $match: {
//                 $expr: {
//                   $and: [
//                     { $eq: ["$user", "$$userId"] },
//                     { $eq: ["$tenantId", objectIdTenantId] }
//                   ]
//                 }
//               }
//             }
//           ],
//           as: "creditInfo"
//         }
//       },
//       {
//         $unwind: {
//           path: "$creditInfo",
//           preserveNullAndEmptyArrays: true // Keep if no credit (but we'll filter active below)
//         }
//       },
//       {
//         $match: {
//           // Only include if plan is still ACTIVE (not expired)
//           "creditInfo.mealPlanExpiryDate": { $gte: new Date() }
//         }
//       },
//       {
//         $project: {
//           userId: "$_id",
//           paymentCount: 1,
//           totalSpent: 1,
//           customerName: 1,
//           creditInfo: 1
//         }
//       }
//     ]);

//     // Extract repeated user IDs (only those with active credits)
//     const repeatedUserIds = repeatedUsersAggregation
//       .filter(item => item.creditInfo) // Ensure credit exists
//       .map(item => item.userId);

//     if (repeatedUserIds.length === 0) {
//       console.log('No repeated customers found');
//       // Cache empty result
//       // await redisClient.set(cacheKey, JSON.stringify([]), 'EX', 600);
//       // return res.status(200).json([]);
//     }

//     // 3. Now fetch full customer details for these repeated users (mirror getAllCustomers logic)
//     const repeatedCustomers = await User.aggregate([
//       {
//         $match: {
//           _id: { $in: repeatedUserIds.map(id => new mongoose.Types.ObjectId(id)) },
//           tenantId: objectIdTenantId,
//           role: { $in: ['customer', 'guest'] }
//         }
//       },
//       {
//         $lookup: {
//           from: 'credits',
//           localField: '_id',
//           foreignField: 'user',
//           as: 'creditDetails'
//         }
//       },
//       {
//         $unwind: {
//           path: '$creditDetails',
//           preserveNullAndEmptyArrays: true // If no credits, still return user
//         }
//       },
//       {
//         $lookup: {
//           from: 'mealplans', // Assuming your meal plan collection name
//           localField: 'creditDetails.mealPlan',
//           foreignField: '_id',
//           as: 'mealPlanDetails'
//         }
//       },
//       {
//         $unwind: {
//           path: '$mealPlanDetails',
//           preserveNullAndEmptyArrays: true // If no meal plan, still return user
//         }
//       },
//       {
//         $project: {
//           name: 1,
//           email: 1,
//           // isQRScannerActive: 1,
//           isQRScannerActive: { 
//             $ifNull: ['$isQRScannerActive', true] 
//           },
//           availableCredits: '$creditDetails.availableCredits',
//           usedCredits: '$creditDetails.usedCredits',
//           mealPlanName: '$mealPlanDetails.name',
//           mealPlanDescription: '$mealPlanDetails.description',
//           mealPlanType: '$mealPlanDetails.type',
//           mealPlanCredits: '$mealPlanDetails.credits',
//           mealPlanExpiryDate: '$creditDetails.mealPlanExpiryDate',
//           // Conditionally include allowances for Dine In plans
//           mealPlanAllowances: {
//             $cond: [
//               { $eq: ['$mealPlanDetails.type', 'Dine In'] },
//               '$mealPlanDetails.allowances',
//               null // Remove field if not Dine In
//             ]
//           },
//           // Include creditBalances array (useful for Dine In remaining balances)
//           creditBalances: '$creditDetails.creditBalances',
//           // Additional fields from your customer controller
//           lowCreditThreshold: '$creditDetails.lowCreditThreshold',
//           mealPlanValidity: '$creditDetails.mealPlanValidity',
//           // Add payment info for repeats (from earlier aggregation)
//           paymentCount: {
//             $reduce: {
//               input: repeatedUsersAggregation,
//               initialValue: 0,
//               in: {
//                 $cond: [
//                   { $eq: ['$$this.userId', '$_id'] },
//                   '$$this.paymentCount',
//                   '$$value'
//                 ]
//               }
//             }
//           },
//           totalSpent: {
//             $reduce: {
//               input: repeatedUsersAggregation,
//               initialValue: 0,
//               in: {
//                 $cond: [
//                   { $eq: ['$$this.userId', '$_id'] },
//                   '$$this.totalSpent',
//                   '$$value'
//                 ]
//               }
//             }
//           }
//         }
//       },
//       {
//         $sort: { paymentCount: -1 } // Sort by highest payment count first
//       }
//     ]);

//     // 4. Store in Redis (10 min expiry)
//     // await redisClient.set(cacheKey, JSON.stringify(repeatedCustomers), 'EX', 600);
//     console.log('Found Repeated Customers:', repeatedCustomers.length);
//     console.log('Repeated Customers Data:', repeatedCustomers);

//     res.status(200).json(repeatedCustomers); // Full details array - use .length in frontend for count
//   } catch (error) {
//     console.error('Error fetching repeated customers:', error);
//     res.status(500).json({ message: 'Error fetching repeated customers' });
//   }
// };

const getRepeatedCustomers = async (req, res) => {
  try {
    const { month, year } = req.body; // Optional: for custom month/year, defaults to current
    const tenantId = req.user.tenantId; // From auth middleware
    const { Payment, User, Credit, MealPlan } = req.models;

    // Validate tenantId
    if (!mongoose.Types.ObjectId.isValid(tenantId)) {
      return res.status(400).json({ message: 'Invalid Tenant ID format' });
    }
    const objectIdTenantId = new mongoose.Types.ObjectId(tenantId);

    // --- Date Calculation ---
    // Determine the target month and the previous month
    const targetDate = month && year ? new Date(year, month - 1, 1) : new Date();
    
    const currentMonthStart = new Date(targetDate.getFullYear(), targetDate.getMonth(), 1);
    const currentMonthEnd = new Date(targetDate.getFullYear(), targetDate.getMonth() + 1, 0, 23, 59, 59, 999);

    const previousMonthDate = new Date(targetDate);
    previousMonthDate.setMonth(previousMonthDate.getMonth() - 1);
    const previousMonthStart = new Date(previousMonthDate.getFullYear(), previousMonthDate.getMonth(), 1);
    const previousMonthEnd = new Date(previousMonthDate.getFullYear(), previousMonthDate.getMonth() + 1, 0, 23, 59, 59, 999);

    console.log('Current Month Range:', currentMonthStart, '-', currentMonthEnd);
    console.log('Previous Month Range:', previousMonthStart, '-', previousMonthEnd);

    // --- Aggregation to find repeated users across months ---
    const repeatedUserIdsAggregation = await Payment.aggregate([
      {
        $match: {
          tenantId: objectIdTenantId,
          status: "SUCCESS",
          createdAt: { $gte: previousMonthStart, $lte: currentMonthEnd } // Cover both months
        }
      },
      {
        $facet: {
          // Users who paid in the current month
          currentMonthUsers: [
            { $match: { createdAt: { $gte: currentMonthStart, $lte: currentMonthEnd } } },
            { $group: { _id: "$userId" } }
          ],
          // Users who paid in the previous month
          previousMonthUsers: [
            { $match: { createdAt: { $gte: previousMonthStart, $lte: previousMonthEnd } } },
            { $group: { _id: "$userId" } }
          ]
        }
      },
      {
        // Find the intersection of the two sets of users
        $project: {
          repeatedUserIds: {
            $setIntersection: ["$currentMonthUsers._id", "$previousMonthUsers._id"]
          }
        }
      }
    ]);

    const repeatedUserIds = repeatedUserIdsAggregation[0]?.repeatedUserIds || [];

    if (repeatedUserIds.length === 0) {
      console.log('No repeated customers found across the two months');
      return res.status(200).json([]);
    }

    console.log('Found Repeated User IDs:', repeatedUserIds);

    // --- Fetch full customer details for these repeated users ---
    const repeatedCustomers = await User.aggregate([
      {
        $match: {
          _id: { $in: repeatedUserIds },
          tenantId: objectIdTenantId,
          role: { $in: ['customer', 'guest'] }
        }
      },
      // --- The rest of the pipeline is the same as your original controller ---
      {
        $lookup: {
          from: 'credits',
          localField: '_id',
          foreignField: 'user',
          as: 'creditDetails'
        }
      },
      {
        $unwind: { path: '$creditDetails', preserveNullAndEmptyArrays: true }
      },
      {
        $lookup: {
          from: 'mealplans',
          localField: 'creditDetails.mealPlan',
          foreignField: '_id',
          as: 'mealPlanDetails'
        }
      },
      {
        $unwind: { path: '$mealPlanDetails', preserveNullAndEmptyArrays: true }
      },
      {
        $project: {
          name: 1,
          email: 1,
          isQRScannerActive: { $ifNull: ['$isQRScannerActive', true] },
          availableCredits: '$creditDetails.availableCredits',
          usedCredits: '$creditDetails.usedCredits',
          mealPlanName: '$mealPlanDetails.name',
          mealPlanDescription: '$mealPlanDetails.description',
          mealPlanType: '$mealPlanDetails.type',
          mealPlanCredits: '$mealPlanDetails.credits',
          mealPlanExpiryDate: '$creditDetails.mealPlanExpiryDate',
          mealPlanAllowances: {
            $cond: [
              { $eq: ['$mealPlanDetails.type', 'Dine In'] },
              '$mealPlanDetails.allowances',
              null
            ]
          },
          creditBalances: '$creditDetails.creditBalances',
          lowCreditThreshold: '$creditDetails.lowCreditThreshold',
          mealPlanValidity: '$creditDetails.mealPlanValidity',
          companionCount: {
            $ifNull: ['$creditDetails.companionCount', 1]
          },
        }
      },
      {
        $sort: { name: 1 } // Sort alphabetically
      }
    ]);

    console.log('Found Repeated Customers Details:', repeatedCustomers.length);
    res.status(200).json(repeatedCustomers);

  } catch (error) {
    console.error('Error fetching repeated customers:', error);
    res.status(500).json({ message: 'Error fetching repeated customers' });
  }
};


const updateCustomerValidity = async (req, res) => {
  try {
    console.log("req.body: ",req.body);
    const { userId, daysToAdd } = req.body; // daysToAdd can be positive or negative
    const tenantId = req.user.tenantId;
    const { Credit, User } = req.models;

    // Validate inputs
    if (!userId) {
      return res.status(400).json({ 
        success: false, 
        message: 'User ID is required' 
      });
    }

    if (daysToAdd === undefined || daysToAdd === null) {
      return res.status(400).json({ 
        success: false, 
        message: 'Days to add is required' 
      });
    }

    // Convert to ObjectId
    const objectIdUserId = new mongoose.Types.ObjectId(userId);
    const objectIdTenantId = new mongoose.Types.ObjectId(tenantId);

    // Find the credit record
    const credit = await Credit.findOne({
      user: objectIdUserId,
      tenantId: objectIdTenantId
    });

    if (!credit) {
      return res.status(404).json({ 
        success: false, 
        message: 'Customer credit record not found' 
      });
    }

    // Check if customer has an active meal plan
    if (!credit.mealPlanExpiryDate) {
      return res.status(400).json({ 
        success: false, 
        message: 'Customer does not have an active meal plan expiry date' 
      });
    }

    // Update only mealPlanExpiryDate by adding/subtracting days
    const currentExpiry = new Date(credit.mealPlanExpiryDate);
    const newExpiry = new Date(currentExpiry);
    newExpiry.setDate(newExpiry.getDate() + daysToAdd);

    // Update the expiry date
    credit.mealPlanExpiryDate = newExpiry;
    
    // Save the updated credit
    await credit.save();

    // Get user details for response
    const user = await User.findById(objectIdUserId).select('name email');

    console.log('✅ Customer validity updated:', {
      userId: user._id,
      userName: user.name,
      daysChanged: daysToAdd,
      oldExpiryDate: currentExpiry,
      newExpiryDate: credit.mealPlanExpiryDate
    });

    res.status(200).json({
      success: true,
      message: `Validity ${daysToAdd > 0 ? 'increased' : 'decreased'} by ${Math.abs(daysToAdd)} days`,
      data: {
        userId: user._id,
        userName: user.name,
        userEmail: user.email,
        mealPlanExpiryDate: credit.mealPlanExpiryDate,
        daysChanged: daysToAdd,
        availableCredits: credit.availableCredits,
        creditBalances: credit.creditBalances
      }
    });

  } catch (error) {
    console.error('❌ Error updating customer validity:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update customer validity',
      error: error.message
    });
  }
};



const updateCustomerCompanionCount = async (req, res) => {
  try {
    const { userId, companionCount } = req.body;
    const tenantId = req.user?.tenantId || req.body?.tenantId;
    const { Credit } = req.models || {};

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: 'User ID is required',
      });
    }

    if (companionCount === undefined || companionCount === null) {
      return res.status(400).json({
        success: false,
        message: 'Companion count is required',
      });
    }

    const parsedCompanionCount = Number(companionCount);
    if (!Number.isInteger(parsedCompanionCount) || parsedCompanionCount < 1) {
      return res.status(400).json({
        success: false,
        message: 'Companion count must be an integer between 1 and 500',
      });
    }

    if (!tenantId) {
      return res.status(400).json({
        success: false,
        message: 'Tenant ID is required',
      });
    }

    if (!Credit) {
      return res.status(500).json({
        success: false,
        message: 'Credit model is not available on the request',
      });
    }

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid User ID format',
      });
    }

    if (!mongoose.Types.ObjectId.isValid(tenantId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid Tenant ID format',
      });
    }

    const objectIdUserId = new mongoose.Types.ObjectId(userId);
    const objectIdTenantId = new mongoose.Types.ObjectId(tenantId);

    const credit = await Credit.findOne({
      user: objectIdUserId,
      tenantId: objectIdTenantId,
    });

    if (!credit) {
      return res.status(404).json({
        success: false,
        message: 'Customer credit record not found',
      });
    }

    credit.companionCount = parsedCompanionCount;
    await credit.save();

    return res.status(200).json({
      success: true,
      message: 'Companion count updated successfully',
      data: {
        userId: credit.user,
        tenantId: credit.tenantId,
        companionCount: credit.companionCount,
        availableCredits: credit.availableCredits,
      },
    });
  } catch (error) {
    console.error('❌ Error updating companion count:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update companion count',
      error: error.message,
    });
  }
};



module.exports = { updateCustomerValidity,getRepeatedCustomers,renewCustomerPlan,getAllCustomers, updateCustomerCreditAndPayment, updateCustomerCompanionCount };

