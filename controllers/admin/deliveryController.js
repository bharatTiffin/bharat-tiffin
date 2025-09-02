
const mongoose = require('mongoose');
const UserSchema = require("../../models/stateSpecific/User");
const CreditSchema = require("../../models/stateSpecific/Credit");
const MealPlanSchema = require("../../models/stateSpecific/MealPlan");
const MealPrefSchema = require("../../models/stateSpecific/MealPref");
const DeliverySchema = require("../../models/stateSpecific/Delivery");
const Tenant = require("../../models/superAdmin/Tenants");

// const admin = require("firebase-admin");
const admin = require('../../index');
const redisClient = require("../../config/redisClient")


// const getDeliveryUsers = async (req, res) => {
//     try {
//         const {tenantId} = req.user;
//         const User = req.dbConnection.model("User", UserSchema);

//         if (!tenantId) {
//             return res.status(400).json({
//                 success: false,
//                 message: "Tenant ID is required.",
//             });
//         }
        
      

//         const cacheKey = `deliveryUsers:${tenantId}`; // Unique cache key for each tenant
//         // Check Redis cache first
//         const cachedData = await redisClient.get(cacheKey);
//         if (cachedData) {
//           console.log("Cache Hit: Returning Cached Data of DeliveryUsers");
//           return res.status(200).json({ data: JSON.parse(cachedData), cached: true });
//         }
//         console.log("Cache Miss: getDeliveryUsers Fetching from MongoDB");


//         // Fetch users with role 'delivery'
//         const deliveryUsers = await User.find({ role: 'delivery', tenantId: tenantId });
        

//         const data = deliveryUsers;
//         // 2. Store data in Redis (Set Expiry for 10 minutes)
//         await redisClient.set(cacheKey, JSON.stringify(data), {
//             EX: 600, // Expire after 600 seconds (10 minutes)
//         });
//         console.log("customers:",deliveryUsers)
//         // Send the response with the fetched users
//         res.status(200).json({
//             success: true,
//             message: 'Delivery users retrieved successfully',
//             data: deliveryUsers,
//         });
//     } catch (error) {
//         // Handle any errors during the operation
//         console.error('Error fetching delivery users:', error);
//         res.status(500).json({
//             success: false,
//             message: 'An error occurred while fetching delivery users',
//         });
//     }
// };


const getDeliveryUsers = async (req, res) => {
    try {
        const {tenantId} = req.user;
        const User = req.dbConnection.model("User", UserSchema);

        if (!tenantId) {
            return res.status(400).json({
                success: false,
                message: "Tenant ID is required.",
            });
        } 
        
      

        const cacheKey = `deliveryUsers:${tenantId}`; // Unique cache key for each tenant
        // Check Redis cache first
        const cachedData = await redisClient.get(cacheKey);
        if (cachedData) {
          console.log("Cache Hit: Returning Cached Data of DeliveryUsers");
          return res.status(200).json({ data: JSON.parse(cachedData), cached: true });
        }
        console.log("Cache Miss: getDeliveryUsers Fetching from MongoDB");


        // Fetch users with role 'delivery'
        const deliveryUsers = await User.find({ role: 'delivery', tenantId: tenantId });
        

        const data = deliveryUsers;
        // 2. Store data in Redis (Set Expiry for 10 minutes)
        await redisClient.set(cacheKey, JSON.stringify(data), {
            EX: 600, // Expire after 600 seconds (10 minutes)
        });
        console.log("customers:",deliveryUsers)
        // Send the response with the fetched users
        res.status(200).json({
            success: true,
            message: 'Delivery users retrieved successfully',
            data: deliveryUsers,
        });
    } catch (error) {
        // Handle any errors during the operation
        console.error('Error fetching delivery users:', error);
        res.status(500).json({
            success: false,
            message: 'An error occurred while fetching delivery users',
        });
    }
};


