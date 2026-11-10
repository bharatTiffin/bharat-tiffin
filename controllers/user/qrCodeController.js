// const mongoose = require('mongoose');

// const scanQRCode = async (req, res) => {
//   try {
//     const { tenantId } = req.params; // From QR URL: /user/scan/{tenantId}
//     const userId = req.user.id;
//     const userTenantId = req.user.tenantId;
    
//     console.log('🔍 User scanning QR code...');
//     console.log('QR Tenant ID:', tenantId);
//     console.log('User Tenant ID:', userTenantId);
    
//     // Validate tenant IDs match
//     if (tenantId !== userTenantId.toString()) {
//       return res.status(403).json({
//         success: false,
//         message: 'QR code does not belong to your organization'
//       });
//     }

//     // Get models
//     const { QRCode, Credit, MealPlan } = req.models;
    
//     // Validate QR code exists and is active
//     const qrCode = await QRCode.findOne({ 
//       tenantId: new mongoose.Types.ObjectId(tenantId),
//       isActive: true,
//       validDate: { $gte: new Date() }
//     });
    
//     if (!qrCode) {
//       return res.status(404).json({
//         success: false,
//         message: 'QR code is invalid, expired, or not found'
//       });
//     }

//     // Get user's credit details
//     const userCredit = await Credit.findOne({ 
//       user: new mongoose.Types.ObjectId(userId), 
//       tenantId: new mongoose.Types.ObjectId(tenantId) 
//     }).populate({
//       path: 'mealPlan',
//       model: MealPlan,
//       select: 'name type'
//     });

//     if (!userCredit || !userCredit.mealPlan) {
//       return res.status(404).json({
//         success: false,
//         message: 'No active meal plan found for your account'
//       });
//     }

//     // ONLY handle Dine In plans
//     if (userCredit.mealPlan.type !== 'Dine In') {
//       return res.status(400).json({
//         success: false,
//         message: 'QR code scanning is only available for Dine In plans'
//       });
//     }

//     // Show ALL meal types (even with 0 remaining) - NO FILTER!
//     const availableOptions = userCredit.creditBalances;

//     // Check if user has ANY credits at all
//     const totalCredits = availableOptions.reduce(
//       (sum, balance) => sum + balance.remaining, 0
//     );

//     if (totalCredits === 0) {
//       return res.status(400).json({
//         success: false,
//         message: 'You have no meal credits remaining'
//       });
//     }

//     // Return response for Dine In users only
//     return res.status(200).json({
//       success: true,
//       data: {
//         qrCodeId: qrCode._id,
//         mealPlanName: userCredit.mealPlan.name,
//         planType: userCredit.mealPlan.type,
//         availableOptions: availableOptions  // Shows ALL meal types including 0
//       }
//     });
    
//   } catch (error) {
//     console.error('❌ Error scanning QR code:', error);
//     return res.status(500).json({
//       success: false,
//       message: 'Failed to process QR code scan'
//     });
//   }
// };

// const redeemMeal = async (req, res) => {
//   try {
//     const { tenantId, mealType } = req.body;
//     const userId = req.user.id;
//     const userTenantId = req.user.tenantId;
    
//     console.log('🍽️ Processing meal redemption...');
//     console.log('User:', userId);
//     console.log('Tenant:', tenantId);  
//     console.log('Meal Type:', mealType);
    
//     // Basic validations
//     if (!tenantId || !mealType) {
//       return res.status(400).json({
//         success: false,
//         message: 'Tenant ID and meal type are required'
//       });
//     }

//     if (tenantId !== userTenantId.toString()) {
//       return res.status(403).json({
//         success: false,
//         message: 'QR code does not belong to your organization'
//       });
//     }

//     // Get models
//     const { QRCode, Credit, MealRedemption } = req.models;
    
//     // Validate QR exists and active
//     const qrCode = await QRCode.findOne({ 
//       tenantId: new mongoose.Types.ObjectId(tenantId),
//       isActive: true,
//       validDate: { $gte: new Date() }
//     });
    
