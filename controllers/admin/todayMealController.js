const mongoose = require("mongoose");
const admin = require('../../index');
const { Expo } = require('expo-server-sdk');
require('dotenv').config();
const expo = new Expo({ accessToken: process.env.EXPO_ACCESS_TOKEN });

// Create a new meal  --testing done working
// const createMeal = async (req, res) => {
//   try {
//     const { Meal,User } = req.models;
//     let { tenantId } = req.user;

//     if (!mongoose.Types.ObjectId.isValid(tenantId)) {
//       return res.status(400).json({ message: "Invalid Tenant ID format" });
//     }
//     const objectIdTenantId = new mongoose.Types.ObjectId(tenantId);

//     const { mealType, itemName, date } = req.body;
//     if (!itemName || !date) {
//       return res.status(400).json({ message: "Item name and date are required" });
//     }

//     const newMeal = new Meal({ tenantId: objectIdTenantId, mealType, itemName, date });
//     await newMeal.save();

//     //here first use the tenantId and then go to the user model and then there get all the fcmToken of the user with that tenantId and then make two array one is of the fcm and other is also of the fcm but start with ExponentPushToken , so then console log then 
//     // send the notification to all the users with that fcmToken to andorid and ios

//     // this code is form the diffrent file but u can see it for reference 
//     //     if (fcmtoken) {
//     //   // If it's an Expo push token
//     //   if (Expo.isExpoPushToken(fcmtoken)) {
//     //     console.log("Expo push token is valid, sending notification...");

//     //     const expoMessage = [{
//     //       to: fcmtoken,
//     //       sound: 'default',
//     //       title: 'Credit Update',
//     //       body: `Admin has deducted 1 credit from your account.`,
//     //       data: { type: 'credit_deduction' },
//     //     }];

//     //     try {
//     //       const tickets = await expo.sendPushNotificationsAsync(expoMessage);
//     //       console.log("Expo notification sent:", tickets);
//     //     } catch (expoError) {
//     //       console.error("Expo notification error:", expoError);
//     //     }

//     //   } else {
//     //     // Regular FCM notification
//     //     console.log("Sending FCM notification...");
//     //     const message = {
//     //       token: fcmtoken,
//     //       notification: {
//     //         title: "Credit Update",
//     //         body: "Admin has deducted 1 credit from your account.",
//     //       },
//     //       data: {
//     //         type: "credit_deduction"
//     //       },
//     //     };

//     //     try {
//     //       const response = await admin.messaging().send(message);
//     //       console.log("FCM notification sent:", response);
//     //     } catch (fcmError) {
//     //       console.error("FCM notification error:", fcmError);
//     //     }
//     //   }
//     // }
    







//     //--------------------------------------------------------------------------
//     res.status(201).json({ message: "Meal added successfully", meal: newMeal });
//   } catch (error) {
//     console.error("Error adding meal:", error);
//     res.status(500).json({ message: "Internal Server Error" });
//   }
// };

