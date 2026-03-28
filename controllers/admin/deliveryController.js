
const mongoose = require('mongoose');
const UserSchema = require("../../models/stateSpecific/User");
const CreditSchema = require("../../models/stateSpecific/Credit");
const MealPlanSchema = require("../../models/stateSpecific/MealPlan");
const MealPrefSchema = require("../../models/stateSpecific/MealPref");
const DeliverySchema = require("../../models/stateSpecific/Delivery");
const Tenant = require("../../models/superAdmin/Tenants");

// const admin = require("firebase-admin");
const admin = require('../../index');
// const redisClient = require("../../config/redisClient")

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
        
      

        // const cacheKey = `deliveryUsers:${tenantId}`; // Unique cache key for each tenant
        // const cachedData = await redisClient.get(cacheKey);
        // if (cachedData) {
        //   console.log("Cache Hit: Returning Cached Data of DeliveryUsers");
        //   return res.status(200).json({ data: JSON.parse(cachedData), cached: true });
        // }
        // console.log("Cache Miss: getDeliveryUsers Fetching from MongoDB");


        // Fetch users with role 'delivery'
        const deliveryUsers = await User.find({ role: 'delivery', tenantId: tenantId });
        

        const data = deliveryUsers;
        // 2. Store data in Redis (Set Expiry for 10 minutes)
        // await redisClient.set(cacheKey, JSON.stringify(data), {
        //     EX: 600, // Expire after 600 seconds (10 minutes)
        // });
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

        // Step 1: Get all users with role "guest" or "customer"
        const customers = await User.find({ 
            role: { $in: ["guest", "customer"] },
            tenantId 
        }).select("_id");

        console.log("customers: ", customers);

        if (customers.length === 0) {
            return res.status(200).json({
                success: true,
                message: "No customers found",
                customers: [],
            });
        }

        // Step 2: Extract customer IDs
        const customerIds = customers.map((customer) => customer._id);

        console.log("customerIds: ", customerIds);

        // Step 3: Find credits where INR balance > 0 (NOT checking availableCredits anymore)
        const credits = await Credit.find({
            user: { $in: customerIds },
            inrBalance: { $gt: 0 }, // 🆕 CHANGED: Check INR balance instead of credits
        }).populate({
            path: "mealPlan",
        });

        console.log("credits: ", credits);

        // Step 4: Filter customers who have INR balance > 0
        const validCredits = credits.filter(
            (credit) => credit.inrBalance > 0 // 🆕 CHANGED: Check INR balance
        );

        console.log("validCredits: ", validCredits);

        if (validCredits.length === 0) {
            return res.status(200).json({
                success: false,
                message: "No customers found with INR balance",
            });
        }

        // Step 5: Retrieve complete customer details with INR balance
        const result = await Promise.all(
            validCredits.map(async (credit) => {
                const user = await User.findById(credit.user);
                return {
                    ...user.toObject(),
                    inrBalance: credit.inrBalance, // 🆕 CHANGED: Return INR balance instead of credits
                    mealPlanExpiryDate: credit.mealPlanExpiryDate,
                };
            })
        );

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


const { Expo } = require('expo-server-sdk');
require('dotenv').config();

const expo = new Expo({ accessToken: process.env.EXPO_ACCESS_TOKEN });


