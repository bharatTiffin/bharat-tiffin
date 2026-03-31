// const Credit = require("../models/Credit");
// const MealPlan = require("../models/MealPlan");
const Tenant = require("../../models/superAdmin/Tenants");
const TenantSchema = require("../../models/superAdmin/Tenants");
const GuestUser = require("../../models/superAdmin/GuestUsers");
const UserSchema = require("../../models/stateSpecific/User");
const mealPlanSchema = require("../../models/stateSpecific/MealPlan");
const CreditSchema = require("../../models/stateSpecific/Credit");
const MealOptOutSchema = require("../../models/stateSpecific/MealOptOut");
const DeliverySchema = require("../../models/stateSpecific/Delivery");
const { connectToStateDB } = require("../../config/database");
const jwt = require("jsonwebtoken");
const mongoose = require('mongoose');
const {superAdminDB} = require("../../config/db")
// const admin = require("firebase-admin");
const admin = require('../../index');
// const redisClient = require("../../config/redisClient")





const purchaseMealPlan = async (req, res) => {
  try {
    const { tenantId, mealPlanId } = req.body;
    console.log("req.body:",req.body)
    console.log("req.user:",req.user)
    const guestUserId = req.user.guestUserId;
    const stateName = req.header("stateName");

    if (!tenantId || !guestUserId || !stateName) {
      return res.status(400).json({ success: false, message: "Missing required parameters" });
    }

    // Step 1: Get Guest User from Super Admin DB
    const guestUser = await GuestUser.findById(guestUserId);
    if (!guestUser) {
      return res.status(404).json({ success: false, message: "Guest user not found" });
    }

    const { email, password, role, name, address, contact, mealPreferences, fcmToken } = guestUser;

    // Step 2: Handle Past User (If tenantId is not null, means user has past)
    if (guestUser.tenantId) {
      console.log("Handling Past History of User!");
      // const oldTenant = await Tenant.findById(guestUser.tenantId);
      // const oldTenant = await Tenant.findById(new mongoose.Types.ObjectId(tenantId));
      const oldTenant = await Tenant.findOne({ tenantId: new mongoose.Types.ObjectId(guestUser.tenantId) });

      console.log("OldTenant: ",oldTenant);

      if (oldTenant) {
        const oldStateName = oldTenant.stateName;
        let oldDBConnection = req.dbConnection;
        console.log("oldTenant: ",oldTenant)

        // If the state has changed, establish a new database connection
        if (oldStateName !== stateName) {
          console.log("Different state")
          oldDBConnection = await connectToStateDB(oldStateName);
        }

        // Access the User and Credit models in the previous state
        const UserSchema = require("../../models/stateSpecific/User");
        const CreditSchema = require("../../models/stateSpecific/Credit");
        const OldUserModel = oldDBConnection.model("User", UserSchema);
        const OldCreditModel = oldDBConnection.model("Credit", CreditSchema);
        
        // Find the old user
        // const oldUser = await OldUserModel.findOne({ email, tenantId: guestUser.tenantId });
        console.log("Line272")
        const oldUser = await OldUserModel.findOne({ email });
        console.log("OldUser: ",oldUser);


        if (oldUser) {
          console.log("Hii i am old user!")
          // return res.status(200).json({ success: true, message: "Meal plan purchased successfully" });

          const oldUserId = oldUser._id;

          // Fetch the user's credit entry
          let oldCredit = await OldCreditModel.findOne({ user: oldUserId });

          // **CASE 1: Same State, Same Tenant → Just Update Credit**
          if (oldStateName === stateName && guestUser.tenantId.toString() === tenantId.toString()) {
            console.log("handling first case!");
            if (oldCredit) {
              console.log("Same state & same tenant → Updating credit model...");
              oldCredit.mealPlan = mealPlanId;
              oldCredit.availableCredits = await getMealPlanCredits(mealPlanId,oldDBConnection);
              oldCredit.usedCredits = 0;
              oldCredit.mealPlanValidity = await getMealPlanValidity(mealPlanId,oldDBConnection);
              oldCredit.mealPlanExpiryDate = calculateExpiryDate(oldCredit.mealPlanValidity);
              await oldCredit.save();
              return res.status(200).json({ success: true, message: "Meal plan updated successfully",userId:oldUserId });
            }
          }

          // **CASE 2: Same State, Different Tenant → Update Tenant IDs & Credit**
          if (oldStateName === stateName && guestUser.tenantId.toString() !== tenantId.toString()) {
            console.log("handling Second case!");
            console.log("Same state & different tenant → Updating tenant IDs...");
            oldUser.tenantId = tenantId;
            guestUser.tenantId = tenantId;
            await guestUser.save();
            await oldUser.save();

            if (oldCredit) {
              oldCredit.tenantId = tenantId;
              oldCredit.mealPlan = mealPlanId;
              oldCredit.availableCredits = await getMealPlanCredits(mealPlanId,oldDBConnection);
              oldCredit.usedCredits = 0;
              oldCredit.mealPlanValidity = await getMealPlanValidity(mealPlanId,oldDBConnection);
              oldCredit.mealPlanExpiryDate = calculateExpiryDate(oldCredit.mealPlanValidity);
              await oldCredit.save();
            } else {
              // Create new Credit entry
              console.log("Create new Credit entry")
              await createNewCreditEntry(tenantId, oldUserId, mealPlanId, req.dbConnection);
            }

            const guestToken = jwt.sign(
              { email, id: guestUser.userId,guestUserId:guestUser._id, role: guestUser.role, tenantId: guestUser.tenantId || null },
              process.env.JWT_SECRET,
              // { expiresIn: "12h" }
            );

            return res.status(200).json({ success: true,newToken:guestToken, message: "User tenant updated & meal plan linked",userId:oldUserId });
          }

          // **CASE 3: Different State → Delete Old User & Create New One**
          console.log("Handling third case")
          console.log("Different state → Deleting old user & creating new one...");
          // await OldUserModel.deleteOne({ _id: oldUserId });
          // if (oldCredit) {
          //   await OldCreditModel.deleteOne({ user: oldUserId });
          // }

            // Delete the specific user using _id and tenantId
            await OldUserModel.deleteOne({ _id: oldUserId, tenantId: oldUser.tenantId });

            // Delete the corresponding credit entry if it exists
            if (oldCredit) {
              await OldCreditModel.deleteOne({ user: oldUserId, tenantId: oldUser.tenantId });
            }
        }
      }
    }

    // Step 3: Create New User in the Current State DB
    const UserSchema = require("../../models/stateSpecific/User");
    const User = req.dbConnection.model("User", UserSchema);

    const newUser = new User({
      tenantId,
      state: stateName,
      email,
      password,
      role,
      name,
      address,
      contact,
      mealPreferences,
      fcmToken
    });

    await newUser.save();

    // Step 4: Update GuestUser in Super Admin DB with new state & tenantId
    guestUser.tenantId = tenantId;
    guestUser.state = stateName;
    guestUser.userId = newUser._id;
    // await GuestUser.findByIdAndUpdate(guestUser._id, { _id: newUser._id });
    await guestUser.save();

    const guestToken = jwt.sign(
          { email, id: newUser._id,guestUserId:guestUser._id, role: guestUser.role, tenantId: guestUser.tenantId || null },
          process.env.JWT_SECRET,
          // { expiresIn: "12h" }
        );

    // Step 5: Initialize Credit Model with Meal Plan Details
    await createNewCreditEntry(tenantId, newUser._id, mealPlanId, req.dbConnection);

    return res.status(201).json({ success: true,newToken:guestToken, message: "Meal plan purchased successfully", user: newUser,userId:newUser._id });
  } catch (error) {
    console.error("Error purchasing meal plan:", error);
    return res.status(500).json({ success: false, message: "Server error while purchasing meal plan" });
  }
};