//     if (!qrCode) {
//       return res.status(404).json({
//         success: false,
//         message: 'QR code is invalid, expired, or not found'
//       });
//     }

//     // Get user's credit details  
//     const userCredit = await Credit.findOne({ 
//       user: new mongoose.Types.ObjectId(userId), 
//       tenantId: new mongoose.Types.ObjectId(tenantId) 
//     }).populate('mealPlan');

//     if (!userCredit || !userCredit.mealPlan) {
//       return res.status(404).json({
//         success: false,
//         message: 'No active meal plan found'
//       });
//     }

//     // ✅ ONLY DINE IN PLANS ALLOWED
//     if (userCredit.mealPlan.type !== 'Dine In') {
//       return res.status(400).json({
//         success: false,
//         message: 'QR code redemption is only available for Dine In plans'
//       });
//     }

//     // ✅ DINE IN CREDIT LOGIC ONLY
//     if (!userCredit.creditBalances || userCredit.creditBalances.length === 0) {
//       return res.status(400).json({
//         success: false,
//         message: 'No meal credits found in your Dine In plan'
//       });
//     }

//     // Find specific meal type balance
//     const creditBalance = userCredit.creditBalances.find(
//       balance => balance.mealType.toLowerCase() === mealType.toLowerCase()
//     );
    
//     if (!creditBalance) {
//       return res.status(400).json({
//         success: false,
//         message: `Meal type "${mealType}" not found in your plan`
//       });
//     }

//     // Check if credits available
//     if (creditBalance.remaining <= 0) {
//       return res.status(400).json({
//         success: false,
//         message: `No credits remaining for ${mealType}. Current balance: ${creditBalance.remaining}`
//       });
//     }

//     // ✅ DEDUCT 1 CREDIT FROM SPECIFIC MEAL TYPE
//     creditBalance.remaining -= 1;
//     const remainingCredits = creditBalance.remaining;

//     // Save updated credits
//     await userCredit.save();

//     // ✅ CREATE REDEMPTION RECORD
//     const currentTime = new Date().toLocaleTimeString('en-US', { 
//       hour12: false, 
//       hour: '2-digit', 
//       minute: '2-digit' 
//     });

//     const redemption = new MealRedemption({
//       tenantId: new mongoose.Types.ObjectId(tenantId),
//       user: new mongoose.Types.ObjectId(userId),
//       qrCode: qrCode._id,
//       mealPlan: userCredit.mealPlan._id,
//       mealType: mealType,  // ✅ Any meal type (Normal, Chicken, Tikka, etc.)
//       redemptionTime: currentTime,
//       creditDeducted: 1
//     });

//     await redemption.save();

//     console.log('✅ Dine In meal redemption successful');

//     return res.status(200).json({
//       success: true,
//       message: `${mealType} redeemed successfully!`,
//       data: {
//         redemptionId: redemption._id,
//         mealType: mealType,
//         redemptionTime: currentTime,
//         redemptionDate: redemption.redemptionDate.toISOString().split('T')[0],
//         remainingCredits: remainingCredits,
//         planType: 'Dine In'
//       }
//     });

//   } catch (error) {
//     console.error('❌ Error redeeming meal:', error);
//     return res.status(500).json({
//       success: false,
//       message: 'Failed to redeem meal'
//     });
//   }
// };


// // const getUserMealHistory = async (req, res) => {
// //   try {
// //     const userId = req.user.id; // ✅ Changed from req.user.userId to req.user.id
// //     const { filter = 'today' } = req.query;
    
// //     console.log('🔍 Getting meal history for user:', userId, 'Filter:', filter);
    
// //     // Get models
// //     const { MealRedemption, User } = req.models;
    
// //     // ✅ Calculate date ranges based on filter (same as admin)
// //     let startDate, endDate;
    
// //     switch (filter) {
// //       case 'today':
// //         startDate = new Date();
// //         startDate.setHours(0, 0, 0, 0);
// //         endDate = new Date();
// //         endDate.setHours(23, 59, 59, 999);
// //         break;
        
