const mongoose = require("mongoose");
const GuestUser = require("../../models/superAdmin/GuestUsers");
// const redisClient = require("../../config/redisClient")
const admin = require('../../index');
const { Expo } = require('expo-server-sdk');
require('dotenv').config();
const expo = new Expo({ accessToken: process.env.EXPO_ACCESS_TOKEN });
const {connectToStateDB} = require("../../config/database");


const getUserData = async (req, res) => {
    try {
        // Extract user ID and tenant ID from request
        const userId = req.user.id;
        const tenantId = req.user.tenantId;

        console.log("Fetching user data...");

        // Validate user ID and tenant ID
        if (!userId || !tenantId) {
            return res.status(400).json({
                success: false,
                message: "User ID and Tenant ID are required.",
            });
        }

        // Convert tenant ID into a Mongoose ObjectId
        if (!mongoose.Types.ObjectId.isValid(tenantId)) {
            console.error("Invalid Tenant ID format:", tenantId);
            return res.status(400).json({ success: false, message: "Invalid Tenant ID format." });
        }

        const tenantObjectId = new mongoose.Types.ObjectId(tenantId);

        // Get models dynamically
        const Credit = req.models.Credit;
        const User = req.models.User;
        const MealPlan = req.models.MealPlan;

        if (!Credit || !User || !MealPlan) {
            console.error("Missing models in req.models:", { Credit, User, MealPlan });
            return res.status(500).json({ success: false, message: "One or more required models are missing." });
        }

        // Find the credit details for the user within the tenant
        const creditDetails = await Credit.findOne({ user: userId, tenantId: tenantObjectId })
            .populate({
                path: "mealPlan",
                model: MealPlan,
                select: "name description price credits type allowances planType validity enablePointsSystem allowancePoints", // Added enablePointsSystem, allowancePoints
            })
            .populate({
                path: "user",
                model: User,
                select: "name email showTiffinModal contact",
            });

        // Debugging: Check if creditDetails exists
        if (!creditDetails) {
            console.warn(`No meal credits found for User ID: ${userId} in Tenant ID: ${tenantObjectId}`);
            return res.status(404).json({
                success: false,
                message: "No meal credits found for this user within the specified tenant.",
            });
        }

        // Build response data based on meal plan type
        let responseData = {
            user: {
                name: creditDetails.user.name,
                email: creditDetails.user.email,
                showTiffinModal: creditDetails.user.showTiffinModal,
                phoneNumber: creditDetails.user.contact,
            },
            mealPlan: null,
            credits: null,
            createdAt: creditDetails.createdAt,
        };

        // Handle meal plan data
        if (creditDetails.mealPlan) {
            const mealPlan = creditDetails.mealPlan;
            
            responseData.mealPlan = {
                name: mealPlan.name,
                description: mealPlan.description,
                price: mealPlan.price,
                type: mealPlan.type,
                planType: mealPlan.planType,
                validity: mealPlan.validity,
            };

            // Add plan-specific data
            if (mealPlan.type === 'Dine In') {
                // For Dine In plans: include allowances and creditBalances
                responseData.mealPlan.allowances = mealPlan.allowances || [];
                responseData.mealPlan.enablePointsSystem = mealPlan.enablePointsSystem !== undefined ? mealPlan.enablePointsSystem : true;
                responseData.mealPlan.allowancePoints = mealPlan.allowancePoints || [];
                
                responseData.credits = {
                    creditBalances: creditDetails.creditBalances || [],
                    usedCredits: creditDetails.usedCredits,
                    lowCreditThreshold: creditDetails.lowCreditThreshold,
                    available: 0, // Always 0 for Dine In plans
                    expiryDate: creditDetails.mealPlanExpiryDate,
                    validity: creditDetails.mealPlanValidity,
                    loyaltyPoints: creditDetails.loyaltyPoints || 0,
                };
            } else {
                // For Tiffin System and Custom Plans: include credits + allowances (selectedTiffinItems) for opt-out
                responseData.mealPlan.planCredits = mealPlan.credits;
                responseData.credits = {
                    available: creditDetails.availableCredits,
                    used: creditDetails.usedCredits,
                    inrBalance: creditDetails.inrBalance || 0,
                    lowCreditThreshold: creditDetails.lowCreditThreshold,
                    creditBalances: [], // Empty for regular plans
                    selectedTiffinItems: creditDetails.selectedTiffinItems || [], // Breakfast/Lunch/Dinner allowances for opt-out
                    expiryDate: creditDetails.mealPlanExpiryDate,
                    validity: creditDetails.mealPlanValidity,
                };
            }
        }

        // Send the response
        return res.status(200).json({
            success: true,
            data: responseData,
        });

    } catch (error) {
        console.error("Error fetching meal credits:", error);
        return res.status(500).json({
            success: false,
            message: "An error occurred while fetching meal credits. Please try again.",
        });
    }
};