/**
 * Fetches the number of credits from the meal plan.
 */
const getMealPlanCredits = async (mealPlanId,dbConnection) => {
  const MealPlanSchema = require("../../models/stateSpecific/MealPlan");
  const MealPlan = dbConnection.model("MealPlan", MealPlanSchema);
  const mealPlan = await MealPlan.findById(mealPlanId);
  return mealPlan ? mealPlan.credits : 0;
};

/**
 * Fetches the validity period from the meal plan.
 */
const getMealPlanValidity = async (mealPlanId,dbConnection) => {
  const MealPlanSchema = require("../../models/stateSpecific/MealPlan");
  const MealPlan = dbConnection.model("MealPlan", MealPlanSchema);
  const mealPlan = await MealPlan.findById(mealPlanId);
  return mealPlan ? mealPlan.validity : 0;
};

/**
 * Calculates the expiration date for a meal plan.
 */
const calculateExpiryDate = (validity) => {
  const expiryDate = new Date();
  expiryDate.setDate(expiryDate.getDate() + validity);
  return expiryDate;
};

/**
 * Creates a new credit entry.
 */
const createNewCreditEntry = async (tenantId, userId, mealPlanId, dbConnection) => {
  const CreditSchema = require("../../models/stateSpecific/Credit");
  const Credit = dbConnection.model("Credit", CreditSchema);
  const credits = await getMealPlanCredits(mealPlanId,dbConnection);
  const validity = await getMealPlanValidity(mealPlanId,dbConnection);
  const expiryDate = calculateExpiryDate(validity);

  const newCredit = new Credit({
    tenantId,
    user: userId,
    mealPlan: mealPlanId,
    availableCredits: credits,
    usedCredits: 0,
    mealPlanValidity: validity,
    mealPlanExpiryDate: expiryDate,
  });

  await newCredit.save();
};