// //       case 'week':
// //         startDate = new Date();
// //         startDate.setDate(startDate.getDate() - 7);
// //         startDate.setHours(0, 0, 0, 0);
// //         endDate = new Date();
// //         endDate.setHours(23, 59, 59, 999);
// //         break;
        
// //       case 'month':
// //         startDate = new Date();
// //         startDate.setDate(startDate.getDate() - 30);
// //         startDate.setHours(0, 0, 0, 0);
// //         endDate = new Date();
// //         endDate.setHours(23, 59, 59, 999);
// //         break;
        
// //       case 'all':
// //       default:
// //         startDate = new Date('2020-01-01');
// //         endDate = new Date();
// //         endDate.setHours(23, 59, 59, 999);
// //         break;
// //     }
    
// //     console.log('📅 Date range:', { startDate, endDate, filter });
    
// //     // ✅ Get user's meal redemptions (same logic as admin)
// //     const redemptions = await MealRedemption.find({
// //       user: new mongoose.Types.ObjectId(userId),
// //       status: 'redeemed',
// //       redemptionDate: { $gte: startDate, $lte: endDate }
// //     })
// //     .populate('user', 'name phone contact email')
// //     .sort({ createdAt: -1 }); // Latest first
    
// //     // ✅ Simple formatting (same as admin response)
// //     const formattedRedemptions = redemptions.map(redemption => {
// //       const redeemTime = new Date(redemption.createdAt).toLocaleTimeString('en-US', {
// //         hour: '2-digit',
// //         minute: '2-digit',
// //         hour12: true
// //       });
      
// //       return {
// //         id: redemption._id,
// //         // User info
// //         userName: redemption.user?.name || 'Unknown User',
// //         userContact: redemption.user?.contact || 'N/A',
// //         // Meal info
// //         mealType: redemption.mealType,
// //         // Time info
// //         redeemTime: redeemTime, // "2:19 PM" 😊
// //         date: new Date(redemption.redemptionDate).toLocaleDateString('en-US')
// //       };
// //     });
    
// //     console.log('✅ Found', formattedRedemptions.length, 'redemptions for user');
    
// //     return res.status(200).json({
// //       success: true,
// //       data: {
// //         redemptions: formattedRedemptions,
// //         total: formattedRedemptions.length,
// //         filter: filter
// //       }
// //     });
    
// //   } catch (error) {
// //     console.error('❌ Error fetching user meal history:', error);
// //     return res.status(500).json({
// //       success: false,
// //       message: 'Failed to fetch meal history'
// //     });
// //   }
// // };

// const getUserMealHistory = async (req, res) => {
//   try {
//     const userId = req.user.id;
//     const { filter = 'today' } = req.query;
    
//     console.log('🔍 Getting meal history for user:', userId, 'Filter:', filter);
    
//     // Get models from request
//     const { MealRedemption } = req.models;
    
//     // Calculate date ranges in UTC to match database storage
//     let startDate, endDate;
//     const now = new Date();
    
//     switch (filter) {
//       case 'today':
//         startDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0));
//         endDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999));
//         break;
        
//       case 'week':
//         startDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 6, 0, 0, 0, 0)); // Last 7 days including today
//         endDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999));
//         break;
        
//       case 'month':
//         startDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 29, 0, 0, 0, 0)); // Last 30 days including today
//         endDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999));
//         break;
        
//       case 'all':
//       default:
//         // A very early date to fetch all records
//         startDate = new Date('2020-01-01T00:00:00Z'); 
//         endDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999));
//         break;
//     }
    
//     console.log('📅 Date range (UTC):', { startDate, endDate, filter });
    
//     // Get user's meal redemptions within the UTC date range
//     const redemptions = await MealRedemption.find({
//       user: new mongoose.Types.ObjectId(userId),
//       status: 'redeemed',
//       redemptionDate: { $gte: startDate, $lte: endDate }
//     })
//     .populate('user', 'name phone contact email')
//     .sort({ createdAt: -1 }); // Latest first
    