const getTiffinSystemCustomers = async (req, res) => {
    try {
        const User = req.dbConnection.model("User", UserSchema);
        const Credit = req.dbConnection.model("Credit", CreditSchema);
        const MealPlan = req.dbConnection.model("MealPlan", MealPlanSchema);

        const {tenantId} = req.user;

        const cacheKey = `tiffinSystemCustomers:${tenantId}`; // Unique cache key for each tenant
        // Check Redis cache first
        const cachedData = await redisClient.get(cacheKey);
        if (cachedData) {
          console.log("Cache Hit: Returning Cached Data of tiffinSystemCustomers");
          return res.status(200).json({ data: JSON.parse(cachedData), cached: true });
        }
        console.log("Cache Miss: Fetching getTiffinSystemCustomers from MongoDB");

        // Step 1: Get all users with role "customer"
        // const customers = await User.find({ role: "guest" }).select("_id");
        const customers = await User.find({ role: { $in: ["guest", "customer"] },tenantId }).select("_id");

        console.log("customers: ",customers)


        if (customers.length === 0) {
            return res.status(404).json({
                success: false,
                message: "No customers found",
            });
        }

        // Step 2: Extract customer IDs
        const customerIds = customers.map((customer) => customer._id);

        console.log("customerIds: ",customerIds)


        // Step 3: Find credits of customers who have a valid "Tiffin System" meal plan
        const credits = await Credit.find({
            user: { $in: customerIds },
            // mealPlanExpiryDate: { $gte: new Date() }, // Ensure plan is still valid
        }).populate({
            path: "mealPlan",
            // match: { type: "Tiffin System" }, // Only include meal plans with type 'Tiffin System'
        });

        console.log("credits: ",credits)
        

        // Step 4: Filter customers who have valid credits for Tiffin System
        const validCredits = credits.filter(
            (credit) => credit.mealPlan && credit.availableCredits >= 1
        );

        console.log("validCredits: ",validCredits)
        

        if (validCredits.length === 0) {
            return res.status(200).json({
                success: false,
                message: "No customers found with a valid Tiffin System meal plan",
            });
        }

        // Step 5: Retrieve complete customer details with remaining credits
        const result = await Promise.all(
            validCredits.map(async (credit) => {
                const user = await User.findById(credit.user); // Get user details
                return {
                    ...user.toObject(), // Convert Mongoose document to plain object
                    remainingCredits: credit.availableCredits, // Include remaining credits
                    mealPlanExpiryDate: credit.mealPlanExpiryDate, // Include expiry date
                };
            })
        );

        if(1){
            const customers=result;
            await redisClient.set(cacheKey, JSON.stringify(customers), {
                EX: 600, // Expire after 600 seconds (10 minutes)
            });
        }

        return res.status(200).json({
            success: true,
            message: "Customers retrieved successfully",
            customers: result,
        });
    } catch (error) {
        console.error("Error fetching customers:", error);
        return res.status(500).json({
            success: false,
            message: "Server error, please try again later",
        });
    }
};



// const assignDelivery = async (req, res) => {
//     console.log("Assign delivery hit");

    
//     const { tenantId } = req.user;
//     const cacheKey = `deliveries:${tenantId}`; // Unique cache key for Redis
//     if(cacheKey){
//         await redisClient.del(cacheKey);
//         console.log(`Deleted cache for tenant: ${tenantId}`);
//     }
//     const cacheKey2 = `dashboard:${tenantId}`;
//     await redisClient.del(cacheKey2);
//     console.log("Deleting the cache of this of dashbaord to have new deliveries count: ",tenantId)
        

//     try {
//         const User = req.dbConnection.model("User", UserSchema);
//         const Delivery = req.dbConnection.model("Delivery", DeliverySchema);
//         const Credit = req.dbConnection.model("Credit", CreditSchema);

//         const customerAssignments = req.body; // Array of {customerId, deliveryPersonId, status, date}
//         console.log("TenantId: ",tenantId);
//         if (!tenantId) {
//             return res.status(400).json({ message: "Tenant ID is missing in request" });
//         }
//         if (!customerAssignments || customerAssignments.length === 0) {
//             return res.status(400).json({ message: 'No customer assignments provided' });
//         }

//         const objectIdTenantId = new mongoose.Types.ObjectId(tenantId);
//         // const tenant = await Tenant.findById(objectIdTenantId);
//         const tenant = await Tenant.findOne({ tenantId: new mongoose.Types.ObjectId(tenantId) });

//         // 🟢 Check if plan is expired
//         const today = new Date();
//         console.log("today: ",today);
//         console.log("tenant.planExpiry: ",tenant.planExpiry);
//         if (tenant.planExpiry && new Date(tenant.planExpiry) < today) {
//             console.log("Renew karva lo!");
//             return res.status(402).json({
//                 error: true,
//                 // message: "Subscription expired. Please renew your plan to assign deliveries.",
//                 message: "Please Contact us at bharattiffin.help@gmail.com to resolve issue.",
//             });
//         }



//         // Ensure tenantId is converted correctly
//         // const objectIdTenantId = new mongoose.Types.ObjectId(tenantId);
        