//testing done working
const getDeliverUserData = async (req, res) => {
  try {
      console.log("Hit of getDeliverUserData");
      const userId = req.user.id; // Assuming user ID is available in `req.user`
      console.log("Fetching deliveries with 'Pending' status for userId:", userId);

      const User = req.dbConnection.model("User", UserSchema);
      const user = await User.findById(userId).select('name email contact');
      if (!user) {
          return res.status(404).json({
              success: false,
              message: "User not found",
          });
      }

      const Delivery = req.dbConnection.model("Delivery", DeliverySchema);
      // Find deliveries where deliveryPerson matches userId and status is "Pending"
      const pendingDeliveries = await Delivery.find({ 
              deliveryPerson: userId, 
              tenantId: req.user.tenantId
              // status: { $eq: "Pending" } // Ensures only "Pending" status is fetched
          })
          .populate('customer', 'name address fcmToken latitude longitude contact') // Populate `customer` with relevant fields
          .select('status collectionStatus date customer deliveryUserResponse mealOrder price'); // Select only required fields

      if (!pendingDeliveries.length) {
          return res.status(200).json({
              success: true,
              message: "No pending deliveries found for the specified delivery person",
              user: {
                  name: user.name,
                  contact: user.contact,
              }
          });
      }

      // Send response with the filtered data
      res.status(200).json({
          success: true,
          message: "Successfully fetched pending deliveries",
          deliveries: pendingDeliveries,
          user: {
              name: user.name,
              contact: user.contact,
              email: user.email,
          }
      });
  } catch (error) {
      console.error("Error fetching pending deliveries:", error);
      res.status(500).json({
          success: false,
          message: "An error occurred while fetching pending deliveries",
      });
  }
};


const { Expo } = require('expo-server-sdk');
require('dotenv').config();

const expo = new Expo({ accessToken: process.env.EXPO_ACCESS_TOKEN });

// const notifyCustomerTiffin = async (req, res) => {
//   try {
//     const { deliveryId } = req.body;
//     const { tenantId } = req.user;
//     console.log("1", tenantId, deliveryId);

//     // const cacheKey3 = `userCreditDashboard:${tenantId}`;
//     // await redisClient.del(cacheKey3);
//     // console.log(`Deleted cache for tenant: ${tenantId}`);

//     const Delivery = req.dbConnection.model("Delivery", DeliverySchema);
//     const User = req.dbConnection.model("User", UserSchema);

//     const delivery = await Delivery.findOne({ _id: deliveryId, tenantId }).populate('customer');

//     if (!delivery) {
//       return res.status(404).json({ success: false, message: 'Delivery not found' });
//     }

//     console.log("2");

//     const customer = delivery.customer;
//     const pushToken = customer.fcmToken;

//     console.log("Customer:", customer);
//     console.log("Push Token:", pushToken);

//     // if (!pushToken) {
//     //   return res.status(404).json({ success: false, message: 'Push token not found for customer' });
//     // }

//     console.log("3");

//     const Credit = req.dbConnection.model("Credit", CreditSchema);
//     const credit = await Credit.findOne({ user: customer._id });

//     if (!credit) {
//       return res.status(404).json({ success: false, message: 'Credit record not found for customer' });
//     }

//     if (credit.availableCredits <= 1) {
//         const cacheKey = `tiffinSystemCustomers:${tenantId}`; // Unique cache key for Redis
//         // if(cacheKey){
//         //     await redisClient.del(cacheKey);
//         //     console.log(`Deleted cache for tiffinSystemCustomers as this customer has used all his credits(so that admin will get updated users): ${tenantId}`);
//         // }
//     }
    

//     if(credit.availableCredits <= 0) {
//       return res.status(400).json({
//         success: false,
//         message: 'User has insufficient credits to deduct! Contact Owner',
//         message2: 'User has used all his credits',
//       });
//     }

//     console.log("4");

//     credit.availableCredits -= 1;
//     await credit.save();

//     console.log("5");

//     // Check if Expo token or FCM token
//     if (pushToken && pushToken.startsWith('ExponentPushToken')) {
//       // ✅ Expo notification
//       if (!Expo.isExpoPushToken(pushToken)) {
//         return res.status(400).json({ success: false, message: 'Invalid Expo push token' });
//       }
//       console.log("Expo push token is valid, sending notification to iOS device...");

//       const expoMessage = [{
//         to: pushToken,
//         sound: 'default',
//         title: 'Tiffin Delivery Status',
//         body: `Your tiffin delivery status is ${delivery.status}`,
//         data: { deliveryId: delivery._id.toString() },
//       }];

//       console.log("Expo message: ", expoMessage);

//       try {
//         const tickets = await expo.sendPushNotificationsAsync(expoMessage);
//         console.log("Expo notification sent:", tickets);
//       } catch (expoError) {
//         console.error("Expo notification error:", expoError);
//       }
//     } else {
//       console.log("FCM push token is valid, sending notification to Android device...");
//       // ✅ FCM notification
//       const fcmMessage = {
//         notification: {
//           title: 'Tiffin Delivery Status',
//           body: `Your tiffin delivery status is ${delivery.status}`,
//         },
//         data: {
//           deliveryId: delivery._id.toString(),
//         },
//         token: pushToken,
//       };

//       console.log("FCM message: ", fcmMessage);

//       try {
//         const fcmResponse = await admin.messaging().send(fcmMessage);
//         console.log("FCM notification sent:", fcmResponse);
//       } catch (fcmError) {
//         console.error("FCM notification error:", fcmError);
//       }
//     }

//     const user = await User.findById(credit.user);
//     if (!user) {
//       return res.status(400).json({ success: false, message: 'User not found!' });
//     }

//     user.showTiffinModal.push(delivery._id.toString());
//     await user.save();

//     delivery.deliveryUserResponse = true;
//     await delivery.save();

//     res.status(200).json({
//       success: true,
//       message: 'Notification sent successfully to customer',
//     });
//   } catch (error) {
//     console.error('Error notifyCustomerTiffin', error);
//     res.status(500).json({
//       success: false,
//       message: 'An error occurred while sending the notification',
//     });
//   }
// };