//     // ✅ **FIXED FORMATTING**: Convert UTC to IST for display
//     const formattedRedemptions = redemptions.map(redemption => {
//       // Format time to IST
//       const redeemTime = new Date(redemption.createdAt).toLocaleTimeString('en-IN', {
//         timeZone: 'Asia/Kolkata', // Specify Indian timezone
//         hour: '2-digit',
//         minute: '2-digit',
//         hour12: true
//       });
      
//       // Format date to a common Indian format (DD/MM/YYYY)
//       const redeemDate = new Date(redemption.redemptionDate).toLocaleDateString('en-GB', {
//         timeZone: 'Asia/Kolkata', // Also specify timezone here
//         day: '2-digit',
//         month: '2-digit',
//         year: 'numeric'
//       });
      
//       return {
//         id: redemption._id,
//         userName: redemption.user?.name || 'Unknown User',
//         userContact: redemption.user?.contact || 'N/A',
//         mealType: redemption.mealType,
//         redeemTime: redeemTime, // Correctly shows "11:30 AM" etc.
//         date: redeemDate      // Correctly shows "27/09/2025"
//       };
//     });
    
//     console.log('✅ Found', formattedRedemptions.length, 'redemptions for user');
    
//     return res.status(200).json({
//       success: true,
//       data: {
//         redemptions: formattedRedemptions,
//         total: formattedRedemptions.length,
//         filter: filter
//       }
//     });
    
//   } catch (error) {
//     console.error('❌ Error fetching user meal history:', error);
//     return res.status(500).json({
//       success: false,
//       message: 'Failed to fetch meal history'
//     });
//   }
// };




// module.exports = {
//   scanQRCode,
//   redeemMeal,
//   getUserMealHistory
// };



const mongoose = require('mongoose');
const admin = require('../../index');
const { superAdminDB } = require('../../config/db');
const { Expo } = require('expo-server-sdk');
require('dotenv').config();
const expo = new Expo({ accessToken: process.env.EXPO_ACCESS_TOKEN });
const { isPlanExpired } = require('../../utils/planExpiry');

const PLAN_EXPIRED_RESPONSE = {
  success: false,
  errorCode: 'PLAN_EXPIRED',
  message: 'Your meal plan has expired. Please renew your plan to continue.'
};

// const scanQRCode = async (req, res) => {
//   try {
//     const { tenantId } = req.params; // From QR URL: /user/scan/{tenantId}
//     const userId = req.user.id;
//     const userTenantId = req.user.tenantId;

//     console.log('🔍 User scanning QR code...');
//     console.log('QR Tenant ID:', tenantId);
//     console.log('User Tenant ID:', userTenantId);

//     const user = await User.findOne({
//       _id: userId, 
//       tenantId: tenantId 
//     });

//     if (!user) {
//       return res.status(404).json({
//         success: false,
//         message: 'User not found'
//       });
//     }

//        // Check QR scanner status
//     if (!user.isQRScannerActive) {
//       return res.status(403).json({
//         success: false,
//         message: 'Your QR scanner has been deactivated by admin. Please contact support.',
//         errorCode: 'QR_SCANNER_INACTIVE'
//       });
//     }
    
//     // Validate tenant IDs match
//     if (tenantId !== userTenantId.toString()) {
//       return res.status(403).json({
//         success: false,
//         message: 'QR code does not belong to your organization'
//       });
//     }

//     // Get models
//     const { QRCode, Credit, MealPlan } = req.models;
    
//     // Validate QR code exists and is active
//     const qrCode = await QRCode.findOne({ 
//       tenantId: new mongoose.Types.ObjectId(tenantId),
//       isActive: true,
//       validDate: { $gte: new Date() }
//     });
    
//     if (!qrCode) {
//       return res.status(404).json({
//         success: false,
//         message: 'QR code is invalid, expired, or not found'
//       });
//     }

//     // Get user's credit details
//     const userCredit = await Credit.findOne({ 
//       user: new mongoose.Types.ObjectId(userId), 
//       tenantId: new mongoose.Types.ObjectId(tenantId) 
//     }).populate({
//       path: 'mealPlan',
//       model: MealPlan,
//       select: 'name type'
//     });