const assignDelivery = async (req, res) => {
  console.log("Assign delivery hit");

  const { tenantId } = req.user;

  try {
    const User = req.dbConnection.model("User", UserSchema);
    const Delivery = req.dbConnection.model("Delivery", DeliverySchema);
    const Credit = req.dbConnection.model("Credit", CreditSchema);

    const customerAssignment = req.body;
    console.log("req.body:", req.body);
    const { mealPrefId, mealItem } = req.body[0] || {};

    // ============================================
    // 1️⃣ Handle Meal Preference Removal
    // ============================================
    if (mealPrefId && mealItem && customerAssignment.length === 1) {
      console.log("Processing preference-based assignment");
      
      const MealPref = req.dbConnection.model("MealPref", MealPrefSchema);
      const mealPrefDoc = await MealPref.findById(mealPrefId);
      console.log("mealPrefDoc:", mealPrefDoc);

      // if (mealPrefDoc) {
      //   mealItem.forEach(mealStr => {
      //     const mealToRemove = mealStr.split(' ')[0];
      //     mealPrefDoc.mealPref = mealPrefDoc.mealPref.filter(item => {
      //       const mainName = item.split(' ')[0];
      //       return mainName !== mealToRemove;
      //     });
      //   });

      if (mealPrefDoc) {
      mealItem.forEach(mealObj => {
        // mealObj is now the full object: { _id: "...", mealName: "...", ... }
        const mealIdToRemove = mealObj._id.toString(); 
        
        // Filter the mealPref array, keeping only items where the _id does NOT match
        mealPrefDoc.mealPref = mealPrefDoc.mealPref.filter(item => {
          // We compare the MongoDB ObjectId (item._id) to the string ID we received
          return item._id.toString() !== mealIdToRemove;
        });
      });

        if (mealPrefDoc.mealPref.length === 0) {
          await MealPref.findByIdAndDelete(mealPrefId);
          console.log(`MealPref ${mealPrefId} deleted`);
        } else {
          await mealPrefDoc.save();
          console.log(`MealPref ${mealPrefId} updated`);
        }
      }
    }

    // ============================================
    // 2️⃣ Validate Request
    // ============================================
    const customerAssignments = req.body;
    if (!tenantId) return res.status(400).json({ message: "Tenant ID is missing" });
    if (!customerAssignments || customerAssignments.length === 0) {
      return res.status(400).json({ message: 'No customer assignments provided' });
    }

    // ============================================
    // 3️⃣ Check Tenant Plan & Limits
    // ============================================
    // const tenant = await Tenant.findOne({ tenantId: new mongoose.Types.ObjectId(tenantId) });
    // if (!tenant) return res.status(404).json({ message: "Tenant not found" });

    // const today = new Date();
    // if (tenant.planExpiry && new Date(tenant.planExpiry) < today) {
    //   return res.status(402).json({
    //     error: true,
    //     message: "Please Contact us at bharattiffin.help@gmail.com to resolve issue.",
    //   });
    // }

    // let maxDeliveries = 0;
    // const { planType } = tenant;
    // if (planType === "starter") maxDeliveries = 15;
    // else if (planType === "professional") maxDeliveries = 200;
    // else if (planType === "enterprise") maxDeliveries = Infinity;

    // // Count today's deliveries
    // const startOfDay = new Date();
    // startOfDay.setHours(0, 0, 0, 0);
    // const endOfDay = new Date();
    // endOfDay.setHours(23, 59, 59, 999);

    // const deliveryCount = await Delivery.countDocuments({
    //   tenantId,
    //   createdAt: { $gte: startOfDay, $lte: endOfDay }
    // });

    // if (deliveryCount + customerAssignments.length > maxDeliveries) {
    //   return res.status(400).json({
    //     error: true,
    //     message: `You can only assign maximum ${maxDeliveries} deliveries per day`
    //   });
    // }

    // ============================================
    // 4️⃣ Fetch Customer & Credit Data
    // ============================================
    const customerIds = customerAssignments.map(a => a.customerId);
    const customers = await User.find({ _id: { $in: customerIds } });
    const credits = await Credit.find({ user: { $in: customerIds } });

    const customerMap = Object.fromEntries(customers.map(c => [c._id.toString(), c]));
    const creditMap = Object.fromEntries(credits.map(c => [c.user.toString(), c]));

    // ============================================
    // 5️⃣ ✅ VALIDATE: Check if customer has enough balance for ALL pending + new deliveries
    // ============================================
    
    // Check if this is a direct assignment (has price field)
    const hasPrice = customerAssignments.some(a => a.price !== undefined && a.price > 0);
    
    if (hasPrice) {
      console.log("🆕 Direct Assignment: Validating INR balance for pending deliveries");

      // Calculate new delivery price per customer
      const newDeliveryPrices = {};
      for (const assignment of customerAssignments) {
        const { customerId, price = 0 } = assignment;
        newDeliveryPrices[customerId] = (newDeliveryPrices[customerId] || 0) + Number(price);
      }

      // Get existing pending deliveries for these customers
      const pendingDeliveries = await Delivery.find({
        customer: { $in: customerIds },
        tenantId,
        status: { $in: ['Pending'] }, // Only count pending deliveries
      });

      // Calculate total pending amount per customer
      const pendingAmounts = {};
      for (const delivery of pendingDeliveries) {
        const custId = delivery.customer.toString();
        pendingAmounts[custId] = (pendingAmounts[custId] || 0) + (delivery.price || 0);
      }

      // Check if customer has enough balance
      const insufficientBalance = [];
      for (const [customerId, newPrice] of Object.entries(newDeliveryPrices)) {
        const creditDoc = creditMap[customerId];
        const availableINR = creditDoc?.inrBalance || 0;
        const pendingAmount = pendingAmounts[customerId] || 0;
        const totalRequired = pendingAmount + newPrice;
        
        if (availableINR < totalRequired) {
          insufficientBalance.push(
            `${customerMap[customerId]?.name || 'Unknown'} has ₹${availableINR} balance but owes ₹${pendingAmount} (pending) + ₹${newPrice} (new) = ₹${totalRequired} total.`
          );
        }
      }

      if (insufficientBalance.length > 0) {
        return res.status(400).json({
          message: "Cannot assign delivery. The following customers have insufficient INR balance:",
          details: insufficientBalance,
        });
      }

      console.log("✅ All customers have sufficient balance for pending + new deliveries");
    } else {
      console.log("🆕 Preference-based Assignment: Validating INR balance");

      // Calculate new delivery price per customer (price is now included from frontend)
      const newDeliveryPrices = {};
      for (const assignment of customerAssignments) {
        const { customerId, price = 0 } = assignment;

        if (price > 0) {
          newDeliveryPrices[customerId] = (newDeliveryPrices[customerId] || 0) + Number(price);
        }
      }
    
      // Only validate if we have prices
      if (Object.keys(newDeliveryPrices).length > 0) {
        // Get existing pending deliveries for these customers
        const pendingDeliveries = await Delivery.find({
          customer: { $in: customerIds },
          tenantId,
          status: { $in: ['Pending'] },
        });
      
        // Calculate total pending amount per customer
        const pendingAmounts = {};
        for (const delivery of pendingDeliveries) {
          const custId = delivery.customer.toString();
          pendingAmounts[custId] = (pendingAmounts[custId] || 0) + (delivery.price || 0);
        }
      
        // Check if customer has enough balance
        const insufficientBalance = [];
        for (const [customerId, newPrice] of Object.entries(newDeliveryPrices)) {
          const creditDoc = creditMap[customerId];
          const availableINR = creditDoc?.inrBalance || 0;
          const pendingAmount = pendingAmounts[customerId] || 0;
          const totalRequired = pendingAmount + newPrice;

          if (availableINR < totalRequired) {
            insufficientBalance.push(
              `${customerMap[customerId]?.name || 'Unknown'} has ₹${availableINR} balance but owes ₹${pendingAmount} (pending) + ₹${newPrice} (new) = ₹${totalRequired} total.`
            );
          }
        }
      
        if (insufficientBalance.length > 0) {
          return res.status(400).json({
            message: "Cannot assign delivery. The following customers have insufficient INR balance:",
            details: insufficientBalance,
          });
        }
      
        console.log("✅ All customers have sufficient balance for pending + new deliveries");
      } else {
        console.log("⚠️ No prices provided in preference-based assignment");
      }
    }


    // ============================================
    // 6️⃣ Save Deliveries & Send Notifications (NO DEDUCTION HERE!)
    // ============================================
    const savedDeliveries = [];
    for (const assignment of customerAssignments) {
      const { customerId, deliveryPersonId, status = 'Pending', date, mealItem, price = 0 } = assignment;
      console.log("Processing assignment:", assignment);
      console.log("mealItem:", mealItem);
      if (!customerMap[customerId]) {
        return res.status(404).json({ message: `Customer with ID ${customerId} not found` });
      }

      const deliveryPerson = await User.findById(deliveryPersonId);
      if (!deliveryPerson) {
        return res.status(404).json({ message: `Delivery person with ID ${deliveryPersonId} not found` });
      }

      const newDelivery = new Delivery({
        customer: customerId,
        deliveryPerson: deliveryPersonId,
        status,
        date,
        tenantId,
        mealOrder: mealItem,
        price: Number(price), // Save price but DON'T deduct yet
      });

      const saved = await newDelivery.save();
      savedDeliveries.push(saved);

      // Notify delivery person
      const pushToken = deliveryPerson.fcmToken;
      if (pushToken) {
        if (pushToken.startsWith('ExponentPushToken')) {
          if (!Expo.isExpoPushToken(pushToken)) {
            console.warn(`Invalid Expo push token for ${deliveryPerson.name}`);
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


const getSelfDeliveries = async (req, res) => {
    try {
        const tenantId = req.user.tenantId;
        const { Delivery } = req.models;

        const deliveryPersonId = req.user.id;
        if (!tenantId) {
            return res.status(400).json({
                success: false,
                message: "Tenant ID is required.",
            });
        }
        console.log("deliveryPersonId:", deliveryPersonId);
        console.log("Fetching self deliveries...");
        const deliveries = await Delivery
            .find({ tenantId })
            .populate('customer', 'name email contact address latitude longitude')
            .exec();
        console.log("deliveries:", deliveries);
        res.status(200).json({
            success: true,
            message: 'Deliveries fetched successfully',
            deliveries,
        });
    } catch (error) {
        console.error("Error fetching self deliveries:", error);
        res.status(500).json({
            success: false,
            message: 'Server error, please try again later.',
        });
    }
}





const getAllDeliveries = async (req, res) => {
    try {
        const Delivery = req.dbConnection.model("Delivery", DeliverySchema);
        const User = req.dbConnection.model("User", UserSchema);
        const tenantId = req.user.tenantId;
        console.log("Admin user id:", req.user.id); 
        // in this if deliveryPerson id is == req.user.id then then he is admin we have to separetly fetch its al deliveries
        if (!tenantId) {
            return res.status(400).json({
                success: false,
                message: "Tenant ID is required.",
            });
        }

        console.log("Fetching getAllDeliveries deliveries...");

        // Fetch all deliveries and populate customer and delivery person details
        const deliveries = await Delivery.find({ tenantId })
            .populate('customer', 'name email contact') 
            .populate('deliveryPerson', 'name email contact')
            .exec();
        console.log("deliveries:", deliveries);

        if (!deliveries.length) {
            return res.status(200).json({
                success: true,
                message: "No deliveries found.",
                deliveryPersons: [],
            });
        }

        const adminDeliveries = deliveries.filter(d =>
            !d.deliveryPerson && d.customer
        );

        // Organize deliveries by delivery person
        const deliveryPersonList = deliveries.reduce((acc, delivery) => {
            const { _id, deliveryPerson, customer, status, collectionStatus, date, feedback, price } = delivery; // 🆕 Added price

            if (!deliveryPerson || !customer) {
                return acc;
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
                price: price || 0, // 🆕 Include price in response
            });

            return acc;
        }, {});

        const structuredResponse = Object.values(deliveryPersonList);

        // 🆕 Add admin deliveries separately
        if (adminDeliveries.length > 0) {
            structuredResponse.push({
                deliveryPerson: {
                    _id: req.user.id,
                    name: "Admin",
                    email: "admin",
                    contact: "-"
                },
                deliveries: adminDeliveries.map(d => ({
                    _id: d._id,
                    customer: {
                        _id: d.customer._id,
                        name: d.customer.name,
                        email: d.customer.email,
                        contact: d.customer.contact,
                    },
                    status: d.status,
                    collectionStatus: d.collectionStatus,
                    date: d.date,
                    feedback: d.feedback || "No Feedback",
                    createdAt: d.createdAt,
                    mealOrder: d.mealOrder || [],
                    price: d.price || 0
                }))
            });
        }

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

      

      // const cacheKey = `deliveries:${tenantId}`; // Unique cache key for Redis
      // if(cacheKey){
      //     await redisClient.del(cacheKey);
      //     console.log(`Deleted cache for tenant: ${tenantId}`);
      // }

      // const cacheKey2 = `dashboard:${tenantId}`;
      // await redisClient.del(cacheKey2);
      // console.log("Deleting the cache of this new entering tenant: ",tenantId)
          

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
// const adminReportMissedTiffins = async(req,res)=>{
//     try {
//         const { tenantId } = req.user;
//         const Delivery = req.dbConnection.model("Delivery", DeliverySchema);
//         const User = req.dbConnection.model("User", UserSchema);

//         if (!tenantId) {
//             return res.status(400).json({ message: "Tenant ID is required" });
//           }
      
//         const cacheKey = `missedTiffins:${tenantId}`; // Unique cache key for Redis
    
//         // Check Redis cache first
//         // const cachedData = await redisClient.get(cacheKey);
//         // if (cachedData) {
//         //   console.log("Cache Hit: Returning Cached Data");
//         //   return res.status(200).json({ data: JSON.parse(cachedData), cached: true });
//         // }
//         // console.log("Cache Miss: Fetching from MongoDB");


//         // Query the Delivery collection to find all deliveries with status 'Missed'
//         const missedDeliveries = await Delivery.find({  
//             tenantId,
//             $or: [
//             { status: 'Missed' },
//             { collectionStatus: 'Not Found' }
//         ] })
//             .populate('customer', 'name contact')  // Optionally populate customer details
//             .populate('deliveryPerson', 'name contact'); // Optionally populate deliveryPerson details
        
//         // Check if there are any missed deliveries
//         if (missedDeliveries.length === 0) {
//             return res.status(404).json({ message: 'No missed deliveries found' });
//         }
        
//         // 2. Store data in Redis (Set Expiry for 10 minutes)
//         // await redisClient.set(cacheKey, JSON.stringify(missedDeliveries), {
//         //     EX: 600, // Expire after 600 seconds (10 minutes)
//         // });
//         // Send the missed deliveries as a response
//         return res.status(200).json(missedDeliveries);
//     } catch (error) {
//         console.error(error);
//         return res.status(500).json({ message: 'Server error' });
//     }
// }


const adminReportMissedTiffins = async(req,res)=>{
    try {
        const { tenantId } = req.user;
        const Delivery = req.dbConnection.model("Delivery", DeliverySchema);
        const User = req.dbConnection.model("User", UserSchema);

        if (!tenantId) {
            return res.status(400).json({ message: "Tenant ID is required" });
        }

        // Query the Delivery collection to find all deliveries with status 'Missed'
        const missedDeliveries = await Delivery.find({  
            tenantId,
            $or: [
                { status: 'Missed' },
                { collectionStatus: 'Not Found' }
            ] 
        })
        .populate('customer', 'name contact')  // Populate customer details
        .populate('deliveryPerson', 'name contact') // Populate deliveryPerson details
        .select('customer deliveryPerson date status collectionStatus isRefunded price mealOrder'); // 🆕 Added price and mealOrder
        
        // Check if there are any missed deliveries
        if (missedDeliveries.length === 0) {
            return res.status(200).json([]);
        }
        
        // Send the missed deliveries as a response
        return res.status(200).json(missedDeliveries);
    } catch (error) {
        console.error(error);
        return res.status(500).json({ message: 'Server error' });
    }
}


//Testing done 
const refundCredits = async (req, res) => {
    console.log("1");
    const { deliveryId } = req.body;
    const { tenantId } = req.user;
    const Delivery = req.dbConnection.model("Delivery", DeliverySchema);
    const Credit = req.dbConnection.model("Credit", CreditSchema);
    const User = req.dbConnection.model("User", UserSchema);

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
        const deliveryPrice = delivery.price || 0;

        console.log("2");
        
        // Step 2: Update credits or INR balance (Ensuring tenant security)
        const credit = await Credit.findOne({ user: customerId, tenantId });
        if (!credit) {
            return res.status(404).json({ message: 'Credit record not found' });
        }

        // 🆕 NEW LOGIC: Refund INR balance or credits based on delivery type
        let refundMessage = '';
        
        if (deliveryPrice > 0) {
            // This was a paid delivery - refund INR balance
            console.log(`💰 Refunding ₹${deliveryPrice} to customer ${delivery.customer.name}`);
            credit.inrBalance += deliveryPrice;
            await credit.save();
            console.log(`✅ Refunded ₹${deliveryPrice}. New balance: ₹${credit.inrBalance}`);
            refundMessage = `₹${deliveryPrice} has been refunded to your account successfully!`;
        } else {
            // This was a credit-based delivery - refund credit
            console.log(`🎟️ Refunding 1 credit to customer ${delivery.customer.name}`);
            credit.availableCredits += 1;
            await credit.save();
            console.log(`✅ Refunded 1 credit. New credits: ${credit.availableCredits}`);
            refundMessage = '1 credit has been refunded to your account successfully!';
        }

        // Step 3: Fetch FCM token (Ensuring tenant security)
        const customer = await User.findOne({ _id: customerId, tenantId });
        if (!customer) {
            return res.status(404).json({ message: 'Customer not found' });
        }
        
        console.log("3");
        
        // Step 4: Send notification (only if FCM token exists)
        if (customer.fcmToken) {
            const message = {
                notification: {
                    title: deliveryPrice > 0 ? 'Money Refunded' : 'Credit Refunded',
                    body: refundMessage,
                },
                data: {
                    Message: "Refunded",
                    amount: deliveryPrice.toString(),
                    type: deliveryPrice > 0 ? 'money' : 'credit',
                },
                token: customer.fcmToken,
            };

            console.log("4");

            try {
                await admin.messaging().send(message);
                console.log("Notification sent successfully");
            } catch (notificationError) {
                console.error("Failed to send notification, but continuing:", notificationError);
            }
        } else {
            console.log("No FCM token found, skipping notification");
        }

        console.log("5");

        // Step 5: Mark refund as processed
        delivery.isRefunded = true;
        await delivery.save();

        res.status(200).json({ 
            message: deliveryPrice > 0 
                ? `₹${deliveryPrice} refunded successfully` 
                : 'Credit refunded successfully',
            refundedAmount: deliveryPrice,
            refundType: deliveryPrice > 0 ? 'money' : 'credit'
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Internal server error', error: error.message });
    }
};




module.exports = { getSelfDeliveries,getDeliveryUsers,getTiffinSystemCustomers, assignDelivery, getAllDeliveries,deleteDelivery,adminReportMissedTiffins,refundCredits};
