
const jwt = require("jsonwebtoken");
const bcrpyt = require("bcrypt");
// const MealPlan = require("../models/MealPlan")
const mealPlanSchema = require("../../models/stateSpecific/MealPlan");
const MealOptOutSchema = require("../../models/stateSpecific/MealOptOut");
const UserSchema = require("../../models/stateSpecific/User");
const redisClient = require("../../config/redisClient")
const mongoose = require('mongoose');
const admin = require('../../index');

const { Expo } = require('expo-server-sdk');
require('dotenv').config();
const expo = new Expo({ accessToken: process.env.EXPO_ACCESS_TOKEN });


const mealPlan = async (req, res) => {
  const {tenantId} =req.user;
  const stateName = req.header("stateName");
  const { name, type, description, credits, price, validity, planType } = req.body;
  console.log("req.body:", req.body);
  

  const cacheKey = `dashboard:${tenantId}`;
  if(cacheKey){
      await redisClient.del(cacheKey);
      console.log(`Deleted cache for dashboard tenant: ${tenantId}`);
  }

  const cacheKey2 = `mealPlan:${tenantId}`;
  await redisClient.del(cacheKey2);
  console.log("Deleting the cache of this mealPlantenant: ",tenantId)

  const cacheKey3 = `tenants:${stateName}`;
  await redisClient.del(cacheKey3);
  console.log("Deleting the cache of this tenants so that customerr can get the new explore: ",tenantId)

  

  try {
      // if (!name || !description || !credits || !price || !validity || !planType) {
      //   console.log("All fields are required");
      //     return res.status(400).json({ message: "All fields are required" });
      // }

      if (!name || !description || credits === undefined || price === undefined || validity === undefined || !planType) {
        return res.status(400).json({ message: "All fields are required" });
      }

      // ✅ Ensure we are using the tenant's database connection
      if (!req.dbConnection) {
          return res.status(500).json({ message: "Database connection not found" });
      }

      // ✅ Import only the schema (not the model)
      const MealPlanSchema = require("../../models/stateSpecific/MealPlan");
      // const UserSchema = require("../../models/stateSpecific/User");

      // ✅ Attach schema to the tenant DB connection (ensures no model registration in superadmin-db)
      const MealPlan = req.dbConnection.model("MealPlan", MealPlanSchema);
      // const User = req.dbConnection.model("User", UserSchema);

      const newMealPlan = new MealPlan({
          tenantId,
          name,
          type,
          description,
          credits,
          price,
          validity,
          planType,
      });

      console.log("Saving meal plan to:", req.dbConnection.name);
      await newMealPlan.save();

      return res.status(201).json({
          success:true,
          message: "Meal Plan created successfully",
          mealPlan: newMealPlan,
      });
  } catch (error) {
      console.error(error);
      return res.status(500).json({ message: "Server Error" });
  }
};

const mealPlanEdit = async (req, res) => {
  const { tenantId } = req.user;
  const stateName = req.header("stateName");
  const { id } = req.params;
  const { name, type, description, credits, price, validity, planType } = req.body;
  console.log("Editing meal plan with ID:", id);

  const cacheKey = `dashboard:${tenantId}`;
  if (cacheKey) {
      await redisClient.del(cacheKey);
      console.log(`Deleted cache for dashboard tenant: ${tenantId}`);
  }

  const cacheKey2 = `mealPlan:${tenantId}`;
  await redisClient.del(cacheKey2);
  console.log("Deleting the cache of this mealPlan tenant: ", tenantId);

  const cacheKey3 = `tenants:${stateName}`;
  await redisClient.del(cacheKey3);
  console.log("Deleting the cache of this tenants so that customerr can get the new explore: ",tenantId)
  
  try {
      if (!name || !description || !credits || !validity || !planType) {
          return res.status(400).json({ message: "All fields are required" });
      }

      if (!req.dbConnection) {
          return res.status(500).json({ message: "Database connection not found" });
      }

      const MealPlanSchema = require("../../models/stateSpecific/MealPlan");
      const MealPlan = req.dbConnection.model("MealPlan", MealPlanSchema);

      const updatedMealPlan = await MealPlan.findByIdAndUpdate(id, {
          name,
          type,
          description,
          credits,
          price,
          validity,
          planType,
      }, { new: true }); // Return the updated document

      if (!updatedMealPlan) {
          return res.status(404).json({ message: "Meal Plan not found" });
      }

      return res.status(200).json({
          success: true,
          message: "Meal Plan updated successfully",
          mealPlan: updatedMealPlan,
      });
  } catch (error) {
      console.error(error);
      return res.status(500).json({ message: "Server Error" });
  }
};