//         // Fetch tenant
//         // const tenant = await Tenant.findById(objectIdTenantId);
//         // const tenant = await Tenant.find({});
//         // const tenant = await Tenant.findOne({ _id: objectIdTenantId }); // findOne instead of find
//         console.log("Tenant found: ", tenant);
//         if (!tenant) {
//             return res.status(404).json({ message: "Tenant not found" });
//         }

//         const { planType } = tenant;
//         console.log("Plan type: ",tenant);
//         let maxDeliveries = 0;

//         if (planType === "starter") maxDeliveries = 15;
//         else if (planType === "professional") maxDeliveries = 200;
//         else if (planType === "enterprise") maxDeliveries = Infinity; // No restriction

//         const startOfDay = new Date();
//         startOfDay.setHours(0, 0, 0, 0);  // Start of today (00:00 AM)
//         const endOfDay = new Date();
//         endOfDay.setHours(23, 59, 59, 999);  // End of today (11:59 PM)
            
//         const deliveryCount = await Delivery.countDocuments({ 
//             tenantId, 
//             createdAt: { $gte: startOfDay, $lte: endOfDay } 
//         });

//         console.log("deliveryCount + customerAssignments.length: ",deliveryCount + customerAssignments.length);
//         // 🟢 Check if the new deliveries exceed the allowed limit
//         if (deliveryCount + customerAssignments.length > maxDeliveries) {
//             console.log("Max deliveries reached!");
//             // return res.status(400).json({error: true,message: `You can only assign ${maxDeliveries} deliveries per day for Plan ${planType}.` });
//             return res.status(400).json({error: true,message: `You can only assign maximum ${maxDeliveries} deliveries per day` });
//         }

//         // Group deliveries by customerId to count how many each customer has
//         const customerDeliveryCounts = {};
//         for (const { customerId } of customerAssignments) {
//             customerDeliveryCounts[customerId] = (customerDeliveryCounts[customerId] || 0) + 1;
//         }

//         // Fetch all relevant customers and their credit details in one query
//         const customerIds = Object.keys(customerDeliveryCounts);
//         const customers = await User.find({ _id: { $in: customerIds } });
//         const credits = await Credit.find({ user: { $in: customerIds } });

//         // Map customer and credit data for quick lookup
//         const customerMap = Object.fromEntries(customers.map(c => [c._id.toString(), c]));
//         const creditMap = Object.fromEntries(credits.map(c => [c.user.toString(), c.availableCredits || 0]));

//         const insufficientCredits = [];

//         for (const customerId of customerIds) {
//             const requiredCredits = customerDeliveryCounts[customerId];
//             const availableCredits = creditMap[customerId] || 0;

//             if (availableCredits < requiredCredits) {
//                 insufficientCredits.push(`${customerMap[customerId]?.name || 'Unknown'} (${customerId}) has only ${availableCredits} credits left.`);
//             }
//         }

//         if (insufficientCredits.length > 0) {
//             return res.status(400).json({
//                 message: "Cannot assign delivery. The following customers have insufficient credits:",
//                 details: insufficientCredits,
//             });
//         }

//         // Assign deliveries
//         const savedDeliveries = [];
//         const deliveryNotifications = {};

//         for (const { customerId, deliveryPersonId, status = 'Pending', date } of customerAssignments) {
//             if (!customerMap[customerId]) {
//                 return res.status(404).json({ message: `Customer with ID ${customerId} not found` });
//             }

//             const deliveryPerson = await User.findById(deliveryPersonId);
//             if (!deliveryPerson) {
//                 return res.status(404).json({ message: `Delivery person with ID ${deliveryPersonId} not found` });
//             }

//             const newDelivery = new Delivery({
//                 customer: customerId,
//                 deliveryPerson: deliveryPersonId,
//                 status,
//                 date,
//                 tenantId,
//             });

//             savedDeliveries.push(await newDelivery.save());

//             if (deliveryPerson.fcmToken) {
//                 if (!deliveryNotifications[deliveryPersonId]) {
//                     deliveryNotifications[deliveryPersonId] = {
//                         fcmToken: deliveryPerson.fcmToken,
//                         assignments: [],
//                     };
//                 }
//                 deliveryNotifications[deliveryPersonId].assignments.push({
//                     customerName: customerMap[customerId]?.name || 'Unknown',
//                     date,
//                 });
//             }
//         }

//         // Send notifications
//         const notificationPromises = Object.values(deliveryNotifications).map(async ({ fcmToken, assignments }) => {
//             const message = {
//                 notification: {
//                     title: 'New Delivery Assignments',
//                     body: `You have ${assignments.length} new delivery assignments.`,
//                 },
//                 token: fcmToken,
//             };

