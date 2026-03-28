const mongoose = require('mongoose');
// const redisClient = require("../../config/redisClient")


const getAllCustomers = async (req, res) => {
    const { User, Credit, MealPlan } = req.models;
    try {
        let { tenantId } = req.user;

        const cacheKey = `userCreditDashboard:${tenantId}`; // Unique key for caching
        console.log("cachekey: ", cacheKey)
        
        const { planType } = req.query;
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

        const matchConditions = {
            tenantId: objectIdTenantId,
            role: { $in: ["customer", "guest"] }
        };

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
            // Lookup total payments for INR calculation
            {
                $lookup: {
                    from: 'payments',
                    let: { userId: '$_id' },
                    pipeline: [
                        {
                            $match: {
                                $expr: {
                                    $and: [
                                        { $eq: ['$userId', '$$userId'] },
                                        { $eq: ['$tenantId', objectIdTenantId] },
                                        { $eq: ['$status', 'SUCCESS'] }
                                    ]
                                }
                            }
                        },
                        {
                            $group: {
                                _id: null,
                                totalInrAdded: { $sum: '$amount' }
                            }
                        }
                    ],
                    as: 'paymentStats'
                },
            },
            {
                $unwind: {
                    path: '$paymentStats',
                    preserveNullAndEmptyArrays: true,
                },
            },
            ...(planType ? [{
                $match: {
                    'mealPlanDetails.type': planType
                }
            }] : []),
            {
                $project: {
                    name: 1,
                    email: 1,
                    contact: 1,
                    // isQRScannerActive: 1,
                    isQRScannerActive: { 
                      $ifNull: ['$isQRScannerActive', true] 
                    },
                    availableCredits: '$creditDetails.availableCredits',
                    inrBalance: {
                        $ifNull: ['$creditDetails.inrBalance', 0]
                    },
                    usedCredits: '$creditDetails.usedCredits',
                    mealPlanName: '$mealPlanDetails.name',
                    mealPlanDescription: '$mealPlanDetails.description',
                    mealPlanType: '$mealPlanDetails.type',
                    mealPlanPaymentMode: {
                        $cond: {
                            if: { $eq: ['$mealPlanDetails.type', 'Tiffin System'] },
                            then: '$mealPlanDetails.paymentMode',
                            else: '$$REMOVE'
                        }
                    },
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
                    // Include selectedTiffinItems for Tiffin System
                    selectedTiffinItems: {
                        $cond: {
                            if: { $eq: ['$mealPlanDetails.type', 'Tiffin System'] },
                            then: '$creditDetails.selectedTiffinItems',
                            else: '$$REMOVE'
                        }
                    },
                    totalInrAdded: {
                        $ifNull: ['$paymentStats.totalInrAdded', 0]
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
    const { paymentId, newCredits, newValidity, newPrice, tenantId, selectedTiffinItems } = req.body;
    
    console.log('Data received for update:', { paymentId, newCredits, newValidity, newPrice, tenantId, selectedTiffinItems });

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
    } else if (mealPlan && mealPlan.type === 'Tiffin System') {
      // For Tiffin System: handle based on payment mode
      if (mealPlan.paymentMode === 'INR_ONLY') {
        // For INR_ONLY: set inrBalance to the new price (not add, as balance was already set during payment verification)
        credit.inrBalance = newPrice || mealPlan.price || 0;
        credit.availableCredits = 0;
        // Save selected tiffin items if provided
        if (selectedTiffinItems && selectedTiffinItems.length > 0) {
          credit.selectedTiffinItems = selectedTiffinItems;
        } else if (mealPlan.tiffinAllowances) {
          credit.selectedTiffinItems = mealPlan.tiffinAllowances;
        }
      } else {
        // For CREDITS_ONLY: use newCredits
        credit.availableCredits = newCredits !== null && newCredits !== undefined ? newCredits : credit.availableCredits;
        credit.creditBalances = [];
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




// const renewCustomerPlan = async (req, res) => {
//   try {
//     console.log("renewCustomerPlan API Hit!!!");
//     const { customerId } = req.body;
//     const tenantId = req.user.tenantId;
    
//     const { Credit, MealPlan, Payment, User } = req.models;
    
//     // 1. Get customer's current credit/plan info
//     const credit = await Credit.findOne({ user: customerId, tenantId });
//     if (!credit) {
//       return res.status(404).json({ message: "Customer not found" });
//     }
    
//     // 2. Get the meal plan details
//     const mealPlan = await MealPlan.findById(credit.mealPlan);
//     if (!mealPlan) {
//       return res.status(404).json({ message: "Meal plan not found" });
//     }
    
//     // 3. Get user details for payment
//     const user = await User.findById(customerId);
    
//     // 4. Create payment record automatically (marked as SUCCESS since admin is doing it)
//     const payment = new Payment({
//       tenantId,
//       userId: customerId,
//       guestUserId: customerId,
//       transactionId: `ADMIN_RENEW_${Date.now()}`,
//       amount: mealPlan.price,
//       status: "SUCCESS",
//       name: user.name,
//       contact: user.contact,
//       planDetails: {
//         mealPlanId: mealPlan._id,
//         name: mealPlan.name,
//         type: mealPlan.type,
//         price: mealPlan.price,
//         validity: mealPlan.validity
//       },
//       response: true
//     });
//     await payment.save();
    
//     // 5. Update credits based on plan type
//     if (mealPlan.type === "Dine In") {
//       // For Dine In: Add new allowances to existing creditBalances
//       const newAllowances = mealPlan.allowances.map(allowance => ({
//         mealType: allowance.mealType,
//         remaining: allowance.quantity
//       }));
      
//       newAllowances.forEach(newAllowance => {
//         const existingBalance = credit.creditBalances.find(
//           cb => cb.mealType === newAllowance.mealType
//         );
//         if (existingBalance) {
//           existingBalance.remaining += newAllowance.remaining; // ADD to existing
//         } else {
//           credit.creditBalances.push(newAllowance); // Add new meal type
//         }
//       });
//     } else {
//       // For Tiffin System/Custom Plan: Add new credits 
//       //ai here we have to add the inr not the credits ohaky ?
//       credit.availableCredits += mealPlan.credits;
//     }
    
//     // 6. Extend expiry date
//     // const newExpiryDate = new Date(credit.mealPlanExpiryDate);
//     // newExpiryDate.setDate(newExpiryDate.getDate() + mealPlan.validity);
//     // credit.mealPlanExpiryDate = newExpiryDate;
//     // credit.mealPlanValidity += mealPlan.validity;

// // 6. Extend expiry date - carry forward remaining validity if not yet expired
// const currentDate = new Date();
// currentDate.setHours(0, 0, 0, 0);  // Normalize to midnight

// const existingExpiryDate = credit.mealPlanExpiryDate ? new Date(credit.mealPlanExpiryDate) : null;
// let extensionStartDate = currentDate;

// if (existingExpiryDate && existingExpiryDate > currentDate) {
//   // Still time left on current plan; extend from the existing expiry
//   extensionStartDate = new Date(existingExpiryDate);
// }

// const newExpiryDate = new Date(extensionStartDate);
// newExpiryDate.setDate(newExpiryDate.getDate() + mealPlan.validity);

// credit.mealPlanExpiryDate = newExpiryDate;

// const MS_PER_DAY = 24 * 60 * 60 * 1000;
// const remainingDays = Math.ceil((newExpiryDate.getTime() - currentDate.getTime()) / MS_PER_DAY);
// credit.mealPlanValidity = Math.max(remainingDays, mealPlan.validity);

    
//     await credit.save();
    
//     // 7. Clear cache
//     // await redisClient.del(`dashboard:${tenantId}`);
//     // await redisClient.del(`userCreditDashboard:${tenantId}`);
    
//     return res.status(200).json({
//       success: true,
//       message: "Customer plan renewed successfully!",
//       credit,
//       payment
//     });
    
//   } catch (error) {
//     console.error("Error renewing customer plan:", error);
//     return res.status(500).json({ message: "Server error" });
//   }
// };

const renewCustomerPlan = async (req, res) => {
  try {
    console.log("renewCustomerPlan API Hit!!!");
    const { customerId, mealPlanId } = req.body;
    const tenantId = req.user.tenantId;
    
    const { Credit, MealPlan, Payment, User } = req.models;
    
    // 1. Get customer's current credit/plan info
    const credit = await Credit.findOne({ user: customerId, tenantId });
    if (!credit) {
      return res.status(404).json({ message: "Customer not found" });
    }
    
    // 2. Determine which meal plan to renew with
    let renewalPlan = null;
    if (mealPlanId) {
      // Admin selected a specific plan for renewal
      renewalPlan = await MealPlan.findById(mealPlanId);
      if (!renewalPlan) {
        return res.status(404).json({ message: "Selected meal plan not found" });
      }
      console.log(`✅ Renewing with selected plan: ${renewalPlan.name}`);
    } else {
      // Fallback to current plan
      renewalPlan = await MealPlan.findById(credit.mealPlan);
      if (!renewalPlan) {
        return res.status(404).json({ message: "Meal plan not found" });
      }
      console.log(`✅ Renewing with current plan: ${renewalPlan.name}`);
    }
    
    // 3. Get user details for payment
    const user = await User.findById(customerId);
    
    // Calculate renewal amount based on plan type
    let renewalAmount = renewalPlan.price;
    if (renewalPlan.type === 'Tiffin System' && renewalPlan.paymentMode === 'INR_ONLY') {
      // Calculate based on tiffin items if available
      if (renewalPlan.tiffinAllowances && renewalPlan.tiffinAllowances.length > 0) {
        const dailyTotal = renewalPlan.tiffinAllowances.reduce((sum, item) => sum + (item.price || 0), 0);
        renewalAmount = dailyTotal * renewalPlan.validity;
      }
    }

    // 4. Create payment record automatically (marked as SUCCESS since admin is doing it)
    const payment = new Payment({
      tenantId,
      userId: customerId,
      guestUserId: customerId,
      transactionId: `ADMIN_RENEW_${Date.now()}`,
      amount: renewalAmount,
      status: "SUCCESS",
      name: user.name,
      contact: user.contact,
      planDetails: {
        mealPlanId: renewalPlan._id,
        name: renewalPlan.name,
        type: renewalPlan.type,
        price: renewalAmount,
        validity: renewalPlan.validity,
        paymentMode: renewalPlan.paymentMode,
        selectedTiffinItems: renewalPlan.tiffinAllowances || []
      },
      response: true
    });
    await payment.save();
    
    // 5. Update credits/balance based on plan type and payment mode
    if (renewalPlan.type === "Dine In") {
      // For Dine In: Add new allowances to existing creditBalances
      const newAllowances = renewalPlan.allowances.map(allowance => ({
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
      
      console.log("✅ Dine In: Added meal allowances to creditBalances");
      
    } else if (renewalPlan.type === "Tiffin System") {
      // 🆕 Check payment mode for Tiffin System
      if (renewalPlan.paymentMode === 'INR_ONLY') {
        // ✅ For INR_ONLY: Add to INR balance using the calculated renewalAmount
        credit.inrBalance = (credit.inrBalance || 0) + renewalAmount;
        credit.availableCredits = 0; // Ensure credits are zero
        credit.creditBalances = []; // Clear any credit balances
        console.log(`✅ Tiffin System (INR_ONLY): Added ₹${renewalAmount} to INR balance. New balance: ₹${credit.inrBalance}`);
        
      } else {
        // ✅ For CREDITS_ONLY: Add to availableCredits
        credit.availableCredits = (credit.availableCredits || 0) + renewalPlan.credits;
        console.log(`✅ Tiffin System (CREDITS_ONLY): Added ${renewalPlan.credits} credits. New total: ${credit.availableCredits}`);
      }
      
    } else {
      // For Custom Plan: Add new credits (if applicable)
      if (renewalPlan.credits) {
        credit.availableCredits = (credit.availableCredits || 0) + renewalPlan.credits;
        console.log(`✅ Custom Plan: Added ${renewalPlan.credits} credits. New total: ${credit.availableCredits}`);
      }
    }
    
    // 6. Extend expiry date - carry forward remaining validity if not yet expired
    const currentDate = new Date();
    currentDate.setHours(0, 0, 0, 0);  // Normalize to midnight

    const existingExpiryDate = credit.mealPlanExpiryDate ? new Date(credit.mealPlanExpiryDate) : null;
    let extensionStartDate = currentDate;

    if (existingExpiryDate && existingExpiryDate > currentDate) {
      // Still time left on current plan; extend from the existing expiry
      extensionStartDate = new Date(existingExpiryDate);
      console.log(`📅 Plan still active. Extending from existing expiry: ${existingExpiryDate.toLocaleDateString()}`);
    } else {
      console.log(`📅 Plan expired or new. Starting extension from today: ${currentDate.toLocaleDateString()}`);
    }

    const newExpiryDate = new Date(extensionStartDate);
    newExpiryDate.setDate(newExpiryDate.getDate() + renewalPlan.validity);

    credit.mealPlanExpiryDate = newExpiryDate;

    const MS_PER_DAY = 24 * 60 * 60 * 1000;
    const remainingDays = Math.ceil((newExpiryDate.getTime() - currentDate.getTime()) / MS_PER_DAY);
    credit.mealPlanValidity = Math.max(remainingDays, renewalPlan.validity);

    console.log(`📅 New expiry date: ${newExpiryDate.toLocaleDateString()} (${credit.mealPlanValidity} days)`);
    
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



const getTotalCustomersCount = async (req, res) => {
  try {
    console.log("🔍 Getting total customers count from Payment model...");
    const tenantId = req.user.tenantId; // Get tenantId from authenticated admin
    const { Payment } = req.models; // Get Payment model from req.models

    // Validate tenantId
    if (!mongoose.Types.ObjectId.isValid(tenantId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Tenant ID format"
      });
    }

    const objectIdTenantId = new mongoose.Types.ObjectId(tenantId);

    // Aggregate to count distinct customers (users who have taken at least one plan)
    // Using userId if available, otherwise guestUserId (since guestUserId is always present)
    const uniqueCustomersResult = await Payment.aggregate([
      {
        $match: {
          tenantId: objectIdTenantId,
          status: "SUCCESS" // Only count successful payments
        }
      },
      {
        $group: {
          _id: { $ifNull: ["$userId", "$guestUserId"] } // Use userId if not null, otherwise guestUserId
        }
      },
      {
        $count: "totalCustomers" // Count the unique customer IDs
      }
    ]);

    // Extract the count (will be 0 if no results)
    const totalCustomers = uniqueCustomersResult[0]?.totalCustomers || 0;

    console.log(`✅ Total unique customers count for tenant ${tenantId}: ${totalCustomers}`);

    res.status(200).json({
      success: true,
      count: totalCustomers
    });

  } catch (error) {
    console.error('❌ Error fetching total customers count:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching total customers count',
      error: error.message
    });
  }
};

module.exports = { updateCustomerValidity,getRepeatedCustomers,renewCustomerPlan,getAllCustomers, updateCustomerCreditAndPayment, updateCustomerCompanionCount, getTotalCustomersCount };

