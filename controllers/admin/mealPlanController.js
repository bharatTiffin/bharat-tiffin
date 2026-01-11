
const jwt = require("jsonwebtoken");
const bcrpyt = require("bcrypt");
// const MealPlan = require("../models/MealPlan")
const mealPlanSchema = require("../../models/stateSpecific/MealPlan");
const MealOptOutSchema = require("../../models/stateSpecific/MealOptOut");
const UserSchema = require("../../models/stateSpecific/User");
// const redisClient = require("../../config/redisClient")
const mongoose = require('mongoose');
const admin = require('../../index');

const { Expo } = require('expo-server-sdk');
require('dotenv').config();
const expo = new Expo({ accessToken: process.env.EXPO_ACCESS_TOKEN });

const mealPlan = async (req, res) => {
  const { tenantId } = req.user;
  const stateName = req.header("stateName");
  const { name, type, description, credits, allowances, price, validity, planType } = req.body;

  console.log("req.body:", req.body);

  // Cache deletion logic (unchanged)
//   const cacheKey = `dashboard:${tenantId}`;
//   if (cacheKey) {
//     await redisClient.del(cacheKey);
//     console.log(`Deleted cache for dashboard tenant: ${tenantId}`);
//   }

//   const cacheKey2 = `mealPlan:${tenantId}`;
//   await redisClient.del(cacheKey2);
//   console.log("Deleting the cache of this mealPlan tenant: ", tenantId);

//   const cacheKey3 = `tenants:${stateName}`;
//   await redisClient.del(cacheKey3);
//   console.log("Deleting the cache of this tenants so that customer can get the new explore: ", tenantId);

  try {
    // Basic validation
    if (!name || !type || !description || price === undefined || validity === undefined || !planType) {
      return res.status(400).json({ message: "Name, type, description, price, validity, and planType are required" });
    }

    if (!req.dbConnection) {
      return res.status(500).json({ message: "Database connection not found" });
    }

    const MealPlanSchema = require("../../models/stateSpecific/MealPlan");
    const MealPlan = req.dbConnection.model("MealPlan", MealPlanSchema);

    // 🔥 BUILD DATA OBJECT DYNAMICALLY BASED ON TYPE
    const mealPlanData = {
      tenantId,
      name,
      type,
      description,
      price: Number(price),
      validity: Number(validity),
      planType,
      paymentMode: req.body.paymentMode || 'CREDITS_ONLY',
    };

    // // For Tiffin System
    // if (type === 'Tiffin System') {
    //   const paymentMode = req.body.paymentMode || 'CREDITS_ONLY';
    
    //   if (paymentMode === 'CREDITS_ONLY' || paymentMode === 'BOTH') {
    //     if (!credits) {
    //       return res.status(400).json({ message: "Credits are required for this payment mode" });
    //     }
    //     mealPlanData.credits = Number(credits);
    //   }
      
    //   if (paymentMode === 'INR_ONLY' || paymentMode === 'BOTH') {
    //     const inrAmount = req.body.inrAmount;
    //     if (!inrAmount) {
    //       return res.status(400).json({ message: "INR amount is required for this payment mode" });
    //     }
    //     mealPlanData.inrAmount = Number(inrAmount);
    //   }
    // }
    if (type === 'Tiffin System') {
      const paymentMode = req.body.paymentMode || 'CREDITS_ONLY';
    
      if (paymentMode === 'CREDITS_ONLY') {
        if (!credits) {
          return res.status(400).json({ message: "Credits are required for CREDITS_ONLY mode" });
        }
        mealPlanData.credits = Number(credits);
      } 
      // For INR_ONLY, price field is already being used (no additional validation needed)
      
      mealPlanData.paymentMode = paymentMode;
    }
    // Conditionally add 'credits' or 'allowances' based on the plan type
    else if (type === 'Dine In') {
      // Validate 'allowances' for 'Dine In' plans
      if (!allowances || !Array.isArray(allowances) || allowances.length === 0) {
        return res.status(400).json({ 
          message: "The 'allowances' array is required and cannot be empty for a 'Dine In' plan." 
        });
      }
      
      // Validate and convert each allowance
      const processedAllowances = [];
      for (const allowance of allowances) {
        if (!allowance.mealType || !allowance.quantity) {
          return res.status(400).json({ 
            message: "Each allowance must have both mealType and quantity." 
          });
        }
        
        // Convert quantity to number
        const quantity = Number(allowance.quantity);
        if (isNaN(quantity) || quantity <= 0) {
          return res.status(400).json({ 
            message: `Invalid quantity '${allowance.quantity}' for meal type '${allowance.mealType}'. Must be a positive number.` 
          });
        }
        
        processedAllowances.push({
          mealType: allowance.mealType.trim(),
          quantity: quantity
        });
      }
      
      mealPlanData.allowances = processedAllowances;
    } else {
      // Validate 'credits' for all other plan types
      if (credits === undefined || credits === null || credits === '') {
        return res.status(400).json({ 
          message: "The 'credits' field is required for 'Tiffin System' and 'Custom Plan'." 
        });
      }
      mealPlanData.credits = Number(credits);
    }

    // 🔥 CREATE THE MEAL PLAN WITH THE CORRECTLY BUILT DATA
    const newMealPlan = new MealPlan(mealPlanData);

    console.log("About to save meal plan data:", JSON.stringify(mealPlanData, null, 2));
    await newMealPlan.save();

    return res.status(201).json({
      success: true,
      message: "Meal Plan created successfully",
      mealPlan: newMealPlan,
    });

  } catch (error) {
    console.error("Error creating meal plan:", error);
    
    // Better error handling
    if (error.name === 'ValidationError') {
      return res.status(400).json({ 
        message: "Validation failed: " + error.message 
      });
    }
    
    return res.status(500).json({ message: "Server Error" });
  }
};