const updateAddress = async (req, res) => {
    try {
        const { User } = req.models; // Dynamically fetch User model from req.models
        const userId = req.user.id;
        const tenantId = req.tenantId;
        const { newAddress } = req.body;

        if (!userId || !tenantId || !newAddress) {
            return res.status(400).json({
                success: false,
                message: "User ID, Tenant ID, and new address are required.",
            });
        }

        if (!mongoose.Types.ObjectId.isValid(userId) || !mongoose.Types.ObjectId.isValid(tenantId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid User ID or Tenant ID.",
            });
        }

        const userIdObject = new mongoose.Types.ObjectId(userId);
        const tenantIdObject = new mongoose.Types.ObjectId(tenantId);

        // Find and update the user's address within the specified tenant
        const updatedUser = await User.findOneAndUpdate(
            { _id: userIdObject, tenantId: tenantIdObject }, // Ensure user belongs to the tenant
            { address: newAddress },
            { new: true, runValidators: true }
        );

        if (!updatedUser) {
            return res.status(404).json({
                success: false,
                message: "User not found or does not belong to the specified tenant.",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Address updated successfully.",
            user: updatedUser,
        });
    } catch (error) {
        console.error("Error updating address:", error);
        return res.status(500).json({
            success: false,
            message: "An error occurred while updating the address. Please try again.",
        });
    }
};


const updateUserLocation = async (req, res) => {
    try {
        const { User } = req.models; // Dynamically fetch User model from req.models
        const userId = req.user.id;
        const tenantId = req.tenantId;
        const { latitude, longitude } = req.body;

        // Validate inputs
        if (!userId || !tenantId || latitude === undefined || longitude === undefined) {
            return res.status(400).json({
                success: false,
                message: "User ID, Tenant ID, latitude, and longitude are required.",
            });
        }

        if (!mongoose.Types.ObjectId.isValid(userId) || !mongoose.Types.ObjectId.isValid(tenantId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid User ID or Tenant ID.",
            });
        }

        const userIdObject = new mongoose.Types.ObjectId(userId);
        const tenantIdObject = new mongoose.Types.ObjectId(tenantId);

        // Find and update the user within the specified tenant
        const updatedUser = await User.findOneAndUpdate(
            { _id: userIdObject, tenantId: tenantIdObject }, // Ensure user belongs to the tenant
            { latitude, longitude },
            { new: true } // Return the updated document
        );

        if (!updatedUser) {
            return res.status(404).json({
                success: false,
                message: "User not found or does not belong to the specified tenant.",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Location updated successfully.",
            user: updatedUser,
        });
    } catch (error) {
        console.error("Error updating location:", error);
        return res.status(500).json({
            success: false,
            message: "An error occurred while updating the location. Please try again.",
        });
    }
};


const getUserMealPlan = async (req, res) => {
    try {
        // Extract tenantId and userId
        const {tenantId} = req.user;
        const userId = req.user.id;

        // Validate tenantId and userId
        if (!tenantId || !userId) {
            console.log("Tenant ID and User ID are required.");
            return res.status(400).json({ message: "Tenant ID and User ID are required." });
        }

        // Convert tenantId to Mongoose ObjectId
        const tenantObjectId = new mongoose.Types.ObjectId(tenantId);

        // Get models dynamically from req.models
        const { Credit, MealPlan } = req.models; // Use tenant-specific models

        // Find the credit document for the user under the correct tenant
        const credit = await Credit.findOne({ user: userId, tenantId: tenantObjectId }) // Added tenant filter
            .populate({
                path: "mealPlan",
                model: MealPlan,  // Ensure it populates using tenant-specific MealPlan model
                select: "name description price credits validity type"
            });

        if (!credit) {
            return res.status(404).json({ message: "No credit record found for this user." });
        }

        // Extract meal plan details
        const mealPlanDetails = credit.mealPlan;

        // Return response
        res.status(200).json({
            userId,
            mealPlan: mealPlanDetails || null,
            validity: credit.mealPlanValidity,
            mealPlanExpiryDate: credit.mealPlanExpiryDate,
            mealPlanType: credit.type,
            creditBalances: credit.creditBalances || 0,
        });
    } catch (error) {
        console.error("Error fetching user meal plan details:", error);
        res.status(500).json({ message: "Internal Server Error" });
    }
};