//testing done working

const notifyCustomerTiffin = async (req, res) => {
  try {
    const { deliveryId } = req.body;
    const { tenantId } = req.user;
    console.log("1", tenantId, deliveryId);

    const Delivery = req.dbConnection.model("Delivery", DeliverySchema);
    const User = req.dbConnection.model("User", UserSchema);

    const delivery = await Delivery.findOne({ _id: deliveryId, tenantId }).populate('customer');

    delivery.status="Delivered";
    await delivery.save();
    
    if (!delivery) {
      return res.status(404).json({ success: false, message: 'Delivery not found' });
    }

    console.log("2");

    const customer = delivery.customer;
    const pushToken = customer.fcmToken;

    console.log("Customer:", customer);
    console.log("Push Token:", pushToken);

    console.log("3");

    const Credit = req.dbConnection.model("Credit", CreditSchema);
    const credit = await Credit.findOne({ user: customer._id });

    if (!credit) {
      return res.status(404).json({ success: false, message: 'Credit record not found for customer' });
    }

    // 🆕 NEW LOGIC: Deduct INR balance instead of credits
    const deliveryPrice = delivery.price || 0;
    
    if (deliveryPrice > 0) {
      // This is a paid delivery (direct assignment with price)
      console.log(`💰 Deducting ₹${deliveryPrice} from customer ${customer.name}`);
      
      if (credit.inrBalance < deliveryPrice) {
        return res.status(400).json({
          success: false,
          message: 'User has insufficient INR balance to deduct!',
          message2: `Required: ₹${deliveryPrice}, Available: ₹${credit.inrBalance}`,
        });
      }
      
      // ✅ Deduct INR balance
      credit.inrBalance -= deliveryPrice;
      await credit.save();
      console.log(`✅ Deducted ₹${deliveryPrice}. Remaining balance: ₹${credit.inrBalance}`);
      
    } else {
      // This is a credit-based delivery (old system)
      console.log(`🎟️ Deducting 1 credit from customer ${customer.name}`);
      
      if (credit.availableCredits <= 0) {
        return res.status(400).json({
          success: false,
          message: 'User has insufficient credits to deduct! Contact Owner',
          message2: 'User has used all his credits',
        });
      }
      
      // ✅ Deduct credit
      credit.availableCredits -= 1;
      await credit.save();
      console.log(`✅ Deducted 1 credit. Remaining credits: ${credit.availableCredits}`);
      
      // Check if user is running low on credits
      if (credit.availableCredits <= 1) {
        const cacheKey = `tiffinSystemCustomers:${tenantId}`;
        // await redisClient.del(cacheKey);
        console.log(`Deleted cache for tiffinSystemCustomers: ${tenantId}`);
      }
    }

    console.log("4");

    // Send notification to customer
    if (pushToken && pushToken.startsWith('ExponentPushToken')) {
      // ✅ Expo notification
      if (!Expo.isExpoPushToken(pushToken)) {
        return res.status(400).json({ success: false, message: 'Invalid Expo push token' });
      }
      console.log("Expo push token is valid, sending notification to iOS device...");

      const expoMessage = [{
        to: pushToken,
        sound: 'default',
        title: 'Tiffin Delivery Status',
        body: deliveryPrice > 0 
          ? `Your tiffin has been delivered. ₹${deliveryPrice} deducted from your balance.`
          : `Your tiffin delivery status is ${delivery.status}`,
        data: { deliveryId: delivery._id.toString() },
      }];

      console.log("Expo message: ", expoMessage);

      try {
        const tickets = await expo.sendPushNotificationsAsync(expoMessage);
        console.log("Expo notification sent:", tickets);
      } catch (expoError) {
        console.error("Expo notification error:", expoError);
      }
    } else if (pushToken) {
      console.log("FCM push token is valid, sending notification to Android device...");
      // ✅ FCM notification
      const fcmMessage = {
        notification: {
          title: 'Tiffin Delivery Status',
          body: deliveryPrice > 0 
            ? `Your tiffin has been delivered. ₹${deliveryPrice} deducted from your balance.`
            : `Your tiffin delivery status is ${delivery.status}`,
        },
        data: {
          deliveryId: delivery._id.toString(),
        },
        token: pushToken,
      };

      console.log("FCM message: ", fcmMessage);

      try {
        const fcmResponse = await admin.messaging().send(fcmMessage);
        console.log("FCM notification sent:", fcmResponse);
      } catch (fcmError) {
        console.error("FCM notification error:", fcmError);
      }
    }

    console.log("5");

    // Update user's showTiffinModal
    const user = await User.findById(credit.user);
    if (!user) {
      return res.status(400).json({ success: false, message: 'User not found!' });
    }

    user.showTiffinModal.push(delivery._id.toString());
    await user.save();

    // Mark delivery as responded
    delivery.deliveryUserResponse = true;
    await delivery.save();

    res.status(200).json({
      success: true,
      message: deliveryPrice > 0 
        ? `Notification sent successfully. ₹${deliveryPrice} deducted from customer balance.`
        : 'Notification sent successfully to customer',
    });
  } catch (error) {
    console.error('Error notifyCustomerTiffin', error);
    res.status(500).json({
      success: false,
      message: 'An error occurred while sending the notification',
    });
  }
};