//     if (!userCredit || !userCredit.mealPlan) {
//       return res.status(404).json({
//         success: false,
//         message: 'No active meal plan found for your account'
//       });
//     }

//     // ONLY handle Dine In plans
//     if (userCredit.mealPlan.type !== 'Dine In') {
//       return res.status(400).json({
//         success: false,
//         message: 'QR code scanning is only available for Dine In plans'
//       });
//     }

//     // Show ALL meal types (even with 0 remaining) - NO FILTER!
//     const availableOptions = userCredit.creditBalances;

//     // Check if user has ANY credits at all
//     const totalCredits = availableOptions.reduce(
//       (sum, balance) => sum + balance.remaining, 0
//     );

//     if (totalCredits === 0) {
//       return res.status(400).json({
//         success: false,
//         message: 'You have no meal credits remaining'
//       });
//     }

//     // Return response for Dine In users only
//     return res.status(200).json({
//       success: true,
//       data: {
//         qrCodeId: qrCode._id,
//         mealPlanName: userCredit.mealPlan.name,
//         planType: userCredit.mealPlan.type,
//         availableOptions: availableOptions  // Shows ALL meal types including 0
//       }
//     });
    
//   } catch (error) {
//     console.error('❌ Error scanning QR code:', error);
//     return res.status(500).json({
//       success: false,
//       message: 'Failed to process QR code scan'
//     });
//   }
// };
const scanQRCode = async (req, res) => {
  try {
    const { tenantId } = req.params;
    const userId = req.user.id;
    const userTenantId = req.user.tenantId;

    console.log('🔍 User scanning QR code...');
    console.log('QR Tenant ID:', tenantId);
    console.log('User Tenant ID:', userTenantId);

    // ✅ STEP 1: Check user and QR scanner status
    // const User = require("../../models/stateSpecific/User");
    const { User } = req.models;

    const user = await User.findOne({
      _id: userId,
      tenantId: tenantId
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // ✅ STEP 2: Check QR scanner status
    if (!user.isQRScannerActive) {
      return res.status(403).json({
        success: false,
        message: 'Your QR scanner has been deactivated by admin. Please contact support.',
        errorCode: 'QR_SCANNER_INACTIVE'
      });
    }

    // Validate tenant IDs match
    if (tenantId !== userTenantId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'QR code does not belong to your organization'
      });
    }

    // Get models
    const { QRCode, Credit, MealPlan } = req.models;

    // Validate QR code exists and is active
    const qrCode = await QRCode.findOne({
      tenantId: new mongoose.Types.ObjectId(tenantId),
      isActive: true,
      validDate: { $gte: new Date() }
    });

    if (!qrCode) {
      return res.status(404).json({
        success: false,
        message: 'QR code is invalid, expired, or not found'
      });
    }

    // Get user's credit details
    const userCredit = await Credit.findOne({
      user: new mongoose.Types.ObjectId(userId),
      tenantId: new mongoose.Types.ObjectId(tenantId)
    }).populate({
      path: 'mealPlan',
      model: MealPlan,
      select: 'name type'
    });

    if (!userCredit || !userCredit.mealPlan) {
      return res.status(404).json({
        success: false,
        message: 'No active meal plan found for your account'
      });
    }

    // Plan validity is over (the daily sweep also zeroes credits, this closes the gap before it runs)
    if (isPlanExpired(userCredit.mealPlanExpiryDate)) {
      return res.status(403).json(PLAN_EXPIRED_RESPONSE);
    }

    // ONLY handle Dine In plans
    if (userCredit.mealPlan.type !== 'Dine In') {
      return res.status(400).json({
        success: false,
        message: 'QR code scanning is only available for Dine In plans'
      });
    }

    // Show ALL meal types
    const availableOptions = userCredit.creditBalances;

    // Check if user has ANY credits at all
    const totalCredits = availableOptions.reduce(
      (sum, balance) => sum + balance.remaining, 0
    );

    if (totalCredits === 0) {
      return res.status(400).json({
        success: false,
        message: 'You have no meal credits remaining'
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        qrCodeId: qrCode._id,
        mealPlanName: userCredit.mealPlan.name,
        planType: userCredit.mealPlan.type,
        availableOptions: availableOptions
      }
    });

  } catch (error) {
    console.error('❌ Error scanning QR code:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to process QR code scan'
    });
  }
};