// Create a new meal
const createMeal = async (req, res) => {
  try {
    const { Meal, User } = req.models;
    let { tenantId } = req.user;

    if (!mongoose.Types.ObjectId.isValid(tenantId)) {
      return res.status(400).json({ message: "Invalid Tenant ID format" });
    }
    const objectIdTenantId = new mongoose.Types.ObjectId(tenantId);

    const { mealType, itemName, date } = req.body;
    if (!itemName || !date) {
      return res.status(400).json({ message: "Item name and date are required" });
    }

    const newMeal = new Meal({ tenantId: objectIdTenantId, mealType, itemName, date });
    await newMeal.save();

    // Fetch all users with valid FCM tokens
    const users = await User.find({ 
      tenantId: objectIdTenantId, 
      fcmToken: { $exists: true, $ne: null, $ne: '' } 
    });

    console.log(`Found ${users.length} users with FCM tokens for tenant ${tenantId}`);

    // Declare tokens outside so we can use them later
    let expoTokens = [];
    let fcmTokens = [];

    if (users.length > 0) {
      users.forEach(user => {
        if (user.fcmToken) {
          if (Expo.isExpoPushToken(user.fcmToken)) {
            expoTokens.push(user.fcmToken);
          } else {
            fcmTokens.push(user.fcmToken);
          }
        }
      });

      console.log(`Expo tokens: ${expoTokens.length}, FCM tokens: ${fcmTokens.length}`);

      // Send Expo notifications (ignore failures)
      if (expoTokens.length > 0) {
        const expoMessages = expoTokens.map(token => ({
          to: token,
          sound: 'default',
          title: 'New Meal Added',
          body: `${itemName} has been added for ${mealType} on ${new Date(date).toLocaleDateString()}`,
          data: { 
            type: 'meal_added',
            mealId: newMeal._id.toString(),
            mealType,
            itemName,
            date
          },
        }));

        try {
          console.log("Sending Expo notifications...");
          const tickets = await expo.sendPushNotificationsAsync(expoMessages);
          console.log("Expo notifications sent:", tickets);
        } catch (expoError) {
          console.warn("Expo notification error (ignored):", expoError);
        }
      }

      // Send FCM notifications (ignore failures)
      if (fcmTokens.length > 0) {
        console.log("Sending FCM notifications...");

        await Promise.allSettled(
          fcmTokens.map(async (token) => {
            const message = {
              token,
              notification: {
                title: "New Meal Added",
                body: `${itemName} has been added for ${mealType} on ${new Date(date).toLocaleDateString()}`,
              },
              data: {
                type: "meal_added",
                mealId: newMeal._id.toString(),
                mealType,
                itemName,
                date
              },
            };

            try {
              const response = await admin.messaging().send(message);
              console.log("✅ FCM sent to:", token, "Response:", response);
            } catch (fcmError) {
              console.warn("⚠️ FCM error for token:", token, fcmError.code || fcmError.message);
            }
          })
        );
      }
    }

    res.status(201).json({ 
      message: "Meal added successfully", 
      meal: newMeal,
      notificationsSent: {
        expo: expoTokens.length,
        fcm: fcmTokens.length,
        total: expoTokens.length + fcmTokens.length
      }
    });

  } catch (error) {
    console.error("Error adding meal:", error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};


// Delete a meal  --testing left
const deleteMeal = async (req, res) => {
  try {
    const { Meal } = req.models;
    let { tenantId } = req.user;

    if (!mongoose.Types.ObjectId.isValid(tenantId)) {
      return res.status(400).json({ message: "Invalid Tenant ID format" });
    }
    const objectIdTenantId = new mongoose.Types.ObjectId(tenantId);

    const { id } = req.params;
    const deletedMeal = await Meal.findOneAndDelete({ _id: id, tenantId: objectIdTenantId });

    if (!deletedMeal) {
      return res.status(404).json({ message: "Meal not found" });
    }

    res.json({ message: "Meal deleted successfully" });
  } catch (error) {
    console.error("Error deleting meal:", error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

// Get all meals for a tenant  --testing left
// const getAllMeal = async (req, res) => {
//   try {
//     const { Meal } = req.models;
//     let { tenantId } = req.user;
//     console.log("geting all meal")

//     if (!mongoose.Types.ObjectId.isValid(tenantId)) {
//       return res.status(400).json({ message: "Invalid Tenant ID format" });
//     }
//     const objectIdTenantId = new mongoose.Types.ObjectId(tenantId);
//     console.log("objectIdTenantId: ",objectIdTenantId);


//     const meals = await Meal.find({ tenantId: objectIdTenantId });
//     console.log("meals: ",meals);

//     res.status(200).json(meals);
//   } catch (error) {
//     console.error("Error fetching meals:", error);
//     res.status(500).json({ message: "Failed to fetch meals" });
//   }
// };
const getAllMeal = async (req, res) => {
  try {
    const { Meal } = req.models;
    let { tenantId } = req.user;
    console.log("geting all meal")

    if (!mongoose.Types.ObjectId.isValid(tenantId)) {
      return res.status(400).json({ message: "Invalid Tenant ID format" });
    }

    const objectIdTenantId = new mongoose.Types.ObjectId(tenantId);

    // Fetch meals
    const meals = await Meal.find({ tenantId: objectIdTenantId });

    // Format meals as "ItemName (MealType)"
    const formattedMeals = meals.map(meal => ({
      ...meal.toObject(),
      displayName: `${meal.itemName} (${meal.mealType})`
    }));

    res.status(200).json(formattedMeals);
  } catch (error) {
    console.error("Error fetching meals:", error);
    res.status(500).json({ message: "Failed to fetch meals" });
  }
};


module.exports = { getAllMeal, createMeal, deleteMeal };