const updateDeliveryStatus = async (req, res) => {
  try {
      const { deliveryId, status } = req.body;
      const {tenantId}=req.user;
      console.log("req.body: ",req.body)

      //   const cacheKey2 = `dashboard:${tenantId}`;
      //   await redisClient.del(cacheKey2);
      //   console.log("Deleting the cache of this new entering tenant: ",tenantId)
        
        
      //   console.log("Status is missed so deleting Cached of missedTiffins")
      //   const cacheKey = `missedTiffins:${tenantId}`;
      //   await redisClient.del(cacheKey);
      //   console.log(`Deleted Status missed delivery cache for tenant: ${tenantId}`);

      // const cacheKey3 = `deliveries:${tenantId}`;
      // if(cacheKey3){
      //   await redisClient.del(cacheKey3);
      //   console.log(`Deleted deliveries cache for tenant: ${tenantId}`);
      // }

      // Check if both deliveryId and status are provided
      if (!deliveryId || !status) {
          return res.status(500).json({
              success: false,
              message: 'All fields are required!',
          });
      }

      const Delivery = req.dbConnection.model("Delivery", DeliverySchema);
      const delivery = await Delivery.findOne({ 
        _id: new mongoose.Types.ObjectId(deliveryId), 
        tenantId: tenantId 
      });
    // const delivery = await Delivery.findById(deliveryId);
    console.log("delivery: ",delivery);
      if (!delivery) {
          return res.status(404).json({
              success: false,
              message: 'Delivery not found!',
          });
      }

      // Update the delivery status
      delivery.status = status;
      await delivery.save();  // Make sure to await the save operation here


      // Send a successful response
      res.status(200).json({
          success: true,
          message: "Status updated successfully!",
      });

  } catch (error) {
      console.error('Error while updating the delivery Status:', error);
      res.status(500).json({
          success: false,
          message: 'An error occurred while updating the delivery Status',
      });
  }
};

//testing done working
const closeTiffinModal = async (req, res) => {
  try {
      const userId = req.user.id;  // Assuming userId is available in the request object
      const { deliveryId } = req.body;  // Extract deliveryId from request body
      console.log("USERId: ", userId);
      console.log("deliveryId: ", deliveryId);
      const {tenantId}=req.user;

      //   const cacheKey2 = `dashboard:${tenantId}`;
      //   await redisClient.del(cacheKey2);
      //   console.log("Deleting the cache of this new entering tenant: ",tenantId)
        
        
      //   console.log("Status is missed so deleting Cached of missedTiffins")
      //   const cacheKey = `missedTiffins:${tenantId}`;
      //   await redisClient.del(cacheKey);
      //   console.log(`Deleted Status missed delivery cache for tenant: ${tenantId}`);

      // const cacheKey3 = `deliveries:${tenantId}`;
      // if(cacheKey3){
      //   await redisClient.del(cacheKey3);
      //   console.log(`Deleted deliveries cache for tenant: ${tenantId}`);
      // }


      const User = req.dbConnection.model("User", UserSchema);
      // Find the user by their ID
      const user = await User.findOne({ 
        _id: userId, 
        tenantId: req.user.tenantId 
    });
      
      // Check if the user exists
      if (!user) {
          return res.status(404).json({
              success: false,
              message: 'User not found',
          });
      }

      // Remove the deliveryId from the showTiffinModal array
      user.showTiffinModal = user.showTiffinModal.filter(id => id !== deliveryId);
      
      // Save the updated user document
      await user.save();

      // Send a successful response
      return res.status(200).json({
          success: true,
          message: 'Tiffin modal closed successfully!',
      });

  } catch (error) {
      console.error('Error occurred while updating closeTiffinModal:', error);
      return res.status(500).json({
          success: false,
          message: 'Error occurred while updating the closeTiffinModal',
      });
  }
};


//Testing done working
const getDeliveryDetails = async (req, res) => {
  const { deliveryId } = req.body; // Get delivery ID from request parameters
  console.log("req.body: ",req.body);

  try {
    const Delivery = req.dbConnection.model("Delivery", DeliverySchema);
    const User = req.dbConnection.model("User", UserSchema);
    // Fetch the delivery details along with delivery person details
    // const delivery = await Delivery.findById(deliveryId)
    //   .populate('deliveryPerson', 'name contact') // Populate deliveryPerson field to fetch their name
    //   .exec();
    const delivery = await Delivery.findOne(
      { _id: deliveryId, tenantId: req.user.tenantId }, // Add tenantId for better indexing
    )
      .populate('deliveryPerson', 'name contact') // Populate only required fields
      .lean() // Convert Mongoose document to plain JS object for better performance
      .exec();

    if (!delivery) {
      return res.status(404).json({ message: 'Delivery not found' });
    }

    // Prepare the response data
    const response = {
      deliveryPersonName: delivery.deliveryPerson ? delivery.deliveryPerson.name : 'Not Assigned',
      deliveryPersonContact: delivery.deliveryPerson ? delivery.deliveryPerson.contact : 'Not Available',
      timeOfDelivery: delivery.date || 'NAN',
    };

    res.status(200).json(response);
  } catch (error) {
    console.error('Error fetching delivery details:', error);
    res.status(500).json({ message: 'Server Error' });
  }
};