//             // try {
//             //     await admin.messaging().send(message);
//             // } catch (error) {
//             //     console.error('Error sending notification:', error);
//             // }

//             try {
//               await admin.messaging().send(message);
//               console.log("Notification sent successfully");
//             } catch (notificationError) {
//               console.error("Failed to send notification, but continuing:", notificationError);
//             }
            
//         });

//         await Promise.all(notificationPromises);

//         res.status(201).json({
//             message: 'Deliveries assigned successfully and notifications sent.',
//             deliveries: savedDeliveries,
//         });

//     } catch (err) {
//         console.error('Error in assignDelivery:', err);
//         res.status(500).json({ message: 'Server error' });
//     }
// };



const { Expo } = require('expo-server-sdk');
require('dotenv').config();

const expo = new Expo({ accessToken: process.env.EXPO_ACCESS_TOKEN });

// const assignDelivery = async (req, res) => {
//   console.log("Assign delivery hit");

//   const { tenantId } = req.user;
//   const cacheKey = `deliveries:${tenantId}`;
//   const cacheKey2 = `dashboard:${tenantId}`;

//   try {
//     // Clear relevant cache
//     await Promise.all([
//       redisClient.del(cacheKey),
//       redisClient.del(cacheKey2),
//     ]);
//     console.log(`Deleted cache keys for tenant: ${tenantId}`);

//     const User = req.dbConnection.model("User", UserSchema);
//     const Delivery = req.dbConnection.model("Delivery", DeliverySchema);
//     const Credit = req.dbConnection.model("Credit", CreditSchema);

//     const customerAssignments = req.body;
//     if (!tenantId) return res.status(400).json({ message: "Tenant ID is missing" });
//     if (!customerAssignments || customerAssignments.length === 0) {
//       return res.status(400).json({ message: 'No customer assignments provided' });
//     }

//     // Fetch tenant and check plan
//     const tenant = await Tenant.findOne({ tenantId: new mongoose.Types.ObjectId(tenantId) });
//     if (!tenant) return res.status(404).json({ message: "Tenant not found" });

//     const today = new Date();
//     if (tenant.planExpiry && new Date(tenant.planExpiry) < today) {
//       return res.status(402).json({
//         error: true,
//         message: "Please Contact us at bharattiffin.help@gmail.com to resolve issue.",
//       });
//     }

//     let maxDeliveries = 0;
//     const { planType } = tenant;
//     if (planType === "starter") maxDeliveries = 15;
//     else if (planType === "professional") maxDeliveries = 200;
//     else if (planType === "enterprise") maxDeliveries = Infinity;

//     // Count today's deliveries
//     const startOfDay = new Date();
//     startOfDay.setHours(0, 0, 0, 0);
//     const endOfDay = new Date();
//     endOfDay.setHours(23, 59, 59, 999);

//     const deliveryCount = await Delivery.countDocuments({
//       tenantId,
//       createdAt: { $gte: startOfDay, $lte: endOfDay }
//     });

//     if (deliveryCount + customerAssignments.length > maxDeliveries) {
//       return res.status(400).json({
//         error: true,
//         message: `You can only assign maximum ${maxDeliveries} deliveries per day`
//       });
//     }

//     // Group deliveries by customerId
//     const customerDeliveryCounts = {};
//     for (const { customerId } of customerAssignments) {
//       customerDeliveryCounts[customerId] = (customerDeliveryCounts[customerId] || 0) + 1;
//     }

//     const customerIds = Object.keys(customerDeliveryCounts);
//     const customers = await User.find({ _id: { $in: customerIds } });
//     const credits = await Credit.find({ user: { $in: customerIds } });

//     const customerMap = Object.fromEntries(customers.map(c => [c._id.toString(), c]));
//     const creditMap = Object.fromEntries(credits.map(c => [c.user.toString(), c.availableCredits || 0]));

//     const insufficientCredits = [];
//     for (const customerId of customerIds) {
//       const requiredCredits = customerDeliveryCounts[customerId];
//       const availableCredits = creditMap[customerId] || 0;
//       if (availableCredits < requiredCredits) {
//         insufficientCredits.push(`${customerMap[customerId]?.name || 'Unknown'} (${customerId}) has only ${availableCredits} credits.`);
//       }
//     }

//     if (insufficientCredits.length > 0) {
//       return res.status(400).json({
//         message: "Cannot assign delivery. The following customers have insufficient credits:",
//         details: insufficientCredits,
//       });
//     }

