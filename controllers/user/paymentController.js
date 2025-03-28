

const Razorpay = require("razorpay");
const crypto = require("crypto");
const mongoose = require("mongoose");
require("dotenv").config();
const redisClient = require("../../config/redisClient")


// Initialize Razorpay instance
// const razorpay = new Razorpay({
//   key_id: process.env.RAZORPAY_KEY_ID,
//   key_secret: process.env.RAZORPAY_KEY_SECRET,
// });
const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});


// 🛒 Create an Order (UPI Payment)
exports.createOrder = async (req, res) => {
  try {
    console.log("Create order API hit!");

    const { amount, currency } = req.body;
    // const stateName = req.headers.statename; // Extract state name from header

    // if (!tenantId) {
    //   return res.status(400).json({ success: false, message: "Tenant ID is required" });
    // }

    // Connect to the correct tenant database using middleware
    // console.log(`Connecting to DB for state: ${stateName}`);

    const options = {
      amount, // Convert to paise (₹1 = 100 paise)
      currency,
      receipt: `receipt_${Date.now()}`,
      payment_capture: 1,
    };

    const order = await razorpay.orders.create(options);

    res.json({ success: true, order });
  } catch (error) {
    console.error("Error creating order:", error);
    res.status(500).json({ success: false, message: "Order creation failed" });
  }
};



const {purchaseMealPlan} = require("../../controllers/user/mealController");
const { default: axios } = require("axios");
const Tenant = require("../../models/superAdmin/Tenants");
const GuestUser = require("../../models/superAdmin/GuestUsers");
const UserSchema = require("../../models/stateSpecific/User");
const mealPlanSchema = require("../../models/stateSpecific/MealPlan");
const CreditSchema = require("../../models/stateSpecific/Credit");
const MealOptOutSchema = require("../../models/stateSpecific/MealOptOut");
const DeliverySchema = require("../../models/stateSpecific/Delivery");
const { connectToStateDB } = require("../../config/database");
const jwt = require("jsonwebtoken");