// Get tomorrow's date in IST (YYYY-MM-DD)
function getTomorrowIST() {
  const now = new Date();
  const ist = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  ist.setDate(ist.getDate() + 1);
  const y = ist.getFullYear();
  const m = String(ist.getMonth() + 1).padStart(2, '0');
  const d = String(ist.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const optOutMeal = async (req, res) => {
  try {
    const customerId = req.user.id;
    const { tenantId } = req.user;
    const { mealTypes } = req.body; // e.g. ['Breakfast', 'Lunch', 'Dinner']

    if (!mealTypes || !Array.isArray(mealTypes) || mealTypes.length === 0) {
      return res.status(400).json({ message: 'Please select at least one meal allowance to opt out.' });
    }

    const date = getTomorrowIST();

    const MealOptOut = req.dbConnection.model("MealOptOut", MealOptOutSchema);

    const tenantIdObj = new mongoose.Types.ObjectId(tenantId);
    const normalizedMealTypes = mealTypes.map((m) => String(m).trim()).filter(Boolean);

    const existingOptOut = await MealOptOut.findOne({
      customer: customerId,
      date,
      tenantId: tenantIdObj,
    });

    if (existingOptOut) {
      existingOptOut.mealTypes = normalizedMealTypes;
      await existingOptOut.save();
    } else {
      await MealOptOut.create({
        customer: customerId,
        date,
        tenantId: tenantIdObj,
        mealTypes: normalizedMealTypes,
      });
    }

    // ========== NOTIFICATION TO ADMIN ==========
    try {
      // ✅ JUST USE THE ALREADY IMPORTED Tenant MODEL
      // Don't create it again with superAdminDB.model()
      const tenant = await Tenant.findOne({ tenantId: tenantId });

      if (!tenant) {
        console.warn(`❌ Tenant not found for tenantId: ${tenantId}`);
      } else if (!tenant.fcmToken) {
        console.warn(`❌ No FCM token found for tenant: ${tenant.tenantName}`);
      } else {
        const pushToken = tenant.fcmToken;
        
        // Get customer details
        const Customer = req.dbConnection.model("Customer", UserSchema);
        const customer = await Customer.findById(customerId);
        
        const customerName = customer ? customer.name : 'A customer';
        const messageTitle = '🔔 Meal Opt-Out Alert';
        const mealsStr = (normalizedMealTypes && normalizedMealTypes.length) ? normalizedMealTypes.join(', ') : 'meal';
        const messageBody = `${customerName} has opted out of ${mealsStr} for tomorrow (${date})`;

        console.log(`📤 Sending notification to admin for tenant: ${tenant.tenantName}`);
        
        // Check if Expo or FCM
        if (pushToken.startsWith('ExponentPushToken')) {
          // EXPO PUSH NOTIFICATION
          if (!Expo.isExpoPushToken(pushToken)) {
            console.warn(`⚠️ Invalid Expo push token for tenant ${tenant.tenantName}`);
          } else {
            const expoMessage = [{
              to: pushToken,
              sound: 'default',
              title: messageTitle,
              body: messageBody,
              data: { 
                type: 'meal_opt_out',
                customerId: customerId.toString(), 
                tenantId: tenantId.toString(),
                date: date
              }
            }];
            
            try {
              const tickets = await expo.sendPushNotificationsAsync(expoMessage);
              console.log("✅ Expo notification sent:", tickets);
            } catch (expoError) {
              console.error("❌ Expo notification error:", expoError);
            }
          }
        } else {
          // FCM PUSH NOTIFICATION
          const fcmMessage = {
            notification: {
              title: messageTitle,
              body: messageBody
            },
            data: { 
              type: 'meal_opt_out',
              customerId: customerId.toString(), 
              tenantId: tenantId.toString(),
              date: date
            },
            token: pushToken
          };
          
          try {
            const fcmResponse = await admin.messaging().send(fcmMessage);
            console.log("✅ FCM notification sent:", fcmResponse);
          } catch (fcmError) {
            console.error("❌ FCM notification error:", fcmError.message);
          }
        }
      }
    } catch (notificationError) {
      console.error('❌ Error sending notification to admin:', notificationError);
    }
    // ========== END NOTIFICATION ==========

    return res.status(200).json({ 
      message: 'Successfully opted out of selected meals for tomorrow.',
      date,
      mealTypes: normalizedMealTypes,
      notificationSent: true 
    });
    
  } catch (error) {
    console.error('❌ Error in optOutMeal:', error);
    return res.status(500).json({ message: 'Server error' });
  }
};



const getNotCollectedDeliveriesByUserId = async (req, res) => {
  try {
      // Extract tenantId and deliveryPersonId
      const tenantId = req.user.tenantId; // Tenant ID from the authenticated user
      const deliveryPersonId = req.user.id; // Delivery person ID from authentication

      // Validate tenantId and deliveryPersonId
      if (!tenantId || !deliveryPersonId) {
          return res.status(400).json({ success: false, message: 'Tenant ID and Delivery Person ID are required.' });
      }

      // Convert tenantId to Mongoose ObjectId
      const tenantObjectId = new mongoose.Types.ObjectId(tenantId);

      // Get required models dynamically from req.models
      const { Delivery, User } = req.models; // Use tenant-specific Delivery and User models

      // Find deliveries with the given deliveryPersonId under the correct tenant
      const deliveries = await Delivery.find({
          deliveryPerson: deliveryPersonId,
          collectionStatus: 'Not Collected',
          status: { $ne: 'Pending' },
          tenantId: tenantObjectId // Use tenantId for isolation
      }).populate({
          path: 'customer',
          model: User,  // Ensure the correct User model is used for population
          select: 'name address latitude longitude' // Only fetch required fields
      });
      console.log("deliveries: ",deliveries);

      // Check if any deliveries were found
      if (deliveries.length === 0) {
          return res.status(200).json({ success: true, message: 'No pending deliveries found for this user.' });
      }

      // Respond with the found deliveries
      res.status(200).json({ success: true, deliveries });
  } catch (error) {
      console.error('Error fetching deliveries:', error);
      res.status(500).json({ success: false, message: 'An error occurred while fetching deliveries.', error });
  }
};



const updateDeliveryCollectionStatus = async (req, res) => {
  try {
      // Extract tenantId and convert it to ObjectId
      const tenantId = req.user.tenantId;
      const tenantObjectId = new mongoose.Types.ObjectId(tenantId);

      // Extract deliveryId and status from request body
      const { deliveryId, status } = req.body;
      console.log("Received update request:");
      console.log("Tenant ID:", tenantId);
      console.log("Delivery ID:", deliveryId);
      console.log("Status:", status);

      // Validate input fields
      if (!deliveryId || !status) {
          return res.status(400).json({
              success: false,
              message: 'Delivery ID and status are required!',
          });
      }

      // const cacheKey2 = `missedTiffins:${tenantId}`; // Unique cache key
      // await redisClient.del(cacheKey2);
      // console.log(`Deleted cache for tenant: ${tenantId}`);
      

      // const cacheKey = `deliveries:${tenantId}`;
      // if(cacheKey){
        // await redisClient.del(cacheKey);
      // console.log(`Deleted deliveries cache for tenant: ${tenantId}`);
      // }

      // Get models dynamically
      const { Delivery, User } = req.models; // Ensure models exist
      console.log("Available models:", req.models);

      if (!Delivery) {
          return res.status(500).json({
              success: false,
              message: 'Delivery model not found. Check tenant setup.',
          });
      }

      // Find the delivery for the given tenant
      const delivery = await Delivery.findOne({
          _id: deliveryId,
          tenantId: tenantObjectId, // 🔥 Ensure tenant isolation
      });

      // If delivery not found
      if (!delivery) {
          return res.status(404).json({
              success: false,
              message: "Delivery not found!",
          });
      }

      // Update collection status
      delivery.collectionStatus = status;
      await delivery.save();

      // Respond with success message
      res.status(200).json({
          success: true,
          message: "Status updated successfully!",
      });

  } catch (error) {
      console.error('Error while updating the delivery status:', error);
      res.status(500).json({
          success: false,
          message: 'An error occurred while updating the delivery status',
          error,
      });
  }
};



const getAllMealPlans = async (req, res) => {
  try {
    console.log("Get all meal Plan ")
    const {tenantId} = req.body;
    const { MealPlan } = req.models; // Ensure models exist
    console.log("Get all meal Plan ",tenantId)

    // const cacheKey = `mealPlan:${tenantId}`; // Unique key for caching
    // const cachedData = await redisClient.get(cacheKey);
    // if (cachedData) {
    //     console.log("Cache Hit: Returning Cached Data");
    //     return res.status(200).json(JSON.parse(cachedData)); // Return cached response
    // }
    // console.log("Cache Miss: Fetching from MongoDB");



    const mealPlans = await MealPlan.find({ tenantId, isActive: true });

    console.log("Get all meal Plan ", mealPlans)
    console.log("All meal plans for tenant (including inactive):", await MealPlan.find({ tenantId }));
    console.log("Active meal plans for tenant:", mealPlans);

    if (!mealPlans || mealPlans.length === 0) {
      return res.status(404).json({ success: false, message: 'No meal plans found' });
    }

    const data = { success: true, data: mealPlans }; // Ensure response matches API format
    // await redisClient.set(cacheKey, JSON.stringify(data), { EX: 600 });

    res.status(200).json({ success: true, data: mealPlans });
  } catch (error) {
    console.error('Error fetching meal plans:', error);
    res.status(500).json({ success: false, message: 'Server error while fetching meal plans' });
  }
};

const getAllMealPlans2 = async (req, res) => {
  try {
    console.log("Get all meal Plan 2 hitted");
    // Use referral tenant when user has no tenant yet (e.g. signed up with referral code)
    let tenantId = req.user.tenantId || req.user.referralTenantId || null;
    const { MealPlan } = req.models; // Ensure models exist
    if (tenantId && typeof tenantId === 'string') {
      tenantId = new mongoose.Types.ObjectId(tenantId);
    }
    console.log("Get all meal Plan ", tenantId);

    if (!tenantId) {
      return res.status(200).json({ success: true, data: [], tenantId: null });
    }

    const cacheKey = `mealPlan:${tenantId}`; // Unique key for caching
        
    // 1. Check if data is in Redis
    // const cachedData = await redisClient.get(cacheKey);
    // if (cachedData) {
    //     console.log("Cache Hit: Returning Cached Data");
    //     return res.status(200).json(JSON.parse(cachedData)); // Return cached response
    // }
    // console.log("Cache Miss: Fetching from MongoDB");

    // Only fetch active meal plans for users
    const allMealPlans = await MealPlan.find({ tenantId });

    console.log("Get all meal Plan ", allMealPlans)
    // console.log("All meal plans for tenant (including inactive):", await MealPlan.find({ tenantId }));
    // console.log("Active meal plans for tenant:", mealPlans);

    if (!allMealPlans || allMealPlans.length === 0) {
      return res.status(200).json({ success: true, data: [], tenantId });
    }

    // const data =mealPlans
    // 2. Store data in Redis (Set Expiry for 10 minutes)
    // await redisClient.set(cacheKey, JSON.stringify(data), {
      // EX: 600, // Expire after 600 seconds (10 minutes)
    // });
    //write a code i wihc i will show all the meal plan that has isActive true
    const mealPlans = allMealPlans.filter(mp => mp?.isActive === true); // Filter for meal plans where isActive is explicitly set to true
    console.log("Active meal plans for tenant:", mealPlans);

    const data = { success: true, data: mealPlans }; // Ensure response matches API format
    // await redisClient.set(cacheKey, JSON.stringify(data), { EX: 600 });

    res.status(200).json({ success: true, data: mealPlans,tenantId });
  } catch (error) {
    console.error('Error fetching meal plans:', error);
    res.status(500).json({ success: false, message: 'Server error while fetching meal plans' });
  }
};


const clearTiffinModal = async (req, res) => {
  try {
      console.log("clearTiffinModal Hit!")
      const userId = req.user.id; // Assuming user ID is available in req.user after authentication

      const { User } = req.models; // Use tenant-specific Delivery and User models

      // Update the user's showTiffinModal field to an empty array
      const updatedUser = await User.findByIdAndUpdate(
          userId,
          { $set: { showTiffinModal: [] } },
          { new: true } // Return the updated document
      );

      if (!updatedUser) {
          return res.status(404).json({ success: false, message: "User not found" });
      }

      return res.status(200).json({
          success: true,
          message: "Tiffin modal cleared successfully",
          user: updatedUser,
      });
  } catch (error) {
      console.error("Error clearing tiffin modal:", error);
      return res.status(500).json({
          success: false,
          message: "Internal Server Error",
      });
  }
};



// Example path: controllers/mealHistoryController.js

const getMealDeliveryHistory = async (req, res) => {
    try {
        const userId = req.user.id; 
        console.log(`Fetching delivery history for User ID: ${userId}`);

      const { User,Delivery } = req.models; 

        if (!Delivery) {
            console.error("Delivery model not found on request object.");
            return res.status(500).json({
                success: false,
                message: "Internal server error: Delivery model not available.",
            });
        }
        const query = {
            customer: userId,
        };

        const options = {
            sort: { date: -1 },
            limit: 40, 
        };

        // 5. Execute the query
        const deliveryHistory = await Delivery.find(query, null, options)
            .lean() // Use .lean() for faster query results as it returns plain JavaScript objects
            .exec();

        // 6. Handle the result
        if (!deliveryHistory || deliveryHistory.length === 0) {
            console.log(`No delivery history found for user ${userId}.`);
            return res.status(200).json({
                success: true,
                message: "No meal delivery history found for this user.",
                data: [],
            });
        }

        console.log(`Successfully retrieved ${deliveryHistory.length} deliveries.`);
        console.log(deliveryHistory);
        
        return res.status(200).json({
            success: true,
            message: "Meal delivery history retrieved successfully.",
            count: deliveryHistory.length,
            data: deliveryHistory,
        });

    } catch (error) {
        console.error("Error fetching meal delivery history:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve meal delivery history.",
            error: error.message,
        });
    }
};

/**
 * GET tiffin deduction history for the logged-in user (Transaction type=deduction).
 * Used in Meal History for self-delivery tiffin users to show when money was deducted for which meal.
 */
const getTiffinDeductionHistory = async (req, res) => {
    try {
        const userId = req.user.id;
        const { Transaction } = req.models;
        if (!Transaction) {
            return res.status(200).json({ success: true, data: [] });
        }
        const mongoose = require('mongoose');
        const list = await Transaction.find({
            user: new mongoose.Types.ObjectId(userId),
            type: 'deduction',
        })
            .sort({ date: -1 })
            .limit(60)
            .lean();
        const data = list.map((t) => ({
            _id: t._id,
            amount: t.amount,
            mealType: t.mealType || '',
            mealDate: t.mealDate || '',
            date: t.date,
            description: t.description,
        }));
        return res.status(200).json({ success: true, data });
    } catch (error) {
        console.error('Error fetching tiffin deduction history:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to retrieve deduction history.',
            error: error.message,
        });
    }
};

module.exports = { getMealDeliveryHistory, getTiffinDeductionHistory, clearTiffinModal,getAllMealPlans2,getAllMealPlans,purchaseMealPlan,updateDeliveryStatus,closeTiffinModal,getDeliverUserData,notifyCustomerTiffin,getDeliveryDetails,optOutMeal,getNotCollectedDeliveriesByUserId,updateDeliveryCollectionStatus };