const mealPlanEdit = async (req, res) => {
    const { tenantId } = req.user;
    const stateName = req.header("stateName");
    const { id } = req.params;
    const { name, type, description, credits, price, validity, planType, allowances } = req.body;
    
    console.log("Request body received:", req.body);
    console.log("Editing meal plan with ID:", id);

    //   const cacheKey = `dashboard:${tenantId}`;
    // if (cacheKey) {
    //     await redisClient.del(cacheKey);
    //     console.log(`Deleted cache for dashboard tenant: ${tenantId}`);
    // }

    //  const cacheKey2 = `mealPlan:${tenantId}`;
    // await redisClient.del(cacheKey2);
    // console.log("Deleting the cache of this mealPlan tenant: ", tenantId);

    //  const cacheKey3 = `tenants:${stateName}`;
    // await redisClient.del(cacheKey3);
    // console.log("Deleting the cache of this tenants so that customerr can get the new explore: ",tenantId)
  

    try {
        if (!name || !description || !validity || !planType) {
            return res.status(400).json({ message: "Required fields missing" });
        }

        if (!req.dbConnection) {
            return res.status(500).json({ message: "Database connection not found" });
        }

        const MealPlanSchema = require("../../models/stateSpecific/MealPlan");
        const MealPlan = req.dbConnection.model("MealPlan", MealPlanSchema);

        // Build update object conditionally based on type
        let updateData = {
            name,
            type,
            description,
            validity,
            planType,
            price: price || 0
        };

        // Add type-specific fields
        if (type === 'Dine In') {
            if (allowances && allowances.length > 0) {
                updateData.allowances = allowances;
            }
            // Remove credits field for Dine In
            updateData.$unset = { credits: 1 };
        } else {
            // For Tiffin System and Custom Plan
            if (credits !== undefined) {
                updateData.credits = credits;
            }
            // Remove allowances field for non-Dine In types
            updateData.$unset = { allowances: 1 };
        }

        console.log("Update data being sent:", updateData);

        const updatedMealPlan = await MealPlan.findByIdAndUpdate(
            id, 
            updateData,
            { 
                new: true,
                runValidators: false,
                lean: false
            }
        );

        if (!updatedMealPlan) {
            return res.status(404).json({ message: "Meal Plan not found" });
        }

        console.log("Updated meal plan:", updatedMealPlan);

        return res.status(200).json({
            success: true,
            message: "Meal Plan updated successfully",
            mealPlan: updatedMealPlan,
        });
    } catch (error) {
        console.error("Update error:", error);
        return res.status(500).json({ message: "Server Error", error: error.message });
    }
};


const getAllMealPlans = async (req, res) => {
  try {
    const { tenantId } = req.user; 
    const MealPlan = req.dbConnection.model("MealPlan", mealPlanSchema);
    // const mealPlans = await MealPlan.find({ tenantId });
    const mealPlans = await MealPlan.find({ 
      tenantId,
    //   type: { $ne: "Dine In" } // $ne means "not equal"
    });

    if (!mealPlans || mealPlans.length === 0) {
      return res.status(404).json({ success: false, message: 'No meal plans found' });
    }
    res.status(200).json({ success: true, data: mealPlans });
  } catch (error) {
    console.error('Error fetching meal plans:', error);
    res.status(500).json({ success: false, message: 'Server error while fetching meal plans' });
  }
};