const redeemMeal = async (req, res) => {
  try {
    const { tenantId, mealType } = req.body;
    const userId = req.user.id;
    const userTenantId = req.user.tenantId;
    
    console.log('🍽️ Processing meal redemption...');
    console.log('User:', userId);
    console.log('Tenant:', tenantId);  
    console.log('Meal Type:', mealType);
    
    // Basic validations
    if (!tenantId || !mealType) {
      return res.status(400).json({
        success: false,
        message: 'Tenant ID and meal type are required'
      });
    }

    if (tenantId !== userTenantId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'QR code does not belong to your organization'
      });
    }

    // Get models
    const { QRCode, Credit, MealRedemption, User } = req.models;
    
    // Validate QR exists and active
    const qrCode = await QRCode.findOne({ 
      tenantId: new mongoose.Types.ObjectId(tenantId),
      isActive: true,
      validDate: { $gte: new Date() }
    });
    
    if (!qrCode) {
      return res.status(404).json({
        success: false,
        message: 'QR code is invalid, expired, or not found'
      });
    }

    // Get user's credit details  
    const userCredit = await Credit.findOne({ 
      user: new mongoose.Types.ObjectId(userId), 
      tenantId: new mongoose.Types.ObjectId(tenantId) 
    }).populate({
      path: 'mealPlan',
      select: 'type enablePointsSystem allowancePoints'
    });

    if (!userCredit || !userCredit.mealPlan) {
      return res.status(404).json({
        success: false,
        message: 'No active meal plan found'
      });
    }

    // Plan validity is over - no redemption even if credits are left
    if (isPlanExpired(userCredit.mealPlanExpiryDate)) {
      return res.status(403).json(PLAN_EXPIRED_RESPONSE);
    }

    // ✅ ONLY DINE IN PLANS ALLOWED
    if (userCredit.mealPlan.type !== 'Dine In') {
      return res.status(400).json({
        success: false,
        message: 'QR code redemption is only available for Dine In plans'
      });
    }

    // ✅ DINE IN CREDIT LOGIC ONLY
    if (!userCredit.creditBalances || userCredit.creditBalances.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No meal credits found in your Dine In plan'
      });
    }

    // Find specific meal type balance
    const creditBalance = userCredit.creditBalances.find(
      balance => balance.mealType.toLowerCase() === mealType.toLowerCase()
    );
    
    if (!creditBalance) {
      return res.status(400).json({
        success: false,
        message: `Meal type "${mealType}" not found in your plan`
      });
    }

    // Check if credits available
    if (creditBalance.remaining <= 0) {
      return res.status(400).json({
        success: false,
        message: `No credits remaining for ${mealType}. Current balance: ${creditBalance.remaining}`
      });
    }

    // ✅ DEDUCT 1 CREDIT FROM SPECIFIC MEAL TYPE
    creditBalance.remaining -= 1;
    const remainingCredits = creditBalance.remaining;

    // ✅ NEW: ADD LOYALTY POINTS IF ENABLED
    let pointsEarned = 0;
    if (userCredit.mealPlan.enablePointsSystem && userCredit.mealPlan.allowancePoints) {
      // Find the points value for the redeemed meal type
      const allowancePointEntry = userCredit.mealPlan.allowancePoints.find(
        ap => ap.mealType.toLowerCase() === mealType.toLowerCase()
      );
      
      if (allowancePointEntry) {
        pointsEarned = allowancePointEntry.points;
        userCredit.loyaltyPoints += pointsEarned;
        console.log(`✅ Points earned: ${pointsEarned}, Total points: ${userCredit.loyaltyPoints}`);
      }
    }

    // Save updated credits and points
    await userCredit.save();

    // ✅ CREATE REDEMPTION RECORD
    // const currentTime = new Date().toLocaleTimeString('en-US', { 
    //   hour12: false, 
    //   hour: '2-digit', 
    //   minute: '2-digit' 
    // });
    const currentTime = new Date().toLocaleTimeString('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour12: true,
      hour: '2-digit', 
      minute: '2-digit' 
    });

    const redemption = new MealRedemption({
      tenantId: new mongoose.Types.ObjectId(tenantId),
      user: new mongoose.Types.ObjectId(userId),
      qrCode: qrCode._id,
      mealPlan: userCredit.mealPlan._id,
      mealType: mealType,
      redemptionTime: currentTime,
      creditDeducted: 1
    });

    await redemption.save();

    // ✅ GET USER DETAILS FOR NOTIFICATION
    const currentUser = await User.findById(userId);
    
    // ✅ GET ADMIN NOTIFICATION TOKEN FROM SUPER ADMIN DB
    // const TenantModel = superAdminDB.model('Tenant', require('../../models/superAdmin/Tenants'));
    