const Tenants = require("../../models/superAdmin/Tenants");

const getRazorpayKey = async (req, res) => {
    try {
      const { tenantId } = req.body;
      if (!tenantId) {
        return res.status(400).json({ success: false, message: "Tenant ID is required" });
      }
      res.status(200).json({ success: true, key: process.env.RAZORPAY_KEY_ID });
    } catch (error) {
      console.error("Error fetching Razorpay key:", error);
      res.status(500).json({ success: false, message: "Error fetching Razorpay key" });
    }
};
  



// const deleteGuestUserByEmail = async (req, res) => {
//   try {
//       const { email } = req.body; // assume email is sent in request body
//       console.log("Deleting guest user by email...",email);

//     if (!email) {
//       return res.status(400).json({ message: "Email is required" });
//     }

//     const deletedUser = await GuestUser.findOneAndDelete({ email: email });

//     if (!deletedUser) {
//       return res.status(404).json({ message: "Guest user not found" });
//     }

//     return res.status(200).json({ message: "Guest user deleted successfully", deletedUser });
//   } catch (error) {
//     console.error("Error deleting guest user:", error);
//     return res.status(500).json({ message: "Internal server error" });
//   }
// };



const deleteGuestUserByEmail = async (req, res) => {
  try {
    console.log("deleteGuestUserByEmail middleware invoked");
    const { email } = req.body;

    console.log("Deleting guest user by email...", email);

    if (!email) {
      return res.status(400).json({ message: "Email is required" });
    }

    // Find guest user first
    const guestUser = await GuestUser.findOne({ email: email });

    if (!guestUser) {
      return res.status(404).json({ message: "Guest user not found" });
    }

    // Delete guest user
    await GuestUser.findOneAndDelete({ email: email });
    console.log("Deleted from GuestUser");

    // If tenantId exists, delete from User model too
    if (guestUser.tenantId) {
        const { User } = req.models;
      // You already switched the DB connection in middleware at this point
      const deletedTenantUser = await User.findOneAndDelete({ email: email });

      //delete the delivery partners of admin
      console.log("Deleting cache delivery partners of admin...");
    //     const cacheKey0 = `userCreditDashboard:${guestUser.tenantId}`; // Unique key for caching
    //     if(cacheKey0){
    //        await redisClient.del(cacheKey0);
    //        console.log(`Deleted cache for tenant: ${guestUser.tenantId}`);
    //     }
    //    const cacheKey = `dashboard:${guestUser.tenantId}`; // Unique key for caching
    //    if(cacheKey){
    //        await redisClient.del(cacheKey);
    //        console.log(`Deleted cache for tenant: ${guestUser.tenantId}`);
    //    }

    //   const cacheKey2 = `deliveryUsers:${guestUser.tenantId}`; // Unique cache key for Redis
    //     if(cacheKey2){
    //         await redisClient.del(cacheKey2);
    //         console.log(`Deleted cache for tenant: ${guestUser.tenantId}`);
    //     }
    //   console.log("Deleted from User collection of tenant");

      if (!deletedTenantUser) {
        console.warn("User not found in tenant DB");
      }
    }

    return res.status(200).json({ message: "Guest user deleted successfully" });

  } catch (error) {
    console.error("Error deleting guest user:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};



// Function to send notification to admin
const sendNotificationToAdmin = async (tenantData, userDetails, mealPref) => {
    const { fcmToken, tenantName } = tenantData;
    
    const messageTitle = "New Meal Preference Order";
    const messageBody = `${userDetails.name || 'A user'} has placed a new meal preference order`;
    
    if (fcmToken) {
        if (fcmToken.startsWith('ExponentPushToken')) {
            // Expo push notification
            if (!Expo.isExpoPushToken(fcmToken)) {
                console.warn(`Invalid Expo push token for tenant ${tenantName}`);
            } else {
                const expoMessage = [{
                    to: fcmToken,
                    sound: 'default',
                    title: messageTitle,
                    body: messageBody,
                    data: { 
                        userId: userDetails.userId?.toString(),
                        tenantId: tenantData.tenantId?.toString(),
                        mealPref: JSON.stringify(mealPref),
                        type: 'meal_preference_order'
                    }
                }];
                
                try {
                    const tickets = await expo.sendPushNotificationsAsync(expoMessage);
                    console.log("Expo notification sent to admin:", tickets);
                } catch (expoError) {
                    console.error("Expo notification error:", expoError);
                }
            }
        } else {
            // FCM push notification
            const fcmMessage = {
                notification: {
                    title: messageTitle,
                    body: messageBody
                },
                data: { 
                    userId: userDetails.userId?.toString(),
                    tenantId: tenantData.tenantId?.toString(),
                    mealPref: JSON.stringify(mealPref),
                    type: 'meal_preference_order'
                },
                token: fcmToken
            };
            
            try {
                const fcmResponse = await admin.messaging().send(fcmMessage);
                console.log("FCM notification sent to admin:", fcmResponse);
            } catch (fcmError) {
                console.error("FCM notification error:", fcmError);
            }
        }
    } else {
        console.warn(`Tenant ${tenantName} does not have a push token.`);
    }
};



// const createMealPref= async (req, res) => {
//     try {
//         console.log("createMealPref middleware invoked");
//         const { MealPref } = req.models; // Dynamically fetch MealPref model from req.models
//         const userId = req.user.id;
//         const tenantId = req.tenantId;
//         const { mealPref } = req.body;
//         console.log("User ID:", userId, "| Tenant ID:", tenantId, "| Meal Preferences:", mealPref);

//         if (!userId || !tenantId || !mealPref) {
//             return res.status(400).json({
//                 success: false,
//                 message: "User ID, Tenant ID, and meal preferences are required.",
//             });
//         }

//         if (!mongoose.Types.ObjectId.isValid(userId) || !mongoose.Types.ObjectId.isValid(tenantId)) {
//             return res.status(400).json({
//                 success: false,
//                 message: "Invalid User ID or Tenant ID.",
//             });
//         }

//         const userIdObject = new mongoose.Types.ObjectId(userId);
//         const tenantIdObject = new mongoose.Types.ObjectId(tenantId);

//         // Create or update the meal preferences for the user
//         const mealPrefData = await MealPref.findOneAndUpdate(
//             { userId: userIdObject, tenantId: tenantIdObject },
//             { mealPref },
//             { new: true, upsert: true, runValidators: true }
//         );

//         return res.status(200).json({
//             success: true,
//             message: "Meal preferences updated successfully.",
//             data: mealPrefData,
//         });
//     } catch (error) {
//         console.error("Error updating meal preferences:", error);
//         return res.status(500).json({
//             success: false,
//             message: "An error occurred while updating meal preferences. Please try again.",
//         });
//     }
// }


const createMealPref = async (req, res) => {
    try {
        console.log("createMealPref middleware invoked");
        const { MealPref } = req.models;
        const userId = req.user.id;
        const tenantId = req.tenantId;
        const { mealPref } = req.body;
        console.log("User ID:", userId, "| Tenant ID:", tenantId, "| Meal Preferences:", mealPref);

        if (!userId || !tenantId || !mealPref) {
            return res.status(400).json({
                success: false,
                message: "User ID, Tenant ID, and meal preferences are required.",
            });
        }

        if (!mongoose.Types.ObjectId.isValid(userId) || !mongoose.Types.ObjectId.isValid(tenantId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid User ID or Tenant ID.",
            });
        }

        const userIdObject = new mongoose.Types.ObjectId(userId);
        const tenantIdObject = new mongoose.Types.ObjectId(tenantId);

        // ✅ FIX: Handle both single string OR array correctly
        const mealNames = Array.isArray(mealPref) ? mealPref : [mealPref];
        const mealPrefObjects = mealNames.map(name => ({
            mealName: name,  // Single string per object
            createdAt: new Date()
        }));

        console.log("Transformed objects:", mealPrefObjects);

        const mealPrefData = await MealPref.findOneAndUpdate(
            { userId: userIdObject, tenantId: tenantIdObject },
            { 
                $push: { 
                    mealPref: { $each: mealPrefObjects }  // Push multiple objects
                }
            },
            { new: true, upsert: true, runValidators: true }
        );
        let mainConnection = null;
        try {
            const mainDbURI = `${process.env.BASE_MONGO_URI}superadmin-db`;
            mainConnection = mongoose.createConnection(mainDbURI);
            
            await new Promise((resolve, reject) => {
                mainConnection.once("open", resolve);
                mainConnection.on("error", reject);
            });
            
            const tenantSchema = new mongoose.Schema({}, { strict: false });
            const TenantModel = mainConnection.model('tenants', tenantSchema);
            
            const tenantData = await TenantModel.findOne({ tenantId: tenantIdObject });
            
            if (tenantData && tenantData.fcmToken) {
                console.log("Sending notification to tenant:", tenantData.tenantName);
                
                const userDetails = {
                    userId: userIdObject,
                    name: req.user.name || req.user.username || 'User'
                };
                
                // Send notification to admin
                await sendNotificationToAdmin(tenantData, userDetails, mealPref);
            } else {
                console.warn("Tenant not found or no FCM token available for tenantId:", tenantId);
            }
            
        } catch (notificationError) {
            console.error("Error sending notification to admin:", notificationError);
        } finally {
            if (mainConnection) {
                await mainConnection.close();
                console.log("Main DB connection closed");
            }
        }

        return res.status(200).json({
            success: true,
            message: "Meal order added successfully.",
            data: mealPrefData,
        });
    } catch (error) {
        console.error("Error adding meal order:", error);
        return res.status(500).json({
            success: false,
            message: "An error occurred while adding meal order. Please try again.",
        });
    }
};



// const createMealPref = async (req, res) => {
//     try {
//         console.log("createMealPref middleware invoked");
//         const { MealPref } = req.models;
//         const userId = req.user.id;
//         const tenantId = req.tenantId;
//         const { mealPref } = req.body;
//         console.log("User ID:", userId, "| Tenant ID:", tenantId, "| Meal Preferences:", mealPref);

        // if (!userId || !tenantId || !mealPref) {
        //     return res.status(400).json({
        //         success: false,
        //         message: "User ID, Tenant ID, and meal preferences are required.",
        //     });
        // }

//         if (!mongoose.Types.ObjectId.isValid(userId) || !mongoose.Types.ObjectId.isValid(tenantId)) {
//             return res.status(400).json({
//                 success: false,
//                 message: "Invalid User ID or Tenant ID.",
//             });
//         }

//         const userIdObject = new mongoose.Types.ObjectId(userId);
//         const tenantIdObject = new mongoose.Types.ObjectId(tenantId);

//         // Create or update the meal preferences for the user
//         const mealPrefData = await MealPref.findOneAndUpdate(
//             { userId: userIdObject, tenantId: tenantIdObject },
//             { mealPref },
//             { new: true, upsert: true, runValidators: true }
//         );

//         // Connect to main DB and send notification to admin
//         let mainConnection = null;
//         try {
//             const mainDbURI = `${process.env.BASE_MONGO_URI}superadmin-db`;
//             mainConnection = mongoose.createConnection(mainDbURI);
            
//             await new Promise((resolve, reject) => {
//                 mainConnection.once("open", resolve);
//                 mainConnection.on("error", reject);
//             });
            
//             // Create tenant model for main DB
//             const tenantSchema = new mongoose.Schema({}, { strict: false });
//             const TenantModel = mainConnection.model('tenants', tenantSchema);
            
//             // Find tenant details
//             const tenantData = await TenantModel.findOne({ tenantId: tenantIdObject });
            
//             if (tenantData && tenantData.fcmToken) {
//                 console.log("Sending notification to tenant:", tenantData.tenantName);
                
//                 const userDetails = {
//                     userId: userIdObject,
//                     name: req.user.name || req.user.username || 'User'
//                 };
                
//                 // Send notification to admin
//                 await sendNotificationToAdmin(tenantData, userDetails, mealPref);
//             } else {
//                 console.warn("Tenant not found or no FCM token available for tenantId:", tenantId);
//             }
            
//         } catch (notificationError) {
//             console.error("Error sending notification to admin:", notificationError);
//             // Don't fail the main operation if notification fails
//         } finally {
//             // Always close the connection, even if there's an error
//             if (mainConnection) {
//                 await mainConnection.close();
//                 console.log("Main DB connection closed");
//             }
//         }

//         return res.status(200).json({
//             success: true,
//             message: "Meal preferences updated successfully.",
//             data: mealPrefData,
//         });
//     } catch (error) {
//         console.error("Error updating meal preferences:", error);
//         return res.status(500).json({
//             success: false,
//             message: "An error occurred while updating meal preferences. Please try again.",
//         });
//     }
// };



const getMealPref = async (req, res) => {
    try {
        const { MealPref } = req.models;
        const userId = req.user.id;
        const tenantId = req.tenantId;
        console.log("getMealPref invoked | User:", userId, "| Tenant:", tenantId);
        // ... (validation checks) ...

        const userIdObject = new mongoose.Types.ObjectId(userId);
        const tenantIdObject = new mongoose.Types.ObjectId(tenantId);

        // *** Use findOne() to get the single document ***
        const mealPrefData = await MealPref.findOne({
            userId: userIdObject,
            tenantId: tenantIdObject,
        }).select("mealPref -_id"); // only return the mealPref array field

        if (!mealPrefData) {
            return res.status(200).json({
                success: true,
                message: "No meal preferences found.",
                data: [], // Return an empty array if no document is found
            });
        }
        console.log("] meal preferences fetched:", mealPrefData.mealPref);

        // *** Return the mealPref array itself (which contains the objects with _id, mealName, createdAt) ***
        return res.status(200).json({
            success: true,
            message: "Meal preferences fetched successfully.",
            data: mealPrefData.mealPref, 
        });

    } catch (error) {
        console.error("Error fetching meal preferences:", error);
        return res.status(500).json({
            success: false,
            message: "An error occurred while fetching meal preferences.",
        });
    }
};


// New function for meal preference deletion
const deleteMealPref = async (req, res) => {
    try {
        const { MealPref } = req.models;
        const userId = req.user.id;
        const tenantId = req.tenantId;
        console.log("deleteMealPref invoked | User:", userId, "| Tenant:", tenantId);

        // 1. Get the _id of the item to delete from the request body
        // The user is sending the full object, but we only need the nested _id.
        // We will assume the client sends { mealId: "6961e4c140e998e2639bea15" }
        const { mealId } = req.params; 
        console.log("Request body:", req.params);
        console.log("Meal ID to delete:", mealId);

        if (!mealId) {
            return res.status(400).json({ 
                success: false, 
                message: "Missing mealId for deletion." 
            });
        }

        const userIdObject = new mongoose.Types.ObjectId(userId);
        const tenantIdObject = new mongoose.Types.ObjectId(tenantId);

        // 2. Use $pull to remove the item from the mealPref array
        const updateResult = await MealPref.updateOne(
            { // Filter: Find the user's document
                userId: userIdObject,
                tenantId: tenantIdObject,
            },
            { // Update: Use $pull to remove the element from the mealPref array
                $pull: {
                    mealPref: {
                        _id: mealId // Match the nested document by its _id
                    }
                }
            }
        );
        console.log("Update result from deletion:", updateResult);

        if (updateResult.modifiedCount === 0) {
            // This might mean the document was not found, or the mealId wasn't in the array
            return res.status(404).json({
                success: false,
                message: "Meal preference not found or already deleted."
            });
        }

        console.log("Meal preference deleted successfully:", mealId);

        return res.status(200).json({
            success: true,
            message: "Meal preference deleted successfully."
        });

    } catch (error) {
        console.error("Error deleting meal preference:", error);
        return res.status(500).json({
            success: false,
            message: "An error occurred while deleting meal preference."
        });
    }
};


module.exports = {deleteMealPref,getMealPref,deleteGuestUserByEmail,getUserData,updateAddress,updateUserLocation,getUserMealPlan,getRazorpayKey,createMealPref};