const getAllMealPlansAddCustomer = async (req, res) => {
  try {
    const { tenantId } = req.user; 
    const MealPlan = req.dbConnection.model("MealPlan", mealPlanSchema);
    // const mealPlans = await MealPlan.find({ tenantId });
    const mealPlans = await MealPlan.find({ 
      tenantId,
      type: { $ne: "Dine In" } // $ne means "not equal"
    });

    if (!mealPlans || mealPlans.length === 0) {
      return res.status(404).json({ success: false, message: 'No meal plans found' });
    }
    res.status(200).json({ success: true, data: mealPlans });
  } catch (error) {
    console.error('Error fetching meal plans:', error);
    res.status(500).json({ success: false, message: 'Server error while fetching meal plans' });
  }
};

//testing left
const deleteMealPlan = async (req, res) => {
  try {
    const { tenantId } = req.user; 
    
    // const cacheKey2 = `mealPlan:${tenantId}`;
    // await redisClient.del(cacheKey2);
    // console.log("Deleting the cache of this mealPlantenant: ",tenantId)

    const { id } = req.params; // Extract the meal plan ID from request params
    console.log("id:",id);
    const MealPlan = req.dbConnection.model("MealPlan", require("../../models/stateSpecific/MealPlan").schema);
    const deletedMealPlan = await MealPlan.findOneAndDelete({ _id: id, tenantId });
    // Find and delete the meal plan
    // const deletedMealPlan = await MealPlan.findByIdAndDelete(id);

    if (!deletedMealPlan) {
      return res.status(404).json({
        success: false,
        message: 'Meal Plan not found',
      });
    }

    // If deletion is successful
    res.status(200).json({
      success: true,
      message: 'Meal Plan deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting meal plan:', error);

    res.status(500).json({
      success: false,
      message: 'Server error while deleting meal plan',
      error: error.message,
    });
  }
};


// Testing done working
const getOptOutReports = async (req, res) => {
  try {
      const cacheKey = `mealOptOuts:${req.user.tenantId}`;
      // Check Redis cache first
    //   const cachedData = await redisClient.get(cacheKey);
    //   if (cachedData) {
    //     console.log("Cache Hit: Returning Cached Data");
    //     return res.status(200).json({ data: JSON.parse(cachedData), cached: true });
    //   }
    //   console.log("Cache Miss: Fetching from MongoDB");


      const MealOptOut = req.dbConnection.model("MealOptOut", MealOptOutSchema);
      const User = req.dbConnection.model("User", UserSchema);
      const optOuts = await MealOptOut.find({ tenantId: req.user.tenantId })
          .populate('customer', 'name email contact')  // Populate customer details
          .sort({ date: -1 });  // Sort by most recent opt-outs

      if (optOuts.length === 0) {
          return res.status(404).json({ message: 'No opt-outs found' });
      }

      // Store data in Redis for future requests (cache for 10 minutes)
    //   await redisClient.setEx(cacheKey, 600, JSON.stringify(optOuts));

      return res.status(200).json(optOuts);
  } catch (error) {
      console.error(error);
      return res.status(500).json({ message: 'Server error' });
  }
};

//testing left
const deleteOptOutById = async (req, res) => {
  try {
    
      const { MealOptOut } = req.models; // Access the model dynamically
      const { id } = req.body;  // Get opt-out record ID from request body
      const tenantId = req.user.tenantId; // Get tenantId from req.user

      if (!tenantId) {
          return res.status(400).json({ message: 'Tenant ID is required' });
      }

    //   const cacheKey = `mealOptOuts:${tenantId}`;
    //   await redisClient.del(cacheKey);
    //   console.log(`Deleted cache for tenant: ${tenantId}`);

      // Ensure tenantId and id are valid ObjectIds
      const mongoose = require("mongoose");
      const tenantIdObject = new mongoose.Types.ObjectId(tenantId);
      const optOutIdObject = new mongoose.Types.ObjectId(id);

      // Find and delete the record that matches both `id` and `tenantId`
      const optOutRecord = await MealOptOut.findOneAndDelete({ _id: optOutIdObject, tenantId: tenantIdObject });

      if (!optOutRecord) {
          return res.status(404).json({ message: 'Opt-out record not found or does not belong to your tenant' });
      }

      return res.status(200).json({ message: 'Opt-out record deleted successfully' });
  } catch (error) {
      console.error(error);
      return res.status(500).json({ message: 'Server error' });
  }
};


const getAllUsersWithMealPref = async (req, res) => {
    try {
        console.log("getAllUsersWithMealPref middleware invoked");

        const { User, MealPref, Credit } = req.models;
        const tenantId = req.user.tenantId;
        console.log("Tenant ID:", tenantId);

        if (!tenantId) {
            return res.status(400).json({
                success: false,
                message: "Tenant ID is required.",
            });
        }

        // 1️⃣ Get all users of the tenant (excluding delivery role)
        const users = await User.find({
            tenantId,
            role: { $ne: "delivery" }
        }).select("_id name contact fcmToken");

        if (!users.length) {
            return res.status(200).json({
                success: true,
                message: "No users found for this tenant.",
                data: [],
            });
        }

        // 2️⃣ Get users with available credits OR INR balance
        const userIds = users.map(u => u._id);

        const usersWithCredits = await Credit.find({
            tenantId,
            user: { $in: userIds },
            $or: [
                { availableCredits: { $gt: 0 } },
                { inrBalance: { $gt: 0 } }
            ]
        }).select("user");

        if (!usersWithCredits.length) {
            return res.status(200).json({
                success: true,
                message: "No users with available credits found for this tenant.",
                data: [],
            });
        }

        // 3️⃣ Filter users who have credits
        const userIdsWithCredits = usersWithCredits.map(c => c.user.toString());

        const filteredUsers = users.filter(user =>
            userIdsWithCredits.includes(user._id.toString())
        );

        // 4️⃣ Fetch ALL meal preference documents for these users
        const mealPrefs = await MealPref.find({
            userId: { $in: filteredUsers.map(u => u._id) },
            tenantId
        }).select("_id userId mealPref createdAt");

        // 5️⃣ Build map → MERGE meals instead of overwrite
        const mealPrefMap = {};

        mealPrefs.forEach(pref => {
            const userId = pref.userId.toString();

            if (!mealPrefMap[userId]) {
                mealPrefMap[userId] = {
                    mealPrefId: pref._id.toString(), // keep latest or first
                    meals: []
                };
            }

            mealPrefMap[userId].meals.push(...(pref.mealPref || []));
        });

        // 6️⃣ Remove duplicate meals per user
        Object.keys(mealPrefMap).forEach(userId => {
            mealPrefMap[userId].meals = [
                ...new Set(mealPrefMap[userId].meals)
            ];
        });

        // 7️⃣ Merge user info + preferences
        const result = filteredUsers.map(user => {
            const prefData = mealPrefMap[user._id.toString()] || {};

            return {
                id: user._id.toString(),
                customerName: user.name,
                customerContact: user.contact || "",
                fcmToken: user.fcmToken || null,
                mealPrefId: prefData.mealPrefId || null,
                preferredMeals: prefData.meals || []
            };
        });

        console.log("Fetched users with meal preferences and credits:", result);

        return res.status(200).json({
            success: true,
            message: "Users with meal preferences and available credits fetched successfully.",
            data: result,
        });

    } catch (error) {
        console.error("Error fetching users with meal preferences:", error);
        return res.status(500).json({
            success: false,
            message: "An error occurred while fetching users and preferences.",
        });
    }
};

const deductCreditsAndNotify = async (req, res) => {
    try {
        console.log("deductCreditsAndNotify invoked");

        const { Credit, User, MealPref } = req.models;
        const { userId, mealPrefId } = req.body;

        const tenantId = req.user.tenantId;

        if (!userId || !tenantId) {
            return res.status(400).json({
                success: false,
                message: "User ID and Tenant ID are required."
            });
        }

        // 1️⃣ Get user
        const user = await User.findOne({ _id: userId, tenantId });
        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        // 2️⃣ Get meal preference and extract prices
        let totalAmount = 0;
        let mealNames = [];
        
        if (mealPrefId) {
            const mealPrefDoc = await MealPref.findOne({ 
                _id: mealPrefId, 
                userId: userId, 
                tenantId 
            });

            if (!mealPrefDoc) {
                return res.status(404).json({
                    success: false,
                    message: "Meal preference not found."
                });
            }

            console.log("mealPrefDoc:", mealPrefDoc);

            // 3️⃣ Extract prices from displayName strings
            // Format: "Chicken (Lunch) - ₹170"
            const mealPreferences = mealPrefDoc.mealPref || [];
            
            if (mealPreferences.length > 0) {
                mealPreferences.forEach(mealString => {
                    // Extract meal name and price using regex
                    const priceMatch = mealString.match(/₹(\d+)/);
                    const nameMatch = mealString.split(' - ')[0]; // Get "Chicken (Lunch)" part
                    
                    if (priceMatch && priceMatch[1]) {
                        const price = parseInt(priceMatch[1]);
                        totalAmount += price;
                        mealNames.push(nameMatch || mealString);
                        console.log(`Extracted: ${nameMatch} - ₹${price}`);
                    }
                });
            }

            console.log(`Total amount calculated: ₹${totalAmount} for meals: ${mealNames.join(', ')}`);
        }

        // If no meals found or totalAmount is 0, return error
        if (totalAmount === 0) {
            return res.status(400).json({
                success: false,
                message: "Could not calculate meal price. Please try again."
            });
        }

        const amountToDeduct = totalAmount;

        // 4️⃣ Get credits document
        const creditDoc = await Credit.findOne({ user: userId, tenantId });
        if (!creditDoc) {
            return res.status(404).json({
                success: false,
                message: "Credits not found for this user."
            });
        }

        // 5️⃣ Check if sufficient INR balance exists
        if (creditDoc.inrBalance < amountToDeduct) {
            return res.status(400).json({
                success: false,
                message: `Insufficient INR balance. Current balance: ₹${creditDoc.inrBalance}, Required: ₹${amountToDeduct}`
            });
        }

        // 6️⃣ Deduct INR balance
        creditDoc.inrBalance -= amountToDeduct;
        await creditDoc.save();

        console.log(`INR balance updated for ${user.name}: ₹${creditDoc.inrBalance} remaining. Deducted: ₹${amountToDeduct}`);

        // 7️⃣ Delete meal preference document
        if (mealPrefId) {
            const deletedPref = await MealPref.deleteOne({ 
                _id: mealPrefId, 
                userId: userId, 
                tenantId 
            });
            
            if (deletedPref.deletedCount > 0) {
                console.log(`✅ MealPref ${mealPrefId} deleted for user ${user.name}`);
            } else {
                console.warn(`⚠ MealPref ${mealPrefId} not found or already deleted`);
            }
        }

        // 8️⃣ Prepare notification
        const pushToken = user.fcmToken;
        const messageTitle = "Thank you for today's meal!";
        const mealText = mealNames.length > 0 ? mealNames.join(', ') : 'your meal';
        const messageBody = `₹${amountToDeduct} deducted for ${mealText}. Remaining balance: ₹${creditDoc.inrBalance}`;

        if (pushToken) {
            if (pushToken.startsWith('ExponentPushToken')) {
                if (!Expo.isExpoPushToken(pushToken)) {
                    console.warn(`Invalid Expo push token for user ${user.name}`);
                } else {
                    const expoMessage = [{
                        to: pushToken,
                        sound: 'default',
                        title: messageTitle,
                        body: messageBody,
                        data: { userId, tenantId, amountDeducted: amountToDeduct }
                    }];
                    try {
                        const tickets = await expo.sendPushNotificationsAsync(expoMessage);
                        console.log("Expo notification sent:", tickets);
                    } catch (expoError) {
                        console.error("Expo notification error:", expoError);
                    }
                }
            } else {
                const fcmMessage = {
                    notification: {
                        title: messageTitle,
                        body: messageBody
                    },
                    data: { 
                        userId: userId.toString(), 
                        tenantId: tenantId.toString(),
                        amountDeducted: amountToDeduct.toString()
                    },
                    token: pushToken
                };
                try {
                    const fcmResponse = await admin.messaging().send(fcmMessage);
                    console.log("FCM notification sent:", fcmResponse);
                } catch (fcmError) {
                    console.error("FCM notification error:", fcmError);
                }
            }
        } else {
            console.warn(`User ${user.name} does not have a push token.`);
        }

        return res.status(200).json({
            success: true,
            message: "INR balance deducted, meal preference deleted, and notification sent.",
            remainingBalance: creditDoc.inrBalance,
            deductedAmount: amountToDeduct,
            meals: mealNames
        });

    } catch (error) {
        console.error("Error in deductCreditsAndNotify:", error);
        return res.status(500).json({
            success: false,
            message: "An error occurred while deducting balance and sending notification."
        });
    }
};


// const selfMark = async (req, res) => {
//      try {
//      console.log("deductCreditsAndNotify invoked (Manual Admin Flow)");

//      // 🆕 Removed MealPref from models as it's no longer used for deduction
//      const { Credit, User, Delivery } = req.models;
    
//      // 🆕 Expecting amount and mealName directly from the frontend
//      const { userId, amountToDeduct, mealName } = req.body;

//      const tenantId = req.user.tenantId;

//       if (!userId || !tenantId) {
//          return res.status(400).json({
//              success: false,
//              message: "User ID and Tenant ID are required."
//          });
//       }

//          // 1️⃣ Get user
//      const user = await User.findOne({ _id: userId, tenantId });
//          if (!user) {
//              return res.status(404).json({
//                  success: false,
//                  message: "User not found."
//              });
//          }
        
//          // 2️⃣ Validate Compulsory INR Price
//         let amount = Number(amountToDeduct);
//         let mealsForNotification = mealName ? [mealName] : ['A meal'];

//          if (isNaN(amount) || amount <= 0) {
//              return res.status(400).json({
//                  success: false,
//                  message: "A valid INR price is compulsory for deduction."
//              });
//          }

//          // 3️⃣ Get credits document
//          const creditDoc = await Credit.findOne({ user: userId, tenantId });
//          if (!creditDoc) {
//              return res.status(404).json({
//                  success: false,
//                  message: "Credits not found for this user."
//              });
//          }

//      // 4️⃣ Check if sufficient INR balance exists
//      if (creditDoc.inrBalance < amount) {
//          return res.status(400).json({
//              success: false,
//              message: `Insufficient INR balance. Current balance: ₹${creditDoc.inrBalance}, Required: ₹${amount}`
//          });
//      }
    
//      const today = new Date().toISOString().split("T")[0];

//     const newDelivery = new Delivery({
//         customer: userId,
//         deliveryPerson: req.user.id,  //using the admin id who is marking this
//         status:"Delivered",
//         date: today,
//         tenantId,
//         mealOrder: [{
//           _id: new mongoose.Types.ObjectId(),
//           mealName: mealName,
//           createdAt: new Date(),
//         }],
//         price: Number(amountToDeduct), // Save price but DON'T deduct yet
//       });

//       const saved = await newDelivery.save();


//      // 5️⃣ Deduct INR balance
//      creditDoc.inrBalance -= amount;
//      await creditDoc.save();
//      console.log(`INR balance updated for ${user.name}: ₹${creditDoc.inrBalance} remaining. Deducted: ₹${amount}`);

//      // 6️⃣ Prepare notification (Using the provided mealName and amount)
//      const pushToken = user.fcmToken;
//      const messageTitle = "Thank you for today's meal!";
    
//      // Use the single meal name for the notification body
//      const mealText = mealsForNotification.join(', ');
//      const messageBody = `₹${amount} deducted for ${mealText}. Remaining balance: ₹${creditDoc.inrBalance}`;

//         if (pushToken) {
//            // ... (FCM/Expo notification logic remains the same, using amount) ...
//         } else {
//              console.warn(`User ${user.name} does not have a push token.`);
//         }

//      return res.status(200).json({
//          success: true,
//          // 🆕 Updated message to reflect the new flow
//          message: "INR balance deducted and notification sent.", 
//          remainingBalance: creditDoc.inrBalance,
//          deductedAmount: amount,
//          meals: mealsForNotification
//      });

//      } catch (error) {
//      console.error("Error in deductCreditsAndNotify:", error);
//      return res.status(500).json({
//       success: false,
//       message: "An error occurred while deducting balance and sending notification."
//      });
//      }
// };

const selfMark = async (req, res) => {
  try {
    console.log("selfMark invoked - Manual Admin Flow");

    const { Credit, User, Delivery, MealPref } = req.models; // Added MealPref back

    // Expecting amount, mealName (optional), and mealPref (optional) from frontend
    const { userId, amountToDeduct, mealName, mealPref, mealPrefId } = req.body;
    const tenantId = req.user.tenantId;

    console.log("Request Body:", req.body);

    // 1. Validate required fields
    if (!userId || !tenantId) {
      return res.status(400).json({
        success: false,
        message: "User ID and Tenant ID are required.",
      });
    }

    // 2. Get user
    const user = await User.findOne({ _id: userId, tenantId });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    // 3. Validate amount
    let amount = Number(amountToDeduct);
    if (isNaN(amount) || amount <= 0) {
      return res.status(400).json({
        success: false,
        message: "A valid INR price is compulsory for deduction.",
      });
    }

    // 4. Get credits document
    const creditDoc = await Credit.findOne({ user: userId, tenantId });
    if (!creditDoc) {
      return res.status(404).json({
        success: false,
        message: "Credits not found for this user.",
      });
    }

    // 5. Check if sufficient INR balance exists
    if (creditDoc.inrBalance < amount) {
      return res.status(400).json({
        success: false,
        message: `Insufficient INR balance. Current balance: ${creditDoc.inrBalance}, Required: ${amount}`,
      });
    }

    // 6. Prepare meal order array for delivery
    let mealOrderArray = [];
    let mealsForNotification = [];

    // Handle custom meal
    if (mealName && mealName.trim() !== "") {
      mealOrderArray.push({
        _id: new mongoose.Types.ObjectId(),
        mealName: mealName,
        createdAt: new Date(),
      });
      mealsForNotification.push(mealName);
    }

    // Handle preferred meals - Remove from MealPref collection
    if (mealPref && Array.isArray(mealPref) && mealPref.length > 0) {
      console.log(`Processing ${mealPref.length} preferred meals for removal`);
      
      // Add preferred meals to delivery order
      mealPref.forEach((meal) => {
        mealOrderArray.push({
          _id: meal._id || new mongoose.Types.ObjectId(),
          mealName: meal.mealName,
          createdAt: meal.createdAt || new Date(),
        });
        mealsForNotification.push(meal.mealName);
      });

      // Remove these meals from user's MealPref document
      if (mealPrefId) {
        try {
          const mealPrefDoc = await MealPref.findOne({
            _id: mealPrefId,
            userId: userId,
            tenantId: tenantId,
          });

          if (mealPrefDoc) {
            console.log("Found MealPref document:", mealPrefDoc._id);
            console.log("Before removal - Total meals:", mealPrefDoc.mealPref.length);

            // Get the IDs of meals to remove
            const mealIdsToRemove = mealPref.map((meal) => meal._id.toString());
            console.log("Meal IDs to remove:", mealIdsToRemove);

            // Filter out the meals that match the IDs
            const updatedMealPref = mealPrefDoc.mealPref.filter((existingMeal) => {
              const existingMealId = existingMeal._id.toString();
              return !mealIdsToRemove.includes(existingMealId);
            });

            console.log("After removal - Remaining meals:", updatedMealPref.length);

            // If no meals left, delete the entire document
            if (updatedMealPref.length === 0) {
              await MealPref.deleteOne({ _id: mealPrefId, userId, tenantId });
              console.log(`MealPref document ${mealPrefId} deleted (no meals remaining)`);
            } else {
              // Update the document with remaining meals
              mealPrefDoc.mealPref = updatedMealPref;
              await mealPrefDoc.save();
              console.log(`MealPref document ${mealPrefId} updated with ${updatedMealPref.length} remaining meals`);
            }
          } else {
            console.warn(`MealPref document ${mealPrefId} not found`);
          }
        } catch (prefError) {
          console.error("Error removing meals from MealPref:", prefError);
          // Don't fail the entire operation, just log the error
        }
      }
    }

    // 7. Create delivery record
    const today = new Date().toISOString().split("T")[0];
    const newDelivery = new Delivery({
      customer: userId,
      deliveryPerson: req.user._id, // Admin who is marking this
      status: "Delivered",
      date: today,
      tenantId,
      mealOrder: mealOrderArray,
      price: Number(amountToDeduct),
      collectionStatus: "Not Collected", // Default collection status
    });

    const saved = await newDelivery.save();
    console.log("Delivery record created:", saved._id);

    // 8. Deduct INR balance
    creditDoc.inrBalance -= amount;
    await creditDoc.save();
    console.log(`INR balance updated for ${user.name}: ${creditDoc.inrBalance} remaining. Deducted: ${amount}`);

    // 9. Send notification
    const pushToken = user.fcmToken;
    const messageTitle = "Thank you for today's meal!";
    const mealText = mealsForNotification.join(", ") || "your meal";
    const messageBody = `₹${amount} deducted for ${mealText}. Remaining balance: ₹${creditDoc.inrBalance}`;

    if (pushToken) {
      if (pushToken.startsWith("ExponentPushToken")) {
        // Expo push notification
        if (!Expo.isExpoPushToken(pushToken)) {
          console.warn(`Invalid Expo push token for user ${user.name}`);
        } else {
          const expoMessage = {
            to: pushToken,
            sound: "default",
            title: messageTitle,
            body: messageBody,
            data: {
              userId: userId.toString(),
              tenantId: tenantId.toString(),
              amountDeducted: amount.toString(),
            },
          };
          try {
            const tickets = await expo.sendPushNotificationsAsync([expoMessage]);
            console.log("Expo notification sent:", tickets);
          } catch (expoError) {
            console.error("Expo notification error:", expoError);
          }
        }
      } else {
        // FCM push notification
        const fcmMessage = {
          notification: {
            title: messageTitle,
            body: messageBody,
          },
          data: {
            userId: userId.toString(),
            tenantId: tenantId.toString(),
            amountDeducted: amount.toString(),
          },
          token: pushToken,
        };
        try {
          const fcmResponse = await admin.messaging().send(fcmMessage);
          console.log("FCM notification sent:", fcmResponse);
        } catch (fcmError) {
          console.error("FCM notification error:", fcmError);
        }
      }
    } else {
      console.warn(`User ${user.name} does not have a push token.`);
    }

    // 10. Return success response
    return res.status(200).json({
      success: true,
      message: "Meal delivered successfully. INR balance deducted and notification sent.",
      remainingBalance: creditDoc.inrBalance,
      deductedAmount: amount,
      meals: mealsForNotification,
      deliveryId: saved._id,
      mealsRemoved: mealPref ? mealPref.length : 0,
    });
  } catch (error) {
    console.error("Error in selfMark:", error);
    return res.status(500).json({
      success: false,
      message: "An error occurred while processing the delivery.",
      error: error.message,
    });
  }
};



const sendMealReminderNotification = async (req, res) => {
    try {
        console.log("sendMealReminderNotification invoked");

        const { User } = req.models;
        const { userId } = req.body;
        const tenantId = req.user.tenantId;

        if (!userId || !tenantId) {
            return res.status(400).json({
                success: false,
                message: "User ID and Tenant ID are required."
            });
        }

        // 1️⃣ Get user
        const user = await User.findOne({ _id: userId, tenantId });
        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        // 2️⃣ Prepare notification content
        const pushToken = user.fcmToken;
        const messageTitle = "Choose Today's Meal";
        const messageBody = "Don't forget to select your meal preference from today's menu!";

        if (!pushToken) {
            console.warn(`User ${user.name} does not have a push token.`);
            return res.status(400).json({
                success: false,
                message: "User does not have a notification token."
            });
        }

        // 3️⃣ Send notification based on token type
        if (pushToken.startsWith('ExponentPushToken')) {
            // Expo push notification
            if (!Expo.isExpoPushToken(pushToken)) {
                console.warn(`Invalid Expo push token for user ${user.name}`);
                return res.status(400).json({
                    success: false,
                    message: "Invalid Expo push token."
                });
            }

            const expoMessage = [{
                to: pushToken,
                sound: 'default',
                title: messageTitle,
                body: messageBody,
                data: { 
                    userId: userId.toString(), 
                    tenantId: tenantId.toString(),
                    type: 'meal_reminder'
                }
            }];

            try {
                const tickets = await expo.sendPushNotificationsAsync(expoMessage);
                console.log("Expo meal reminder notification sent:", tickets);
            } catch (expoError) {
                console.error("Expo notification error:", expoError);
                return res.status(500).json({
                    success: false,
                    message: "Failed to send Expo notification."
                });
            }
        } else {
            // FCM push notification
            const fcmMessage = {
                notification: {
                    title: messageTitle,
                    body: messageBody
                },
                data: { 
                    userId: userId.toString(), 
                    tenantId: tenantId.toString(),
                    type: 'meal_reminder'
                },
                token: pushToken
            };

            try {
                const fcmResponse = await admin.messaging().send(fcmMessage);
                console.log("FCM meal reminder notification sent:", fcmResponse);
            } catch (fcmError) {
                console.error("FCM notification error:", fcmError);
                return res.status(500).json({
                    success: false,
                    message: "Failed to send FCM notification."
                });
            }
        }

        return res.status(200).json({
            success: true,
            message: "Meal reminder notification sent successfully.",
            user: user.name
        });

    } catch (error) {
        console.error("Error in sendMealReminderNotification:", error);
        return res.status(500).json({
            success: false,
            message: "An error occurred while sending meal reminder notification."
        });
    }
};


const deleteMealPref = async (req, res) => {
    try {
        console.log("deleteMealPref invoked");

        const { MealPref } = req.models; 
        const { mealPrefId, userId } = req.body; 
        const tenantId = req.user.tenantId;
        console.log("Tenant ID:", tenantId, "User ID:", userId, "MealPref ID:", mealPrefId);
        // 1️⃣ Validate inputs
        if (!mealPrefId || !userId || !tenantId) {
            return res.status(400).json({
                success: false,
                message: "MealPref ID, User ID, and Tenant ID are required."
            });
        }

        // 2️⃣ Ensure valid ObjectId
        if (!mongoose.Types.ObjectId.isValid(mealPrefId) || 
            !mongoose.Types.ObjectId.isValid(userId) || 
            !mongoose.Types.ObjectId.isValid(tenantId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid ID format provided."
            });
        }

        // 3️⃣ Delete meal preference
        const deletedPref = await MealPref.deleteOne({
            _id: new mongoose.Types.ObjectId(mealPrefId),
            userId: new mongoose.Types.ObjectId(userId),
            tenantId: new mongoose.Types.ObjectId(tenantId)
        });

        if (deletedPref.deletedCount > 0) {
            console.log(`✅ MealPref ${mealPrefId} deleted successfully.`);
            return res.status(200).json({
                success: true,
                message: "Meal preference deleted successfully."
            });
        } else {
            console.warn(`⚠ MealPref ${mealPrefId} not found.`);
            return res.status(404).json({
                success: false,
                message: "Meal preference not found."
            });
        }

    } catch (error) {
        console.error("Error in deleteMealPref:", error);
        return res.status(500).json({
            success: false,
            message: "An error occurred while deleting the meal preference."
        });
    }
};

module.exports = { selfMark,getAllMealPlansAddCustomer,deleteMealPref,sendMealReminderNotification,deductCreditsAndNotify,getAllUsersWithMealPref,mealPlan,mealPlanEdit,getAllMealPlans,deleteMealPlan,getOptOutReports,deleteOptOutById};

