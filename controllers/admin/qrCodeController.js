const mongoose = require('mongoose');
// const User = require("../../models/stateSpecific/User");


const generateQRCode = async (req, res) => {
  try {
    const tenantId = req.user.tenantId;
    
    console.log('🔍 Generating QR Code for tenant:', tenantId);
    
    // Get QRCode model from tenant-specific DB
    const { QRCode } = req.models;
    
    // Calculate 100 years validity from now
    const validDate = new Date();
    validDate.setFullYear(validDate.getFullYear() + 100);
    
    // Check if QR code already exists for this tenant
    let existingQRCode = await QRCode.findOne({ 
      tenantId: new mongoose.Types.ObjectId(tenantId) 
    });
    
    let qrCode;
    let message;
    
    if (existingQRCode) {
      // QR exists -> Update validity to 100 years
      console.log('✅ QR Code exists, updating validity...');
      
      existingQRCode.validDate = validDate;
      existingQRCode.isActive = true;
      await existingQRCode.save();
      
      qrCode = existingQRCode;
      message = 'QR Code validity updated to 100 years';
      
    } else {
      // QR doesn't exist -> Create new one
      console.log('🆕 Creating new QR Code...');
      
      // Generate unique code using tenantId as base
      const qrCodeString = `${tenantId}`;
      
      qrCode = new QRCode({
        tenantId: new mongoose.Types.ObjectId(tenantId),
        code: qrCodeString,
        validDate: validDate,
        isActive: true,
        scannedBy: []
      });
      
      await qrCode.save();
      message = 'QR Code generated successfully with 100 years validity';
    }
    
    // Generate the QR code URL using environment variable
    const baseUrl = process.env.BASE_URL || 'https://bharat-tiffin-backend.vercel.app';
    const qrCodeUrl = `${baseUrl}/user/scan/${qrCode.code}`;
    
    return res.status(200).json({
      success: true,
      message: message,
      data: {
        qrCodeId: qrCode._id,
        qrCodeUrl: qrCodeUrl,
        code: qrCode.code,
        validUntil: qrCode.validDate,
        isActive: qrCode.isActive,
        created: !existingQRCode,
        tenantId: tenantId
      }
    });
    
  } catch (error) {
    console.error('❌ Error generating QR code:', error);
    
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'QR Code already exists for this tenant'
      });
    }
    
    return res.status(500).json({
      success: false,
      message: 'Failed to generate QR code'
    });
  }
};

// const getDailyMealRedemptions = async (req, res) => {
//   try {
//     console.log('🔍 getDailyMealRedemptions called');
//     const adminTenantId = req.user.tenantId;
//     const { date } = req.query; // Frontend sends: ?date=2025-09-24
    
//     console.log('🔍 Admin fetching meal redemptions for date:', date);
//     console.log('Tenant ID:', adminTenantId);

//     // Get models
//     const { MealRedemption, User } = req.models;

//     // ✅ Parse the date from frontend (same as your PaymentReceipts logic)
//     let startDate, endDate;
    
//     if (date) {
//       startDate = new Date(date);
//       startDate.setHours(0, 0, 0, 0);
//       endDate = new Date(date);
//       endDate.setHours(23, 59, 59, 999);
//     } else {
//       // Default: Today's redemptions
//       startDate = new Date();
//       startDate.setHours(0, 0, 0, 0);
//       endDate = new Date();
//       endDate.setHours(23, 59, 59, 999);
//     }

//     console.log('📅 Date range:', { startDate, endDate });

//     // ✅ Get redemptions for that day with user details
//     const redemptions = await MealRedemption.find({
//       tenantId: new mongoose.Types.ObjectId(adminTenantId),
//       status: 'redeemed',
//       redemptionDate: { $gte: startDate, $lte: endDate }
//     })
//     .populate('user', 'name phone contact email') // Just user details
//     .sort({ createdAt: -1 }); // Latest first

//     // ✅ Simple formatting - just what admin needs
//     const formattedRedemptions = redemptions.map(redemption => {
//       // Convert createdAt to readable time (2:19 PM format)
//       const redeemTime = new Date(redemption.createdAt).toLocaleTimeString('en-US', {
//         hour: '2-digit',
//         minute: '2-digit',
//         hour12: true
//       });

