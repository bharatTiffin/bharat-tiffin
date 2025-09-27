//best
// Handles tenant creation, deletion
const mongoose = require("mongoose");
const Tenant = require("../../models/superAdmin/Tenants");
const { connectToStateDB } = require("../../config/database");
const {superAdminDB} = require("../../config/db");
const bcrypt = require("bcryptjs");
// const redisClient = require("../../config/redisClient")


const Razorpay = require("razorpay");
require("dotenv").config();

const razorpay = new Razorpay({
  key_id: "rzp_test_Fazj1lnM4XWuVB",
  key_secret: "jVAFLzbeT5Bmih4D4m6dcYO6",
});


const createTenant = async (req, res) => {
  try {
    const {
      stateName,
      tenantName,
      owner,
      contact,
      ownerEmail,
      ownerPassword,
      bankDetails,
      upiId,
      secretDeliveryKey,
      address,
      deliveryAreas 
    } = req.body;

    console.log("Request received: ", req.body);

    if (!stateName || !tenantName || !owner || !contact || !ownerEmail || !ownerPassword || !secretDeliveryKey) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields",
      });
    }

    // const cacheKey = `tenants:${stateName}`;
    // await redisClient.del(cacheKey);
    // console.log("Deleting the cache of this state: ",stateName)
    


    const stateDB = superAdminDB;
    const TenantModel = stateDB.model("Tenant", Tenant.schema);

    const existingTenant = await TenantModel.findOne({ $or: [{ tenantName }, { ownerEmail }] });
    if (existingTenant) {
      return res.status(400).json({
        success: false,
        message: "Tenant name or email already exists.",
      });
    }

    const hashedPassword = await bcrypt.hash(ownerPassword, 10);
    // const secretDeliveryKeyHashed = await bcrypt.hash(secretDeliveryKey, 10);

    // Razorpay Test Mode Handling
    // const isTestMode = process.env.RAZORPAY_KEY_ID.startsWith("rzp_test");
    let razorpayAccount = "rzp_test_Fazj1lnM4XWuVB";

    // if (!isTestMode) {
    //   razorpayAccount = await razorpay.accounts.create({
    //     name: tenantName,
    //     email: ownerEmail,
    //     contact: contact,
    //     type: "business",
    //     legal_business_name: tenantName,
    //     business_type: "proprietorship",
    //   });
    // }

    console.log("Created Razorpay Sub-Account: ", razorpayAccount);

    const newTenant = new TenantModel({
      stateName,
      tenantId: new mongoose.Types.ObjectId(),
      tenantName,
      owner,
      ownerEmail,
      ownerPassword:hashedPassword,
      contact,
      razorpayAccountId: razorpayAccount,
      bankDetails: bankDetails || null,
      upiId: upiId || null,
      // secretDeliveryKey:secretDeliveryKeyHashed,
      secretDeliveryKey,
      address,
      deliveryAreas
    });

    await newTenant.save();

    res.status(201).json({
      success: true,
      message: `Tenant '${tenantName}' created in '${stateName}'`,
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

//Implement detelte controller also and make sure to delte the tenanat id 

const getTenantsByState = async (req, res) => {
  try {
    const { stateName } = req.params;

    if (!stateName) {
      return res.status(400).json({ success: false, message: "State name is required" });
    }

    const cacheKey = `tenants:${stateName}`;

    // 🔹 Check Redis cache first
    // const cachedData = await redisClient.get(cacheKey);
    // if (cachedData) {
    //   console.log("✅ Cache Hit: Returning Cached Data getTenantsByState");
    //   return res.status(200).json({ success: true, data: JSON.parse(cachedData) });
    // }

    console.log(`📍 Cache Miss: Fetching tenants for state: ${stateName}`);

    // 🔹 Fetch tenants but exclude sensitive fields, sorted by latest created first
    const tenants = await Tenant.find({ stateName })
      .select("-bankDetails -ownerPassword -resetPasswordToken -resetPasswordExpire")
      .sort({ createdAt: -1 });

    if (tenants.length === 0) {
      return res.status(404).json({ success: false, message: "No tenants found for this state" });
    }

    // 🔹 Cache the response in Redis for 1 hour
    // await redisClient.set(cacheKey, JSON.stringify(tenants), "EX", 600);

    console.log("🔍 Tenants fetched & cached.");
    return res.status(200).json({ success: true, data: tenants });
  } catch (error) {
    console.error("❌ Error fetching tenants:", error);
    res.status(500).json({ success: false, message: "Error fetching tenants" });
  }
};





const deleteTenant = async (req, res) => {
  try {
    console.log("first")
      const tenantId = new mongoose.Types.ObjectId(req.user.tenantId);
      const stateName = req.header("stateName");
    if (!stateName || !tenantId) {
      return res.status(400).json({ success: false, message: "State name and tenant ID are required" });
    }

    
    // const cacheKey = `tenants:${stateName}`;
    // await redisClient.del(cacheKey);
    // console.log("Deleting the cache of this tenants: ",tenantId)
    

    console.log(`🗑️ Attempting to delete tenant (ID: ${tenantId}) from state: ${stateName}`);

    // // Find and delete the tenant
    const deletedTenant = await Tenant.findOneAndDelete({ stateName, tenantId });

    if (!deletedTenant) {
      return res.status(404).json({ success: false, message: "Tenant not found" });
    }

    console.log("✅ Tenant deleted successfully:", deletedTenant);
    res.status(200).json({ success: true, message: "Tenant deleted successfully" });
  } catch (error) {
    console.error("❌ Error deleting tenant:", error);
    res.status(500).json({ success: false, message: "Error deleting tenant" });
  }
};

module.exports = { createTenant, getTenantsByState, deleteTenant };