//     // Save deliveries and notify delivery persons
//     const savedDeliveries = [];
//     for (const { customerId, deliveryPersonId, status = 'Pending', date, mealItem  } of customerAssignments) {
//       if (!customerMap[customerId]) return res.status(404).json({ message: `Customer with ID ${customerId} not found` });

//       const deliveryPerson = await User.findById(deliveryPersonId);
//       if (!deliveryPerson) return res.status(404).json({ message: `Delivery person with ID ${deliveryPersonId} not found` });

//       const newDelivery = new Delivery({
//         customer: customerId,
//         deliveryPerson: deliveryPersonId,
//         status,
//         date,
//         tenantId,
//         mealOrder: mealItem,
//       });

//       const saved = await newDelivery.save();
//       savedDeliveries.push(saved);

//       // Notify delivery person if pushToken exists
//       const pushToken = deliveryPerson.fcmToken;
//       if (pushToken) {
//         if (pushToken.startsWith('ExponentPushToken')) {
//           if (!Expo.isExpoPushToken(pushToken)) {
//             console.warn(`Invalid Expo push token for delivery person ${deliveryPerson.name}`);
//             continue;
//           }
//           const expoMessage = [{
//             to: pushToken,
//             sound: 'default',
//             title: 'New Delivery Assigned',
//             body: `You have a new delivery to ${customerMap[customerId].name}`,
//             data: { deliveryId: saved._id.toString() },
//           }];
//           try {
//             const tickets = await expo.sendPushNotificationsAsync(expoMessage);
//             console.log("Expo notification sent:", tickets);
//           } catch (expoError) {
//             console.error("Expo notification error:", expoError);
//           }
//         } else {
//           const fcmMessage = {
//             notification: {
//               title: 'New Delivery Assigned',
//               body: `You have a new delivery to ${customerMap[customerId].name}`,
//             },
//             data: { deliveryId: saved._id.toString() },
//             token: pushToken,
//           };
//           try {
//             const fcmResponse = await admin.messaging().send(fcmMessage);
//             console.log("FCM notification sent:", fcmResponse);
//           } catch (fcmError) {
//             console.error("FCM notification error:", fcmError);
//           }
//         }
//       }
//     }

//     res.status(200).json({
//       success: true,
//       message: `${savedDeliveries.length} deliveries assigned successfully.`,
//       deliveries: savedDeliveries,
//     });

//   } catch (error) {
//     console.error("Error in assignDelivery", error);
//     res.status(500).json({
//       success: false,
//       message: "An error occurred while assigning deliveries",
//     });
//   }
// };

