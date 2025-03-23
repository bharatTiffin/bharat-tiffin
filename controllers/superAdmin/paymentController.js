// Newly build
const mongoose = require("mongoose");
const Tenant = require("../../models/superAdmin/Tenants");
const { connectToStateDB } = require("../../config/database");
const {superAdminDB} = require("../../config/db");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const Payment = require("../../models/superAdmin/Payment");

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
      let razorpayAccount = "rzp_test_Fazj1lnM4XWuVB"; // Razorpay Test Mode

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


const updateTenantAfterPayment = async (tenantId, planType) => {
  try {
    const updatedTenant = await Tenant.findByIdAndUpdate(
      tenantId,
      {
        planType,  // Update plan type (A, B, C)
        status: "active",  // Activate tenant
        planExpiry: new Date(new Date().setDate(new Date().getDate() + 30)), // Set 30-day expiry
      },
      { new: true }
    );
    return updatedTenant;
  } catch (error) {
    console.error("Error updating tenant after payment:", error);
  }
};




const Razorpay = require("razorpay");
require("dotenv").config();

// Initialize Razorpay instance
// const razorpay = new Razorpay({
//   key_id: process.env.RAZORPAY_KEY_ID,
//   key_secret: process.env.RAZORPAY_KEY_SECRET,
// });
const razorpay = new Razorpay({
  key_id: "rzp_test_Fazj1lnM4XWuVB",
  key_secret: "jVAFLzbeT5Bmih4D4m6dcYO6",
});


// 🛒 Create an Order (UPI Payment)
const createOrder = async (req, res) => {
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

const verifyPayment = async (req, res) => {
  try {
    console.log("Verify Payment API hit!");

    // const userId = req.user.id;
    const {Payment}=req.models;
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, planDetails } = req.body;
    // const stateName = req.headers.statename; // Extract state name from header

    // if (!tenantId) {
    //   return res.status(400).json({ success: false, message: "Tenant ID is required" });
    // }

    // console.log(`Verifying payment for state: ${stateName}, tenantId: ${tenantId}`);

    // Verify Razorpay Signature
    const generatedSignature = crypto
      .createHmac("sha256", "jVAFLzbeT5Bmih4D4m6dcYO6") // Use Razorpay Secret Key from env
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    if (generatedSignature !== razorpay_signature) {
      return res.status(400).json({ success: false, message: "Invalid signature" });
    }

    //Writing purchaseMealPlan here only
    const payment = new Payment({
      // tenantId, // Save tenant ID
      // userId:guestUser.userId,
      transactionId: razorpay_payment_id,
      amount: req.body.amount / 100,
      status: "SUCCESS",
      planDetails,
    });
    await payment.save();
    // res.json({ success: true, message: "Payment verified", payment  });
    return res.status(200).json({ success: true,newToken:guestToken, message: "User tenant updated & meal plan linked and Payment verified",payment,userId:oldUserId });
  }catch (error) {
      console.error("❌ Error verfiying payment :", error);
      res.status(500).json({
        success: false,
        message: "Error verfiying payment",
      });
  }
}

const getUserPayments = async (req, res) => {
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
      bankDetails,
      upiId,
      secretDeliveryKey,
      address,
      deliveryAreas,
      amount,
    } = req.body.formData || {}; // Ensure `formData` exists
    
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      planPrice, // Add this to extract planPrice correctly
      planType
    } = req.body;

    

    if (!state || !tenantName || !owner || !contact || !ownerEmail || !ownerPassword || !secretDeliveryKey) {
      console.log("basic detiasls missing!");
      return res.status(400).json({ success: false, message: "Missing required fields" });
    }

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !planPrice || !planType) {
      console.log("Important details missing!");
      return res.status(400).json({ success: false, message: "Missing required payment details" });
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

    const stateDB = superAdminDB;
    const TenantModel = stateDB.model("Tenant", Tenant.schema);
    // let existingTenant = await TenantModel.findOne({ $or: [{ ownerEmail }, { contact }] });
    let existingTenant = await TenantModel.findOne({ ownerEmail });
    const hashedPassword = await bcrypt.hash(ownerPassword, 10);

    let tenant;
    if (existingTenant) {
      console.log("Tenant exists, updating info...");
      existingTenant.tenantName = tenantName;
      existingTenant.owner = owner;
      existingTenant.contact = contact;
      existingTenant.ownerPassword = hashedPassword;
      existingTenant.bankDetails = bankDetails || existingTenant.bankDetails;
      existingTenant.upiId = upiId || existingTenant.upiId;
      existingTenant.secretDeliveryKey = secretDeliveryKey;
      existingTenant.address = address;
      existingTenant.deliveryAreas = deliveryAreas;
      existingTenant.planType = planType;
      existingTenant.stateName = state;
      existingTenant.status = "active";
      existingTenant.planExpiry = new Date(new Date().setDate(new Date().getDate() + 30));
      await existingTenant.save();
      tenant = existingTenant;
    } else {
      console.log("Creating new tenant...");
      tenant = new TenantModel({
        stateName: state,
        tenantId: new mongoose.Types.ObjectId(),
        tenantName,
        owner,
        ownerEmail,
        ownerPassword: hashedPassword,
        contact,
        razorpayAccountId: "rzp_test_Fazj1lnM4XWuVB",
        bankDetails: bankDetails || null,
        upiId: upiId || null,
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
    console.error("❌ Error processing tenant and payment:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};


module.exports = { createTenant, verifyPayment,createOrder,createOrUpdateTenantAndVerifyPayment
  // getTenantsByState, deleteTenant 
};