const TenantSchema = require('../../models/superAdmin/Tenants').schema;
const TenantModel = superAdminDB.model('Tenant', TenantSchema);
    const tenantDetails = await TenantModel.findOne({ 
      tenantId: new mongoose.Types.ObjectId(tenantId) 
    });

    console.log('✅ Dine In meal redemption successful');

    // ✅ SEND NOTIFICATIONS TO CUSTOMER AND ADMIN
    await sendRedemptionNotifications({
      customer: currentUser,
      tenant: tenantDetails,
      mealType,
      redemptionTime: currentTime,
      redemptionDate: redemption.redemptionDate.toISOString().split('T')[0],
      remainingCredits,
      pointsEarned,
      totalLoyaltyPoints: userCredit.loyaltyPoints
    });

    return res.status(200).json({
      success: true,
      message: `${mealType} redeemed successfully!`,
      data: {
        redemptionId: redemption._id,
        mealType: mealType,
        redemptionTime: currentTime,
        redemptionDate: redemption.redemptionDate.toISOString().split('T')[0],
        remainingCredits: remainingCredits,
        pointsEarned: pointsEarned,
        totalLoyaltyPoints: userCredit.loyaltyPoints,
        planType: 'Dine In'
      }
    });

  } catch (error) {
    console.error('❌ Error redeeming meal:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to redeem meal'
    });
  }
};

// ✅ NOTIFICATION HELPER FUNCTION
const sendRedemptionNotifications = async ({ customer, tenant, mealType, redemptionTime, redemptionDate, remainingCredits, pointsEarned = 0, totalLoyaltyPoints = 0 }) => {
  try {
    // Prepare notification data
    const pointsText = pointsEarned > 0 ? ` You earned ${pointsEarned} loyalty points!` : '';
    const customerNotificationData = {
      title: 'Meal Redeemed Successfully! 🍽️',
      body: `Your ${mealType} has been redeemed at ${redemptionTime}. Remaining credits: ${remainingCredits}${pointsText}`,
      data: {
        type: 'meal_redeemed',
        mealType,
        redemptionTime,
        redemptionDate,
        remainingCredits: remainingCredits.toString(),
        pointsEarned: pointsEarned.toString(),
        totalLoyaltyPoints: totalLoyaltyPoints.toString()
      }
    };

    const adminNotificationData = {
      title: 'New Meal Redemption 📊',
      body: `Customer ${customer.name} redeemed ${mealType} at ${redemptionTime}`,
      data: {
        type: 'admin_meal_redemption',
        customerName: customer.name,
        mealType,
        redemptionTime,
        redemptionDate,
        speechText: `${customer.name} has marked attendance for a ${mealType} meal....  thank you enjoy your meal`,
        shouldSpeak: 'true' // Flag to indicate this notification should be spoken
      }
    };

    // ✅ SEND CUSTOMER NOTIFICATION
    if (customer && customer.fcmToken) {
      await sendNotificationByTokenType(customer.fcmToken, customerNotificationData);
      console.log('✅ Customer notification sent');
    }

    // ✅ SEND ADMIN NOTIFICATION
    if (tenant && tenant.fcmToken) {
      await sendNotificationByTokenType(tenant.fcmToken, adminNotificationData);
      console.log('✅ Admin notification sent');
    }

  } catch (notificationError) {
    console.warn('⚠️ Notification error (ignored):', notificationError);
  }
};