const assignDelivery = async (req, res) => {
  console.log("Assign delivery hit");

  const { tenantId } = req.user;
  const cacheKey = `deliveries:${tenantId}`;
  const cacheKey2 = `dashboard:${tenantId}`;

  try {
    // Clear relevant cache
    await Promise.all([
      redisClient.del(cacheKey),
      redisClient.del(cacheKey2),
    ]);
    console.log(`Deleted cache keys for tenant: ${tenantId}`);

    const User = req.dbConnection.model("User", UserSchema);
    const Delivery = req.dbConnection.model("Delivery", DeliverySchema);
    const Credit = req.dbConnection.model("Credit", CreditSchema);

    const customerAssignment = req.body;
    const { mealPrefId, mealItem } = req.body[0];
    console.log("mealPrefId, mealItem: ", mealPrefId, mealItem);

    if (mealPrefId && mealItem && customerAssignment.length === 1) {
      console.log("Removing meal item(s) from MealPref since assignment came from preferences");
    
      const MealPref = req.dbConnection.model("MealPref", MealPrefSchema);
      const mealPrefDoc = await MealPref.findById(mealPrefId);
    
      if (mealPrefDoc) {
        // Loop through all items sent from frontend
        mealItem.forEach(mealStr => {
          const mealToRemove = mealStr.split(' ')[0]; // e.g., "A (Breakfast)" → "A"
          console.log("mealToRemove:", mealToRemove);
        
          mealPrefDoc.mealPref = mealPrefDoc.mealPref.filter(item => {
            const mainName = item.split(' ')[0];
            return mainName !== mealToRemove;
          });
        });
      
        if (mealPrefDoc.mealPref.length === 0) {
          await MealPref.findByIdAndDelete(mealPrefId);
          console.log(`MealPref ${mealPrefId} deleted as it became empty.`);
        } else {
          await mealPrefDoc.save();
          console.log(`MealPref ${mealPrefId} updated after removing item(s).`);
        }
      }
    }




    const customerAssignments = req.body;
    if (!tenantId) return res.status(400).json({ message: "Tenant ID is missing" });
    if (!customerAssignments || customerAssignments.length === 0) {
      return res.status(400).json({ message: 'No customer assignments provided' });
    }

    // Fetch tenant and check plan
    const tenant = await Tenant.findOne({ tenantId: new mongoose.Types.ObjectId(tenantId) });
    if (!tenant) return res.status(404).json({ message: "Tenant not found" });

    const today = new Date();
    if (tenant.planExpiry && new Date(tenant.planExpiry) < today) {
      return res.status(402).json({
        error: true,
        message: "Please Contact us at bharattiffin.help@gmail.com to resolve issue.",
      });
    }

    let maxDeliveries = 0;
    const { planType } = tenant;
    if (planType === "starter") maxDeliveries = 15;
    else if (planType === "professional") maxDeliveries = 200;
    else if (planType === "enterprise") maxDeliveries = Infinity;

    // Count today's deliveries
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    const deliveryCount = await Delivery.countDocuments({
      tenantId,
      createdAt: { $gte: startOfDay, $lte: endOfDay }
    });

    if (deliveryCount + customerAssignments.length > maxDeliveries) {
      return res.status(400).json({
        error: true,
        message: `You can only assign maximum ${maxDeliveries} deliveries per day`
      });
    }

    // Group deliveries by customerId
    const customerDeliveryCounts = {};
    for (const { customerId } of customerAssignments) {
      customerDeliveryCounts[customerId] = (customerDeliveryCounts[customerId] || 0) + 1;
    }

    const customerIds = Object.keys(customerDeliveryCounts);
    const customers = await User.find({ _id: { $in: customerIds } });
    const credits = await Credit.find({ user: { $in: customerIds } });

    const customerMap = Object.fromEntries(customers.map(c => [c._id.toString(), c]));
    const creditMap = Object.fromEntries(credits.map(c => [c.user.toString(), c.availableCredits || 0]));

    const insufficientCredits = [];
    for (const customerId of customerIds) {
      const requiredCredits = customerDeliveryCounts[customerId];
      const availableCredits = creditMap[customerId] || 0;
      if (availableCredits < requiredCredits) {
        insufficientCredits.push(`${customerMap[customerId]?.name || 'Unknown'} (${customerId}) has only ${availableCredits} credits.`);
      }
    }

    if (insufficientCredits.length > 0) {
      return res.status(400).json({
        message: "Cannot assign delivery. The following customers have insufficient credits:",
        details: insufficientCredits,
      });
    }

    // Save deliveries and notify delivery persons
    const savedDeliveries = [];
    for (const { customerId, deliveryPersonId, status = 'Pending', date, mealItem  } of customerAssignments) {
      if (!customerMap[customerId]) return res.status(404).json({ message: `Customer with ID ${customerId} not found` });

      const deliveryPerson = await User.findById(deliveryPersonId);
      if (!deliveryPerson) return res.status(404).json({ message: `Delivery person with ID ${deliveryPersonId} not found` });

      const newDelivery = new Delivery({
        customer: customerId,
        deliveryPerson: deliveryPersonId,
        status,
        date,
        tenantId,
        mealOrder: mealItem,
      });

      const saved = await newDelivery.save();
      savedDeliveries.push(saved);

      // Notify delivery person if pushToken exists
      const pushToken = deliveryPerson.fcmToken;
      if (pushToken) {
        if (pushToken.startsWith('ExponentPushToken')) {
          if (!Expo.isExpoPushToken(pushToken)) {
            console.warn(`Invalid Expo push token for delivery person ${deliveryPerson.name}`);
            continue;
          }
          const expoMessage = [{
            to: pushToken,
            sound: 'default',
            title: 'New Delivery Assigned',
            body: `You have a new delivery to ${customerMap[customerId].name}`,
            data: { deliveryId: saved._id.toString() },
          }];
          try {
            const tickets = await expo.sendPushNotificationsAsync(expoMessage);
            console.log("Expo notification sent:", tickets);
          } catch (expoError) {
            console.error("Expo notification error:", expoError);
          }
        } else {
          const fcmMessage = {
            notification: {
              title: 'New Delivery Assigned',
              body: `You have a new delivery to ${customerMap[customerId].name}`,
            },
            data: { deliveryId: saved._id.toString() },
            token: pushToken,
          };
          try {
            const fcmResponse = await admin.messaging().send(fcmMessage);
            console.log("FCM notification sent:", fcmResponse);
          } catch (fcmError) {
            console.error("FCM notification error:", fcmError);
          }
        }
      }
    }

    res.status(200).json({
      success: true,
      message: `${savedDeliveries.length} deliveries assigned successfully.`,
      deliveries: savedDeliveries,
    });

  } catch (error) {
    console.error("Error in assignDelivery", error);
    res.status(500).json({
      success: false,
      message: "An error occurred while assigning deliveries",
    });
  }
};