const getAllMealPlans = async (req, res) => {
  try {
    const { tenantId } = req.user; 
    const MealPlan = req.dbConnection.model("MealPlan", mealPlanSchema);
    const mealPlans = await MealPlan.find({ tenantId });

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
    
    const cacheKey2 = `mealPlan:${tenantId}`;
    await redisClient.del(cacheKey2);
    console.log("Deleting the cache of this mealPlantenant: ",tenantId)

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
      const cachedData = await redisClient.get(cacheKey);
      if (cachedData) {
        console.log("Cache Hit: Returning Cached Data");
        return res.status(200).json({ data: JSON.parse(cachedData), cached: true });
      }
      console.log("Cache Miss: Fetching from MongoDB");


      const MealOptOut = req.dbConnection.model("MealOptOut", MealOptOutSchema);
      const User = req.dbConnection.model("User", UserSchema);
      const optOuts = await MealOptOut.find({ tenantId: req.user.tenantId })
          .populate('customer', 'name email contact')  // Populate customer details
          .sort({ date: -1 });  // Sort by most recent opt-outs

      if (optOuts.length === 0) {
          return res.status(404).json({ message: 'No opt-outs found' });
      }

      // Store data in Redis for future requests (cache for 10 minutes)
      await redisClient.setEx(cacheKey, 600, JSON.stringify(optOuts));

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

      const cacheKey = `mealOptOuts:${tenantId}`;
      await redisClient.del(cacheKey);
      console.log(`Deleted cache for tenant: ${tenantId}`);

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



// const getAllUsersWithMealPref = async (req, res) => {
//     try {
//         console.log("getAllUsersWithMealPref middleware invoked");

//         const { User, MealPref } = req.models;
//         const tenantId = req.user.tenantId;
//         console.log("Tenant ID:", tenantId);

//         if (!tenantId) {
//             return res.status(400).json({
//                 success: false,
//                 message: "Tenant ID is required.",
//             });
//         }

//         // 1️⃣ Get all users of the tenant (excluding delivery role)
//         const users = await User.find({
//             tenantId: tenantId,
//             role: { $ne: "delivery" }
//         }).select("_id name contact");
//         console.log("Fetched users:", users);

//         if (!users.length) {
//             return res.status(200).json({
//                 success: true,
//                 message: "No users found for this tenant.",
//                 data: [],
//             });
//         }

//         // 2️⃣ Get all meal preferences for these users
//         const userIds = users.map(u => u._id);
//         const mealPrefs = await MealPref.find({
//             userId: { $in: userIds },
//             tenantId: tenantId
//         }).select("_id userId mealPref");

//         // 3️⃣ Convert mealPrefs into a map with id + mealPref
//         const mealPrefMap = {};
//         mealPrefs.forEach(pref => {
//             mealPrefMap[pref.userId.toString()] = {
//                 mealPrefId: pref._id.toString(),
//                 meals: pref.mealPref || []
//             };
//         });

//         // 4️⃣ Merge user info + preferences
//         const result = users.map(user => ({
//             id: user._id.toString(),
//             customerName: user.name,
//             customerContact: user.contact || "",
//             mealPrefId: mealPrefMap[user._id.toString()]?.mealPrefId || null,
//             preferredMeals: mealPrefMap[user._id.toString()]?.meals || []
//         }));

//         console.log("Fetched users with meal preferences:", result);

//         return res.status(200).json({
//             success: true,
//             message: "Users with meal preferences fetched successfully.",
//             data: result,
//         });

//     } catch (error) {
//         console.error("Error fetching users with meal preferences:", error);
//         return res.status(500).json({
//             success: false,
//             message: "An error occurred while fetching users and preferences.",
//         });
//     }
// };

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
            tenantId: tenantId,
            role: { $ne: "delivery" }
        }).select("_id name contact fcmToken");
        console.log("Fetched users:", users);

        if (!users.length) {
            return res.status(200).json({
                success: true,
                message: "No users found for this tenant.",
                data: [],
            });
        }

        // 2️⃣ Get users with at least 1 available credit
        const userIds = users.map(u => u._id);
        const usersWithCredits = await Credit.find({
            tenantId: tenantId,
            user: { $in: userIds },
            availableCredits: { $gt: 0 } // Only users with more than 0 credits
        }).select("user");
        
        console.log("Users with credits:", usersWithCredits);

        if (!usersWithCredits.length) {
            return res.status(200).json({
                success: true,
                message: "No users with available credits found for this tenant.",
                data: [],
            });
        }

        // 3️⃣ Filter users to only those with credits
        const userIdsWithCredits = usersWithCredits.map(credit => credit.user.toString());
        const filteredUsers = users.filter(user => 
            userIdsWithCredits.includes(user._id.toString())
        );

        // 4️⃣ Get meal preferences for filtered users
        const mealPrefs = await MealPref.find({
            userId: { $in: filteredUsers.map(u => u._id) },
            tenantId: tenantId
        }).select("_id userId mealPref");

        // 5️⃣ Convert mealPrefs into a map with id + mealPref
        const mealPrefMap = {};
        mealPrefs.forEach(pref => {
            mealPrefMap[pref.userId.toString()] = {
                mealPrefId: pref._id.toString(),
                meals: pref.mealPref || []
            };
        });

        // 6️⃣ Merge user info + preferences (only for users with credits)
        const result = filteredUsers.map(user => ({
            id: user._id.toString(),
            customerName: user.name,
            customerContact: user.contact || "",
            fcmToken: user.fcmToken || null,
            mealPrefId: mealPrefMap[user._id.toString()]?.mealPrefId || null,
            preferredMeals: mealPrefMap[user._id.toString()]?.meals || []
        }));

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

        const { Credit, User, MealPref } = req.models; // Added MealPref model
        const { userId, mealPrefId } = req.body; // mealPrefId from frontend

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

        // 2️⃣ Get credits
        const creditDoc = await Credit.findOne({ user: userId, tenantId });
        if (!creditDoc) {
            return res.status(404).json({
                success: false,
                message: "Credits not found for this user."
            });
        }

        if (creditDoc.availableCredits <= 0) {
            return res.status(400).json({
                success: false,
                message: "No available credits to deduct."
            });
        }

        // 3️⃣ Deduct credits
        creditDoc.availableCredits -= 1;
        creditDoc.usedCredits += 1;
        await creditDoc.save();

        console.log(`Credits updated for ${user.name}: ${creditDoc.availableCredits} remaining.`);

        // 4️⃣ If mealPrefId provided, delete that document
        if (mealPrefId) {
            const deletedPref = await MealPref.deleteOne({ _id: mealPrefId, userId: userId, tenantId });
            if (deletedPref.deletedCount > 0) {
                console.log(`✅ MealPref ${mealPrefId} deleted for user ${user.name}`);
            } else {
                console.warn(`⚠ MealPref ${mealPrefId} not found or already deleted`);
            }
        }

        // 5️⃣ Prepare notification
        const pushToken = user.fcmToken;
        const messageTitle = "Thank you for today's meal!";
        const messageBody = `We have deducted 1 credit. Remaining: ${creditDoc.availableCredits}`;

        if (pushToken) {
            if (pushToken.startsWith('ExponentPushToken')) {
                // Expo push
                if (!Expo.isExpoPushToken(pushToken)) {
                    console.warn(`Invalid Expo push token for user ${user.name}`);
                } else {
                    const expoMessage = [{
                        to: pushToken,
                        sound: 'default',
                        title: messageTitle,
                        body: messageBody,
                        data: { userId, tenantId }
                    }];
                    try {
                        const tickets = await expo.sendPushNotificationsAsync(expoMessage);
                        console.log("Expo notification sent:", tickets);
                    } catch (expoError) {
                        console.error("Expo notification error:", expoError);
                    }
                }
            } else {
                // FCM push
                const fcmMessage = {
                    notification: {
                        title: messageTitle,
                        body: messageBody
                    },
                    data: { userId: userId.toString(), tenantId: tenantId.toString() },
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
            message: "Credits deducted, meal preference deleted if provided, and notification sent.",
            remainingCredits: creditDoc.availableCredits
        });

    } catch (error) {
        console.error("Error in deductCreditsAndNotify:", error);
        return res.status(500).json({
            success: false,
            message: "An error occurred while deducting credits and sending notification."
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

module.exports = { deleteMealPref,sendMealReminderNotification,deductCreditsAndNotify,getAllUsersWithMealPref,mealPlan,mealPlanEdit,getAllMealPlans,deleteMealPlan,getOptOutReports,deleteOptOutById};