//       return {
//         id: redemption._id,
//         // User info
//         userName: redemption.user?.name || 'Unknown User',
//         userContact: redemption.user?.contact || 'N/A',
//         // Meal info
//         mealType: redemption.mealType,
//         // Time info
//         redeemTime: redeemTime, // "2:19 PM" 😊
//         date: new Date(redemption.redemptionDate).toLocaleDateString('en-US')
//       };
//     });

//     console.log('✅ Found', formattedRedemptions.length, 'redemptions');

//     return res.status(200).json({
//       success: true,
//       data: {
//         redemptions: formattedRedemptions,
//         total: formattedRedemptions.length,
//         date: date || new Date().toISOString().split('T')[0]
//       }
//     });

//   } catch (error) {
//     console.error('❌ Error fetching meal redemptions:', error);
//     return res.status(500).json({
//       success: false,
//       message: 'Failed to fetch meal redemptions'
//     });
//   }
// };


const getDailyMealRedemptions = async (req, res) => {
  try {
    console.log('🔍 getDailyMealRedemptions called');
    const adminTenantId = req.user.tenantId;
    const { date } = req.query; // Frontend sends: ?date=2025-09-24
    
    console.log('🔍 Admin fetching meal redemptions for date:', date);
    console.log('Tenant ID:', adminTenantId);

    // Get models
    const { MealRedemption, User } = req.models;

    // Parse the date from frontend
    let startDate, endDate;
    
    if (date) {
      startDate = new Date(date);
      startDate.setUTCHours(0, 0, 0, 0); // Use setUTCHours for consistency
      endDate = new Date(date);
      endDate.setUTCHours(23, 59, 59, 999); // Use setUTCHours for consistency
    } else {
      // Default: Today's redemptions in UTC
      const today = new Date();
      startDate = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate(), 0, 0, 0, 0));
      endDate = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate(), 23, 59, 59, 999));
    }

    console.log('📅 Date range (UTC):', { startDate, endDate });

    // Get redemptions for that day with user details
    const redemptions = await MealRedemption.find({
      tenantId: new mongoose.Types.ObjectId(adminTenantId),
      status: 'redeemed',
      redemptionDate: { $gte: startDate, $lte: endDate }
    })
    .populate('user', 'name phone contact email') // Just user details
    .sort({ createdAt: -1 }); // Latest first

    // ✅ **FIXED FORMATTING** - Convert UTC time to Indian Standard Time (IST)
    const formattedRedemptions = redemptions.map(redemption => {
      // Convert createdAt to readable time in IST format (e.g., "11:22 AM")
      const redeemTime = new Date(redemption.createdAt).toLocaleTimeString('en-IN', {
        timeZone: 'Asia/Kolkata', // Specify the target timezone
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });

      // Convert redemptionDate to readable date in IST
      const redeemDate = new Date(redemption.redemptionDate).toLocaleDateString('en-GB', {
          timeZone: 'Asia/Kolkata', // Also specify timezone here
          day: '2-digit',
          month: '2-digit',
          year: 'numeric'
      });

      return {
        id: redemption._id,
        // User info
        userName: redemption.user?.name || 'Unknown User',
        userContact: redemption.user?.contact || 'N/A',
        // Meal info
        mealType: redemption.mealType,
        // Time info
        redeemTime: redeemTime, // Correctly shows "11:22 AM"
        date: redeemDate // Correctly shows date based on IST
      };
    });

    console.log('✅ Found', formattedRedemptions.length, 'redemptions');

    return res.status(200).json({
      success: true,
      data: {
        redemptions: formattedRedemptions,
        total: formattedRedemptions.length,
        date: date || new Date().toISOString().split('T')[0]
      }
    });

  } catch (error) {
    console.error('❌ Error fetching meal redemptions:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch meal redemptions'
    });
  }
};