const getAllDeliveries = async (req, res) => {
    try {
        const Delivery = req.dbConnection.model("Delivery", DeliverySchema);
        const User = req.dbConnection.model("User", UserSchema);
        const tenantId = req.user.tenantId;
        if (!tenantId) {
            return res.status(400).json({
                success: false,
                message: "Tenant ID is required.",
            });
        }

              
        const cacheKey = `deliveries:${tenantId}`; // Unique cache key for Redis
    
        // Check Redis cache first
        const cachedData = await redisClient.get(cacheKey);
        if (cachedData) {
          console.log("Cache Hit: Returning Cached Data",cachedData);
          return res.status(200).json({ data: JSON.parse(cachedData), cached: true });
        }
        console.log("Cache Miss: Fetching getAllDeliveries from MongoDB");


        console.log("Fetching getAllDeliveries deliveries...");

        // Fetch all deliveries and populate customer and delivery person details
        const deliveries = await Delivery.find({ tenantId })
            .populate('customer', 'name email contact') 
            .populate('deliveryPerson', 'name email contact')
            .exec();
        

        if (!deliveries.length) {
            return res.status(200).json({
                success: false,
                message: "No deliveries found.",
            });
        }

        // Organize deliveries by delivery person
        const deliveryPersonList = deliveries.reduce((acc, delivery) => {
            const { _id,deliveryPerson, customer, status, collectionStatus, date, feedback } = delivery;

            if (!deliveryPerson || !customer) {
                return acc; // Skip if there's missing data
            }

            if (!acc[deliveryPerson._id]) {
                acc[deliveryPerson._id] = {
                    deliveryPerson: {
                        _id: deliveryPerson._id,
                        name: deliveryPerson.name,
                        email: deliveryPerson.email,
                        contact: deliveryPerson.contact
                    },
                    deliveries: []
                };
            }

            acc[deliveryPerson._id].deliveries.push({
                _id,
                customer: {
                    _id: customer._id,
                    name: customer.name,
                    email: customer.email,
                    contact: customer.contact,
                },
                status,
                collectionStatus,
                date,
                feedback: feedback || 'No Feedback',
                createdAt: delivery.createdAt,
                mealOrder: delivery.mealOrder || [],
            });

            return acc;
        }, {});

        // Convert the object to an array for structured response
        const structuredResponse = Object.values(deliveryPersonList);

        const deliveryPersons= structuredResponse;
        // 2. Store data in Redis (Set Expiry for 10 minutes)
        await redisClient.set(cacheKey, JSON.stringify(deliveryPersons), {
            EX: 600, // Expire after 600 seconds (10 minutes)
        });
        res.status(200).json({
            success: true,
            message: 'Deliveries fetched successfully',
            deliveryPersons: structuredResponse,
        });

    } catch (error) {
        console.error("Error fetching deliveries:", error);
        res.status(500).json({
            success: false,
            message: 'Server error, please try again later.',
        });
    }
};

const deleteDelivery = async (req, res) => {
    console.log("!2345")
    try {
      const { deliveryId, customerId,id } = req.params;
      const {tenantId}=req.user;
  
      if (!deliveryId || !customerId) {
        return res.status(400).json({ message: 'Delivery ID and Customer ID are required.' });
      }

      

      const cacheKey = `deliveries:${tenantId}`; // Unique cache key for Redis
      if(cacheKey){
          await redisClient.del(cacheKey);
          console.log(`Deleted cache for tenant: ${tenantId}`);
      }

      const cacheKey2 = `dashboard:${tenantId}`;
      await redisClient.del(cacheKey2);
      console.log("Deleting the cache of this new entering tenant: ",tenantId)
          

      const Delivery = req.dbConnection.model("Delivery", DeliverySchema);
    //   const delivery = await Delivery.findOneAndDelete({
    //     deliveryPerson: deliveryId,
    //     customer: customerId,
    //     tenantId
    //   });
    const delivery = await Delivery.findOneAndDelete({ _id: id, tenantId });
  
      if (!delivery) {
        return res.status(404).json({ message: 'Delivery not found.' });
      }
  
      res.status(200).json({ message: 'Delivery deleted successfully.' });
    } catch (error) {
      console.error('Error deleting delivery:', error);
      res.status(500).json({ message: 'Server error while deleting delivery.' });
    }
};


