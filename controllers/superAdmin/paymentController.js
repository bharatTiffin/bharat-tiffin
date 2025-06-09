// Newly build
const mongoose = require("mongoose");
const Tenant = require("../../models/superAdmin/Tenants");
const { connectToStateDB } = require("../../config/database");
const {superAdminDB} = require("../../config/db");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const Payment = require("../../models/superAdmin/Payment");
const Plan = require("../../models/superAdmin/Plan");
const Razorpay = require("razorpay");
require("dotenv").config();
const axios = require("axios")
const redisClient = require("../../config/redisClient")
const GuestUser = require("../../models/superAdmin/GuestUsers"); // Import the GuestUser Mongoose model
const Tenants = require("../../models/superAdmin/Tenants");
const UserSchema = require("../../models/stateSpecific/User"); // User schema (not model)


// Initialize Razorpay instance
const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});




// 🛒 Create an Order (UPI Payment)
const createOrder = async (req, res) => {
  try {
    console.log("Create order API hit!");
    console.log("RAZORPAY_KEY_ID:", process.env.RAZORPAY_KEY_ID);
console.log("RAZORPAY_KEY_SECRET:", process.env.RAZORPAY_KEY_SECRET);

    const { amount, currency } = req.body;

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


const createOrUpdateTenantAndVerifyPayment = async (req, res) => {
  try {
    console.log("🔹 API hit: Create/Update Tenant & Verify Payment");
    console.log("req.body: ",req.body);
    const {
      state,
      tenantName,
      owner,
      contact,
      ownerEmail,
      ownerPassword,
      // bankDetails,
      upiId,
      secretDeliveryKey,
      address,
      deliveryAreas,
    } = req.body.formData || {}; // Ensure `formData` exists
    
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      planPrice, // Add this to extract planPrice correctly
      planType
    } = req.body;


    
    if (!ownerEmail || !ownerPassword) {
      console.log("basic detiasls missing!");
      return res.status(400).json({ success: false, message: "Missing required fields" });
    }


    
    const stateDB = superAdminDB;
    const TenantModel = stateDB.model("Tenant", Tenant.schema);
    let existingTenant = await TenantModel.findOne({ ownerEmail });
    if(!existingTenant){
        if (!state || !tenantName || !owner || !contact || !secretDeliveryKey) {
          console.log("basic detiasls missing!");
          return res.status(400).json({ success: false, message: "Missing required fields" });
        }
    
        if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !planPrice || !planType) {
          console.log("Important details missing!");
          return res.status(400).json({ success: false, message: "Missing required payment details" });
        }
    }

    console.log("Now removing the cache for this state!");
    const cacheKey2 = `tenants:${state}`; // Unique cache key for Redis
    if(cacheKey2){
        await redisClient.del(cacheKey2);
        console.log(`Deleted cache for tenant: ${state}`);
    }
    

    console.log("Got all details!");
    console.log("Verifying the payment");
    // // **Verify Razorpay Signature**
    const generatedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    if (generatedSignature !== razorpay_signature) {
      return res.status(400).json({ success: false, message: "Invalid signature" });
    }
    console.log("payment verfied successfully!");

    // Money Integrity should be maintained 
    const PlanModel = stateDB.model("Plan", Plan.schema);
    const selectedPlan = await PlanModel.findOne({ name: planType });
    console.log("SelectedPlan: ",selectedPlan);
    if (!selectedPlan) {
    return res.status(200).json({
      success: false,
      message: "Invalid plan type selected.",
    });
    }

    if(planType!="professional"){
    // Compare the plan price with the provided price
      if (selectedPlan.price !== Number(planPrice)) {
        return res.status(200).json({
          success: false,
          message: "Incorrect payment amount. Please send the correct amount for the selected plan.",
        });
      }
    }

    let tenant;
    if (existingTenant) {
      const isSamePassword = await bcrypt.compare(ownerPassword, existingTenant.ownerPassword);

      if (!isSamePassword) {
          // error
          return res.status(200).json({
            success: false,
            message: "Please check Password!",
          });
      }

      // Here the tenant already exist , now we have to make sure that the same user is not again getting the 2 rupees plan
      if(planType=="professional"){
        console.log("Number(planPrice): ",Number(planPrice));
        console.log("selectedPlan.price: ",selectedPlan.price);
        if(Number(planPrice)!=selectedPlan.price){
          return res.status(200).json({
            success: false,
            message: "Free trial is over!",
          });
        }
      }

      console.log("Tenant exists, updating info...");
      existingTenant.planType = planType;
      existingTenant.status = "active";
      existingTenant.planExpiry = new Date(new Date().setDate(new Date().getDate() + 30));
      await existingTenant.save();
      tenant = existingTenant;
    } 
    else {
      console.log("Creating new tenant...");
      const hashedPassword = await bcrypt.hash(ownerPassword, 10);
      tenant = new TenantModel({
        stateName: state,
        tenantId: new mongoose.Types.ObjectId(),
        tenantName,
        owner,
        ownerEmail,
        ownerPassword: hashedPassword,
        contact,
        razorpayAccountId: upiId,
        // upiId: upiId || null,
        secretDeliveryKey,
        address,
        deliveryAreas,
        planType,
        status: "active",
        planExpiry: new Date(new Date().setDate(new Date().getDate() + 30)),
      });
      await tenant.save();
    }

    console.log("Saving payment record...");
    console.log("checking Payment model:", Payment);

    const payment = new Payment({
      tenantId: tenant._id,
      transactionId: razorpay_payment_id,
      amount: Number(planPrice),
      status: "SUCCESS",
      planDetails: planType,
    });
    await payment.save();

    return res.status(200).json({
      success: true,
      message: existingTenant ? "Tenant updated and payment verified successfully" : "Tenant created and payment verified successfully",
      tenant,
      payment,
    });
  } catch (error) {
    console.error("Razorpay API Error:", error);
    if (error.response) {
      console.error("Razorpay API Response Data:", error.response.data);
      console.error("Razorpay API Response Status:", error.response.status);
      console.error("Razorpay API Response Headers:", error.response.headers);
    } else if (error.request) {
      console.error("Razorpay API Request:", error.request);
    } else {
      console.error("Error setting up the request:", error.message);
    }
  }
};