const getQRCode = async (req, res) => {
  try {
    const tenantId = req.user.tenantId;
    
    console.log('🔍 Getting QR Code for tenant:', tenantId);
    
    // Get QRCode model from tenant-specific DB
    const { QRCode } = req.models;
    
    // Find existing QR code for this tenant
    const existingQRCode = await QRCode.findOne({ 
      tenantId: new mongoose.Types.ObjectId(tenantId) 
    });
    
    if (!existingQRCode) {
      return res.status(404).json({
        success: false,
        message: 'No QR code found for this tenant. Please generate one first.'
      });
    }

    // Check if QR code is expired
    const currentDate = new Date();
    const isExpired = currentDate > existingQRCode.validDate;
    
    // Generate the QR code URL
    const baseUrl = process.env.BASE_URL || 'https://bharat-tiffin-backend.vercel.app';
    const qrCodeUrl = `${baseUrl}/user/scan/${existingQRCode.code}`;
    
    console.log('✅ QR Code found for tenant');
    
    return res.status(200).json({
      success: true,
      message: 'QR Code retrieved successfully',
      data: {
        qrCodeId: existingQRCode._id,
        qrCodeUrl: qrCodeUrl,
        code: existingQRCode.code,
        validUntil: existingQRCode.validDate,
        isActive: existingQRCode.isActive,
        isExpired: isExpired,
        scannedCount: existingQRCode.scannedBy?.length || 0,
        createdAt: existingQRCode.createdAt,
        tenantId: tenantId,
        status: isExpired ? 'expired' : existingQRCode.isActive ? 'active' : 'inactive'
      }
    });
    
  } catch (error) {
    console.error('❌ Error getting QR code:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve QR code'
    });
  }
};


// Toggle QR Scanner Status
// const toggleUserQRScanner = async (req, res) => {
//   try {
//     const { userId } = req.body;
//     const adminTenantId = req.user.tenantId;

//     console.log('🔄 Toggling QR scanner for user:', userId);

//     if (!userId) {
//       return res.status(400).json({
//         success: false,
//         message: 'User ID is required'
//       });
//     }

//     // ✅ FIX: Get User model from req.models (tenant-specific)
//     const { User } = req.models;

//     // Find user and ensure they belong to the same tenant
//     const user = await User.findOne({
//       _id: userId,
//       tenantId: adminTenantId
//     });

//     if (!user) {
//       return res.status(404).json({
//         success: false,
//         message: 'User not found or does not belong to your organization'
//       });
//     }

//     // Toggle the scanner status
//     user.isQRScannerActive = !user.isQRScannerActive;
//     await user.save();

//     console.log(`✅ QR Scanner ${user.isQRScannerActive ? 'activated' : 'deactivated'} for user ${user.name}`);

//     return res.status(200).json({
//       success: true,
//       message: `QR Scanner ${user.isQRScannerActive ? 'activated' : 'deactivated'} successfully`,
//       data: {
//         userId: user._id,
//         isQRScannerActive: user.isQRScannerActive
//       }
//     });

//   } catch (error) {
//     console.error('❌ Error toggling QR scanner:', error);
//     return res.status(500).json({
//       success: false,
//       message: 'Failed to toggle QR scanner status'
//     });
//   }
// };

const toggleUserQRScanner = async (req, res) => {
  try {
    const { userId } = req.body;
    const adminTenantId = req.user.tenantId;
    const { User } = req.models; // Get User model from tenant-specific models

    console.log('🔄 Toggling QR scanner for user:', userId);
    console.log("Hi working on the toggleserqrscanner:",req.body);

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: 'User ID is required'
      });
    }

    // Find the user to get their current scanner status
    const user = await User.findOne({
      _id: userId,
      tenantId: adminTenantId
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found or does not belong to your organization'
      });
    }

    // Atomically find the user and update the isQRScannerActive field by toggling its current value
    const updatedUser = await User.findByIdAndUpdate(
      userId,
      // Use a pipeline to toggle the boolean field based on its current value
      [{ $set: { isQRScannerActive: { $not: "$isQRScannerActive" } } }],
      { new: true } // 'new: true' returns the document after the update
    );
    
    if (!updatedUser) {
        // This case handles if the user was deleted between the find and update operations
        return res.status(404).json({ success: false, message: 'User not found during update.'});
    }

    console.log(`✅ QR Scanner ${updatedUser.isQRScannerActive ? 'activated' : 'deactivated'} for user ${updatedUser.name}`);

    return res.status(200).json({
      success: true,
      message: `QR Scanner ${updatedUser.isQRScannerActive ? 'activated' : 'deactivated'} successfully`,
      data: {
        userId: updatedUser._id,
        isQRScannerActive: updatedUser.isQRScannerActive
      }
    });

  } catch (error) {
    console.error('❌ Error toggling QR scanner:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to toggle QR scanner status'
    });
  }
};




module.exports = {
  getQRCode,
  generateQRCode,
  getDailyMealRedemptions,
  toggleUserQRScanner
};