// ✅ HELPER FUNCTION TO SEND NOTIFICATIONS BASED ON TOKEN TYPE
const sendNotificationByTokenType = async (token, notificationData) => {
  try {
    // Check if it's an Expo token (iOS) or FCM token (Android)
    if (Expo.isExpoPushToken(token)) {
      // ✅ EXPO TOKEN - iOS
      const expoMessage = {
        to: token,
        sound: 'default',
        title: notificationData.title,
        body: notificationData.body,
        data: notificationData.data,
        contentAvailable: 1,
      };

      const tickets = await expo.sendPushNotificationsAsync([expoMessage]);
      console.log('✅ Expo notification sent:', tickets);
    } else {
      // ✅ FCM TOKEN - Android
      const fcmMessage = {
        token,
        notification: {
          title: notificationData.title,
          body: notificationData.body
        },
        data: notificationData.data
      };

      const response = await admin.messaging().send(fcmMessage);
      console.log('✅ FCM notification sent:', response);
    }
  } catch (error) {
    console.warn('⚠️ Error sending notification:', error.code || error.message);
  }
};

const getUserMealHistory = async (req, res) => {
  try {
    const userId = req.user.id;
    const { filter = 'today' } = req.query;
    
    console.log('🔍 Getting meal history for user:', userId, 'Filter:', filter);
    
    // Get models from request
    const { MealRedemption } = req.models;
    
    // Calculate date ranges in UTC to match database storage
    let startDate, endDate;
    const now = new Date();
    
    switch (filter) {
      case 'today':
        startDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0));
        endDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999));
        break;
        
      case 'week':
        startDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 6, 0, 0, 0, 0)); // Last 7 days including today
        endDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999));
        break;
        
      case 'month':
        startDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 29, 0, 0, 0, 0)); // Last 30 days including today
        endDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999));
        break;
        
      case 'all':
      default:
        // A very early date to fetch all records
        startDate = new Date('2020-01-01T00:00:00Z'); 
        endDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999));
        break;
    }
    
    console.log('📅 Date range (UTC):', { startDate, endDate, filter });
    
    // Get user's meal redemptions within the UTC date range
    const redemptions = await MealRedemption.find({
      user: new mongoose.Types.ObjectId(userId),
      status: 'redeemed',
      redemptionDate: { $gte: startDate, $lte: endDate }
    })
    .populate('user', 'name phone contact email')
    .sort({ createdAt: -1 }); // Latest first
    
    // ✅ **FIXED FORMATTING**: Convert UTC to IST for display
    const formattedRedemptions = redemptions.map(redemption => {
      // Format time to IST
      const redeemTime = new Date(redemption.createdAt).toLocaleTimeString('en-IN', {
        timeZone: 'Asia/Kolkata', // Specify Indian timezone
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
      
      // Format date to a common Indian format (DD/MM/YYYY)
      const redeemDate = new Date(redemption.redemptionDate).toLocaleDateString('en-GB', {
        timeZone: 'Asia/Kolkata', // Also specify timezone here
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      });
      
      return {
        id: redemption._id,
        userName: redemption.user?.name || 'Unknown User',
        userContact: redemption.user?.contact || 'N/A',
        mealType: redemption.mealType,
        redeemTime: redeemTime, // Correctly shows "11:30 AM" etc.
        date: redeemDate      // Correctly shows "27/09/2025"
      };
    });
    
    console.log('✅ Found', formattedRedemptions.length, 'redemptions for user');
    
    return res.status(200).json({
      success: true,
      data: {
        redemptions: formattedRedemptions,
        total: formattedRedemptions.length,
        filter: filter
      }
    });
    
  } catch (error) {
    console.error('❌ Error fetching user meal history:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch meal history'
    });
  }
};




module.exports = {
  scanQRCode,
  redeemMeal,
  getUserMealHistory
};