exports.verifyPayment = async (req, res) => {
  try {
    console.log("Verify Payment API hit!");

    const {Payment}=req.models;
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, planDetails } = req.body;

    // if (!tenantId) {
    //   return res.status(400).json({ success: false, message: "Tenant ID is required" });
    // }

    // console.log(`Verifying payment for state: ${stateName}, tenantId: ${tenantId}`);

    // Verify Razorpay Signature
    const generatedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET) // Use Razorpay Secret Key from env
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    if (generatedSignature !== razorpay_signature) {
      return res.status(400).json({ success: false, message: "Invalid signature" });
    }

    //Writing purchaseMealPlan here only
    const {mealPlanId,tenantId} = req.body;


    const cacheKey = `dashboard:${tenantId}`;
    await redisClient.del(cacheKey);
    console.log("Deleting the cache of this new entering tenant: ",tenantId)


    const cacheKey2 = `tiffinSystemCustomers:${tenantId}`; // Unique cache key for each tenant
    await redisClient.del(cacheKey2);
    console.log("Deleting the cache of this new entering tenant: ",tenantId)

    const cacheKey3 = `userCreditDashboard:${tenantId}`; // Unique cache key for each tenant
    await redisClient.del(cacheKey3);
    console.log("Deleting the cache of this new entering tenant: ",tenantId)

    const guestUserId = req.user.guestUserId;
    const stateName = req.header("stateName");

    if (!tenantId || !guestUserId || !stateName || !mealPlanId) {
      return res.status(400).json({ success: false, message: "Missing required parameters" });
    }
    const guestUser = await GuestUser.findById(guestUserId);
    if (!guestUser) {
      return res.status(404).json({ success: false, message: "Guest user not found" });
    }

    const { email, password, role, name, address, contact, mealPreferences, fcmToken } = guestUser;

    // Step 2: Handle Past User (If tenantId is not null, means user has past)
    if (guestUser.tenantId) {
      console.log("Deleting the cache of this past user past tenant: ",guestUser.tenantId)
      const cacheKey = `dashboard:${guestUser.tenantId}`;
      await redisClient.del(cacheKey);
      console.log("Deleted successfully! the cache of this past user past tenant: ",guestUser.tenantId)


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
              // Here
              const payment = new Payment({
                tenantId, // Save tenant ID
                userId:oldUserId,
                transactionId: razorpay_payment_id,
                amount: req.body.amount / 100,
                status: "SUCCESS",
                planDetails,
              });
              await payment.save();
              // res.json({ success: true, message: "Payment verified", payment  });
              return res.status(200).json({ success: true, message: "Meal plan updated successfully and Payment verified",payment,userId:oldUserId });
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

            const payment = new Payment({
              tenantId, // Save tenant ID
              userId:guestUser.userId,
              transactionId: razorpay_payment_id,
              amount: req.body.amount / 100,
              status: "SUCCESS",
              planDetails,
            });
            await payment.save();
            // res.json({ success: true, message: "Payment verified", payment  });
            return res.status(200).json({ success: true,newToken:guestToken, message: "User tenant updated & meal plan linked and Payment verified",payment,userId:oldUserId });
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
            //here
            const payment = new Payment({
              tenantId, // Save tenant ID
              userId:newUser._id,
              transactionId: razorpay_payment_id,
              amount: req.body.amount /100,
              status: "SUCCESS",
              planDetails,
            });
            await payment.save();
    return res.status(201).json({ success: true,newToken:guestToken, message: "Meal plan purchased successfully and Payment verified", user: newUser,userId:newUser._id,payment });


    
    // const mealPlanResponse = await purchaseMealPlan({
    //   tenantId,
    //   mealPlanId: planDetails.mealPlanId,
    // });
    // const guestUserId = req.user.guestUserId;
    // const {mealPlanId} = req.body;
    // const stateName = req.header("stateName");
    // const token =  req.header("Authorization").replace("Bearer ", "");
    // const mealPlanResponse = await purchaseMealPlan({ body: { tenantId, mealPlanId,guestUserId ,stateName  } });

    // const response = await axios.post(
      // "https://bharat-tiffin-backend.vercel.app/api/user/updatePlan",
      // "http://192.168.18.235:5173/api/user/updatePlan",
      // { 
        // tenantId,
        // mealPlanId
      // },
      // {
        // headers: {
    //       "Content-Type": "application/json",
    //       Authorization: `Bearer ${token}`,
    //       stateName: `${stateName}`, 
    //     },
    //   }
    // );

    // console.log("response.data:",response.data)
    // console.log("response.data.user._id:",response.data?.user?._id)
    // console.log("response.data.newToken:",response.data?.newToken)
    // const newData= response.data;

    // Store Payment in Database
    // const payment = new Payment({
    //   tenantId, // Save tenant ID
    //   userId:newData?.user?._id,
    //   transactionId: razorpay_payment_id,
    //   amount: req.body.amount,
    //   status: "SUCCESS",
    //   planDetails,
    // });

    // await payment.save();

    // res.json({ success: true, message: "Payment verified", payment , newData  });
    
  } catch (error) {
    console.error("Error verifying payment:", error);
    res.status(500).json({ success: false, message: "Payment verification failed" });
  }
};

exports.getUserPayments = async (req, res) => {
  try {
    console.log("I am hitting , getUserPayment")
    const userId = req.user.id;
    const tenantId = req.user.tenantId; // Tenant ID from request

    // Convert tenantId to Mongoose ObjectId for efficient querying
    const tenantObjectId = new mongoose.Types.ObjectId(tenantId);

    // Import the Payment model from req.models
    const { Payment } = req.models;

    // Find payments for the user under the specific tenant, sorted by createdAt (latest first)
    const payments = await Payment.find({ userId, tenantId: tenantObjectId })
      .sort({ createdAt: -1 });

    res.json({ success: true, payments });
  } catch (error) {
    console.error("Error fetching user payments:", error);
    res.status(500).json({ success: false, message: "Failed to fetch payment history" });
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