//Testing done working
const adminReportMissedTiffins = async(req,res)=>{
    try {
        const { tenantId } = req.user;
        const Delivery = req.dbConnection.model("Delivery", DeliverySchema);
        const User = req.dbConnection.model("User", UserSchema);

        if (!tenantId) {
            return res.status(400).json({ message: "Tenant ID is required" });
          }
      
        const cacheKey = `missedTiffins:${tenantId}`; // Unique cache key for Redis
    
        // Check Redis cache first
        const cachedData = await redisClient.get(cacheKey);
        if (cachedData) {
          console.log("Cache Hit: Returning Cached Data");
          return res.status(200).json({ data: JSON.parse(cachedData), cached: true });
        }
        console.log("Cache Miss: Fetching from MongoDB");


        // Query the Delivery collection to find all deliveries with status 'Missed'
        const missedDeliveries = await Delivery.find({  
            tenantId,
            $or: [
            { status: 'Missed' },
            { collectionStatus: 'Not Found' }
        ] })
            .populate('customer', 'name contact')  // Optionally populate customer details
            .populate('deliveryPerson', 'name contact'); // Optionally populate deliveryPerson details
        
        // Check if there are any missed deliveries
        if (missedDeliveries.length === 0) {
            return res.status(404).json({ message: 'No missed deliveries found' });
        }
        
        // 2. Store data in Redis (Set Expiry for 10 minutes)
        await redisClient.set(cacheKey, JSON.stringify(missedDeliveries), {
            EX: 600, // Expire after 600 seconds (10 minutes)
        });
        // Send the missed deliveries as a response
        return res.status(200).json(missedDeliveries);
    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: 'Server error' });
    }
}


//Testing done -Error -> FirebaseMessagingError: The registration token is not a valid FCM registration token
const refundCredits = async (req, res) => {
    console.log("1");
    const { deliveryId } = req.body;
    const { tenantId } = req.user;
    const Delivery = req.dbConnection.model("Delivery", DeliverySchema);
    const Credit = req.dbConnection.model("Credit", CreditSchema);
    const User = req.dbConnection.model("User", UserSchema);


    const cacheKey = `missedTiffins:${tenantId}`; // Unique cache key for Redis
    if(cacheKey){
        await redisClient.del(cacheKey);
        console.log(`Deleted cache for tenant: ${tenantId}`);
    }

    try {
        // Step 1: Fetch the delivery (Ensuring tenant security)
        const delivery = await Delivery.findOne({ _id: deliveryId, tenantId }).populate('customer');
        if (!delivery) {
            return res.status(404).json({ message: 'Delivery not found' });
        }

        // Check if the refund has already been processed
        if (delivery.isRefunded) {
            return res.status(400).json({ message: 'Refund already processed for this delivery' });
        }

        const customerId = delivery.customer._id;

    console.log("2");
        // Step 2: Update credits (Ensuring tenant security)
        const credit = await Credit.findOne({ user: customerId, tenantId });
        if (!credit) {
            return res.status(404).json({ message: 'Credit record not found' });
        }

        credit.availableCredits += 1;
        await credit.save();

        // Step 3: Fetch FCM token (Ensuring tenant security)
        const customer = await User.findOne({ _id: customerId, tenantId });
        if (!customer || !customer.fcmToken) {
            return res.status(404).json({ message: 'Customer or FCM token not found' });
        }
    console.log("3");
        // Step 4: Send notification
        const message = {
            notification: {
                title: 'Credit Refunded',
                body: '1 credit has been refunded to your account successfully!',
            },
            data: {
                Message: "Refunded",
            },
            token: customer.fcmToken,
        };

    console.log("4");

        // await admin.messaging().send(message);
              try {
                await admin.messaging().send(message);
                console.log("Notification sent successfully");
              } catch (notificationError) {
                console.error("Failed to send notification, but continuing:", notificationError);
              }
        

    console.log("5");

        // Step 5: Mark refund as processed
        delivery.isRefunded = true;
        await delivery.save();

        res.status(200).json({ message: 'Credit refunded and notification sent successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Internal server error', error: error.message });
    }
};




module.exports = { getDeliveryUsers,getTiffinSystemCustomers, assignDelivery, getAllDeliveries,deleteDelivery,adminReportMissedTiffins,refundCredits};