// Payment from mobile same plan 
// 🛒 Create an Order (UPI Payment)
const createOrderMobile = async (req, res) => {
  try {
    // got the plan name , make it small case , fetch the price and then create order
    console.log("Create order on Mobile API hit!");
    const { planType, currency } = req.body;
    if(!planType || !currency){
      return res.status(400).json({ success: false, message: "Plan type not found!" });
    }
    const stateDB = superAdminDB;
    const PlanModel = stateDB.model("Plan", Plan.schema);
    const selectedPlan = await PlanModel.findOne({ name: planType.toLowerCase() });

    const options = {
      amount:(selectedPlan.price * 100), // Convert to paise (₹1 = 100 paise)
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


const updateTenantAndVerifyPaymentMobile = async (req, res) => {
  try {
    // make sure it had passed the middleware
    console.log("🔹 API hit: UpdateTenant and VerifyPayment Mobile");
    console.log("req.body: ",req.body);

    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      planPrice, // Add this to extract planPrice correctly
      planType
    } = req.body;

    const {tenantId} = req.user;

    
    const stateDB = superAdminDB;
    const TenantModel = stateDB.model("Tenant", Tenant.schema);
    let existingTenant = await TenantModel.findOne({ tenantId });
    if(!existingTenant){
      return res.status(400).json({ success: false, message: "Tenant does not exist" });
    }
    

    console.log("Got all details!");
    console.log("Verifying the payment");
    // // **Verify Razorpay Signature**
    const generatedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    if (generatedSignature !== razorpay_signature) {
      return res.status(400).json({ success: false, message: "Invalid signature" });
    }
    console.log("payment verfied successfully!");

    // Money Integrity should be maintained
    const PlanModel = stateDB.model("Plan", Plan.schema);
    const selectedPlan = await PlanModel.findOne({ name: planType.toLowerCase() });
    if (!selectedPlan) {
      return res.status(400).json({ success: false, message: "Invalid plan type" });
    }
    console.log("SelectedPlan:",selectedPlan);
    console.log("planPrice:",planPrice);
    console.log("Typeof(planPrice):",typeof(planPrice));
    

    // Compare the plan price with the provided price
    if (selectedPlan.price !== (planPrice/100)) {
      return res.status(400).json({
        success: false,
        message: "Incorrect payment amount. Please send the correct amount for the selected plan.",
      });
    }


    console.log("Tenant exists, updating info...");
    existingTenant.planType = planType.toLowerCase();
    existingTenant.status = "active";
    existingTenant.planExpiry = new Date(new Date().setDate(new Date().getDate() + 30));
    await existingTenant.save();
  
    console.log("Saving payment record...");
    console.log("checking Payment model:", Payment);

    const payment = new Payment({
      tenantId: tenantId,
      transactionId: razorpay_payment_id,
      amount: Number(planPrice),
      status: "SUCCESS",
      planDetails: planType,
    });
    await payment.save();

    return res.status(200).json({
      success: true,
      message:"Tenant updated and payment verified successfully",
      payment,
    });
  } catch (error) {
    console.error("❌ Error processing tenant and payment:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};


// Previous code 
const createTenant = async (req, res) => {
  try {
    console.log("cREATE TENANT HITTING!")
    const {
      state,
      tenantName,
      owner,
      contact,
      ownerEmail,
      ownerPassword,
      bankDetails,
      upiId,
      secretDeliveryKey,
      address,
      deliveryAreas,
      planType,
      status = "inactive", // Default to inactive until payment
    } = req.body.formData;

    console.log("Request received: ", req.body);

    console.log("Working!");

    if (!state || !tenantName || !owner || !contact || !ownerEmail || !ownerPassword || !secretDeliveryKey) {
      console.log("state:",state)
      console.log("state:",tenantName)
      console.log("state:",owner)
      console.log("state:",contact)
      console.log("state:",ownerEmail)
      console.log("state:",ownerPassword)
      console.log("secretDeliveryKey:",secretDeliveryKey);
      console.log("Working! why");
      return res.status(400).json({
        success: false,
        message: "Missing required fields",
      });
    }
    console.log("Working!");

    const stateDB = superAdminDB;
    const TenantModel = stateDB.model("Tenant", Tenant.schema);

    let existingTenant = await TenantModel.findOne({ $or: [{ ownerEmail }, { contact }] });

    const hashedPassword = await bcrypt.hash(ownerPassword, 10);

    if (existingTenant) {
      console.log("Tenant Exist just updating the info!");
      // 🔹 If tenant exists, update the details
      existingTenant.tenantName = tenantName;
      existingTenant.owner = owner;
      existingTenant.contact = contact;
      existingTenant.ownerPassword = hashedPassword;
      existingTenant.bankDetails = bankDetails || existingTenant.bankDetails;
      existingTenant.upiId = upiId || existingTenant.upiId;
      existingTenant.secretDeliveryKey = secretDeliveryKey;
      existingTenant.address = address;
      existingTenant.deliveryAreas = deliveryAreas;
      existingTenant.planType = planType;  // Updating Plan Type
      existingTenant.status = status;      // Updating Status

      await existingTenant.save();

      return res.status(200).json({
        success: true,
        message: `Tenant '${tenantName}' updated successfully`,
        data: existingTenant,
      });
    }

    // 🔹 If tenant does not exist, create a new one
    let razorpayAccount = process.env.RAZORPAY_KEY_ID; // Razorpay Test Mode

    console.log("Creating new Tenant!");
    const newTenant = new TenantModel({
      stateName:state,
      tenantId: new mongoose.Types.ObjectId(),
      tenantName,
      owner,
      ownerEmail,
      ownerPassword: hashedPassword,
      contact,
      razorpayAccountId: razorpayAccount,
      bankDetails: bankDetails || null,
      upiId: upiId || null,
      secretDeliveryKey,
      address,
      deliveryAreas,
      planType,
      status,
    });

    await newTenant.save();

    res.status(201).json({
      success: true,
      message: `Tenant '${tenantName}' created in '${state}'`,
      data: newTenant,
    });
  } catch (error) {
    console.error("❌ Error creating tenant:", error);
    res.status(500).json({
      success: false,
      message: "Error creating tenant",
    });
  }
};


// New Admin Account Creation
// const newAdminAccountCreation = async (req, res) => {
//   try {
//     console.log("🔹 API hit: Create new Tenant");
//     console.log("req.body: ",req.body);
//     const {
//       state,
//       tenantName,
//       owner,
//       contact,
//       ownerEmail,
//       ownerPassword,
//       upiNumber,
//       secretDeliveryKey,
//       address,
//       deliveryAreas,
//     } = req.body.formData || {};
    
//     const planType = 'professional'


//     if (!ownerEmail || !ownerPassword|| !state|| !tenantName || !owner || !contact || !upiNumber || !secretDeliveryKey || !address || !deliveryAreas) {
//       console.log("basic detials missing!");
//       return res.status(400).json({ success: false, message: "Missing required fields" });
//     }

//     const stateDB = superAdminDB;
//     const TenantModel = stateDB.model("Tenant", Tenant.schema);
//     let existingTenant = await TenantModel.findOne({ ownerEmail });
//     if(existingTenant){
//         return res.status(400).json({ success: false, message: "Tenant Already Exist" });
//     }

//     console.log("Now removing the cache for this state!");
//     const cacheKey2 = `tenants:${state}`; // Unique cache key for Redis
//     if(cacheKey2){
//         await redisClient.del(cacheKey2);
//         console.log(`Deleted cache for tenant: ${state}`);
//     }

//     console.log("Creating new tenant...");
//     const hashedPassword = await bcrypt.hash(ownerPassword, 10);
//     const tenant = new TenantModel({
//       stateName: state,
//       tenantId: new mongoose.Types.ObjectId(),
//       tenantName,
//       owner,
//       ownerEmail,
//       ownerPassword: hashedPassword,
//       contact,
//       razorpayAccountId: upiNumber,
//       secretDeliveryKey,
//       address,
//       deliveryAreas,
//       planType,
//       status: "active",
//       planExpiry: new Date(new Date().setDate(new Date().getDate() + 60)),
//     });
//     await tenant.save();

//     return res.status(200).json({
//       success: true,
//       message: "Tenant created and payment verified successfully",
//       tenant,
//     });
//   } catch (error) {
//     console.error("Error:", error);
//   }
// };

const newAdminAccountCreation = async (req, res) => {
  try {
    console.log("🔹 API hit: Create new Tenant");
    console.log("req.body: ",req.body);
    const {
      state,
      tenantName,
      owner,
      contact,
      ownerEmail,
      ownerPassword,
      upiNumber,
      secretDeliveryKey,
      address,
      deliveryAreas,
      fcmToken,
    } = req.body || {};
    
    
    const planType = 'professional'

    if (!ownerEmail || !ownerPassword|| !state|| !tenantName || !owner || !contact || !upiNumber || !secretDeliveryKey || !address || !deliveryAreas) {
      console.log("basic detials missing!",
        state, tenantName, owner, contact, ownerEmail, ownerPassword, upiNumber, secretDeliveryKey, address, deliveryAreas
      );
      return res.status(400).json({ success: false, message: "Missing required fields" });
    }

    const stateDB = superAdminDB;
    const TenantModel = stateDB.model("Tenant", Tenant.schema);
    let existingTenant = await TenantModel.findOne({ ownerEmail });
    if(existingTenant){
        return res.status(400).json({ success: false, message: "Tenant Already Exist" });
    }

    console.log("Now removing the cache for this state!");
    const cacheKey2 = `tenants:${state}`; // Unique cache key for Redis
    if(cacheKey2){
        await redisClient.del(cacheKey2);
        console.log(`Deleted cache for tenant: ${state}`);
    }

    console.log("Creating new tenant...");
    const newTenant = new mongoose.Types.ObjectId();
    console.log("New Tenant ID: ", newTenant);
    const hashedPassword = await bcrypt.hash(ownerPassword, 10);
    const tenant = new TenantModel({
      stateName: state,
      tenantId: newTenant,
      tenantName,
      owner,
      ownerEmail,
      fcmToken,
      ownerPassword: hashedPassword,
      contact,
      razorpayAccountId: upiNumber,
      secretDeliveryKey,
      address,
      deliveryAreas,
      planType,
      status: "active",
      planExpiry: new Date(new Date().setDate(new Date().getDate() + 60)),
    });
    await tenant.save();


    // -----------------------------------------------------
    //Creating a new delviery user for this tenant
          const firstName=owner
          const lastName="delivery user"
          const email=ownerEmail
          const password=ownerPassword
          const role='delivery'
          // contact,
          // address,
          const mealPreferences='Vegetarian'
          // state,
          const tenantId=newTenant

      if (!email || !password) {
          return res.status(400).json({
              success: false,
              message: "Email, password, confirm password, and role are required.",
          });
      }
      // After successful signup, delete the dashboard cache
      const cacheKey = `dashboard:${tenantId}`;
      if(cacheKey){
          await redisClient.del(cacheKey);
          console.log(`Deleted cache for tenant: ${tenantId}`);
      }
      const cacheKey3 = `deliveryUsers:${tenantId}`; // Unique cache key for Redis
      if(cacheKey3){
          await redisClient.del(cacheKey3);
          console.log(`Deleted cache for tenant: ${tenantId}`);
      }
      const cacheKey4 = `userCreditDashboard:${tenantId}`; // Unique cache key for Redis
      await redisClient.del(cacheKey4);
      console.log(`Deleted cache for tenant: ${tenantId}`);



      const existingGuest = await GuestUser.findOne({ email });
      if (existingGuest) {
          return res.status(400).json({
              success: false,
              message: "Email is already registered as a guest.",
          });
      }

      const tenantObjectId = tenantId ? new mongoose.Types.ObjectId(tenantId) : null;
      const tenant1 = await Tenants.findOne({ tenantId: tenantObjectId });
      console.log("This is the tenant: ",tenant1);
      if (!tenant1) {
          return res.status(404).json({
              success: false,
              message: "Tenant not found.",
          });
      }

      const hashedPassword1 = await bcrypt.hash(password, 10);
      const newGuestUser = new GuestUser({
          email,
          password: hashedPassword1,
          role,
          name: `${firstName || ""} ${lastName || ""}`.trim(),
          address,
          fcmToken,
          contact: role !== "admin" ? contact || null : undefined,
          mealPreferences: role !== "admin" ? mealPreferences || null : undefined,
          state,
          tenantId: tenantObjectId,
          userId: null
      });
      // Save the user to the global GuestUser collection
      const savedGuestUser = await newGuestUser.save();
      // ✅ Store user in state-specific DB
      req.dbConnection = await connectToStateDB(state)
      if (req.dbConnection) {
          console.log("Storing in state-specific DB")
          const User = req.dbConnection.model("User", UserSchema); // Get the User model from the correct DB
          const newUser = new User({
              email,
              password: hashedPassword1,
              role,
              name: `${firstName || ""} ${lastName || ""}`.trim(),
              address,
              fcmToken,
              contact: role !== "admin" ? contact || null : undefined,
              mealPreferences: role !== "admin" ? mealPreferences || null : undefined,
              state,
              tenantId: tenantObjectId
          });
          const savedUser = await newUser.save(); // Save in the correct state-specific database
          // ✅ **Update GuestUser with userId from the state DB**
          const existingGuest = await GuestUser.findOne({ email });
          existingGuest.userId = newUser._id;
          await existingGuest.save();
      } 
      else {
          console.error("Database connection for state not found.");
          return res.status(500).json({
              success: false,
              message: "Could not connect to state-specific database.",
          });
      }

    return res.status(200).json({
      success: true,
      message: "Tenant created successfully",
      tenant,
    });
  } catch (error) {
    console.error("Error:", error);
  }
};

module.exports = { newAdminAccountCreation,createTenant,createOrder,createOrUpdateTenantAndVerifyPayment, createOrderMobile,updateTenantAndVerifyPaymentMobile};
