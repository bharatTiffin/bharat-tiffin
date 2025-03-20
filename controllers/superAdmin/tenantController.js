//best
// Handles tenant creation, deletion
const mongoose = require("mongoose");
const Tenant = require("../../models/superAdmin/Tenants");
const { connectToStateDB } = require("../../config/database");
const {superAdminDB} = require("../../config/db");
const bcrypt = require("bcryptjs");

// const createTenant = async (req, res) => {
//   try {
//     const { 
//       stateName, tenantName, owner, contact, 
//       razorpayApiKey, razorpaySecretKey, ownerEmail, ownerPassword 
//     } = req.body;

//     console.log("req: ", req.body);

//     if (!stateName || !tenantName || !owner || !contact || !razorpayApiKey || !razorpaySecretKey || !ownerEmail || !ownerPassword) {
//       return res.status(400).json({
//         success: false,
//         message: "Missing required fields",
//       });
//     }

//     // Connect to the State DB dynamically
//     const stateDB = superAdminDB;
//     const TenantModel = stateDB.model("Tenant", Tenant.schema);

//     // Check if tenant or email already exists
//     const existingTenant = await TenantModel.findOne({ $or: [{ tenantName }, { ownerEmail }] });
//     if (existingTenant) {
//       return res.status(400).json({
//         success: false,
//         message: "Tenant name or email already exists.",
//       });
//     }

//     // Hash the password before saving

//     // Create and save tenant
//     const newTenant = new TenantModel({
//       stateName,
//       tenantId: new mongoose.Types.ObjectId(),
//       tenantName,
//       owner,
//       ownerEmail,
//       ownerPassword: ownerPassword, // Store hashed password
//       contact,
//       razorpayApiKey,
//       razorpaySecretKey,
//     });

//     await newTenant.save();

//     res.status(201).json({
//       success: true,
//       message: `Tenant '${tenantName}' created in '${stateName}'`,
//       data: newTenant,
//     });
//   } catch (error) {
//     console.error("❌ Error creating tenant:", error);
//     res.status(500).json({
//       success: false,
//       message: "Error creating tenant",
//     });
//   }
// };



const Razorpay = require("razorpay");
require("dotenv").config();

const razorpay = new Razorpay({
  key_id: "rzp_test_Fazj1lnM4XWuVB",
  key_secret: "jVAFLzbeT5Bmih4D4m6dcYO6",
});

// const createTenant = async (req, res) => {
//   try {
//     const {
//       stateName,
//       tenantName,
//       owner,
//       contact,
//       ownerEmail,
//       ownerPassword,
//       bankDetails,
//       upiId,
//     } = req.body;

//     console.log("Request received: ", req.body);

//     if (!stateName || !tenantName || !owner || !contact || !ownerEmail || !ownerPassword) {
//       return res.status(400).json({
//         success: false,
//         message: "Missing required fields",
//       });
//     }

//     // Connect to the State DB dynamically
//     const stateDB = superAdminDB;
//     const TenantModel = stateDB.model("Tenant", Tenant.schema);

//     // Check if tenant or email already exists
//     const existingTenant = await TenantModel.findOne({ $or: [{ tenantName }, { ownerEmail }] });
//     if (existingTenant) {
//       return res.status(400).json({
//         success: false,
//         message: "Tenant name or email already exists.",
//       });
//     }

//     // Hash the password
//     const hashedPassword = await bcrypt.hash(ownerPassword, 10);

//     // Create a Razorpay Sub-Account
//     const razorpayAccount = await razorpay.accounts.create({
//       name: tenantName,
//       email: ownerEmail,
//       contact: contact,
//       type: "individual",
//       legal_business_name: tenantName,
//     });

//     console.log("Created Razorpay Sub-Account: ", razorpayAccount);

//     // Create and save tenant
//     const newTenant = new TenantModel({
//       stateName,
//       tenantId: new mongoose.Types.ObjectId(),
//       tenantName,
//       owner,
//       ownerEmail,
//       ownerPassword: hashedPassword,
//       contact,
//       razorpayAccountId: razorpayAccount.id,
//       bankDetails: bankDetails || null,
//       upiId: upiId || null,
//     });

//     await newTenant.save();

//     res.status(201).json({
//       success: true,
//       message: `Tenant '${tenantName}' created in '${stateName}'`,
//       data: newTenant,
//     });
//   } catch (error) {
//     console.error("❌ Error creating tenant:", error);
//     res.status(500).json({
//       success: false,
//       message: "Error creating tenant",
//     });
//   }
// };


// const createTenant = async (req, res) => {
//   try {
//     const {
//       stateName,
//       tenantName,
//       owner,
//       contact,
//       ownerEmail,
//       ownerPassword,
//       bankDetails,
//       upiId,
//     } = req.body;

//     console.log("Request received: ", req.body);

//     if (!stateName || !tenantName || !owner || !contact || !ownerEmail || !ownerPassword) {
//       return res.status(400).json({
//         success: false,
//         message: "Missing required fields",
//       });
//     }

//     // Connect to the State DB dynamically
//     const stateDB = superAdminDB;
//     const TenantModel = stateDB.model("Tenant", Tenant.schema);

//     // Check if tenant or email already exists
//     const existingTenant = await TenantModel.findOne({ $or: [{ tenantName }, { ownerEmail }] });
//     if (existingTenant) {
//       return res.status(400).json({
//         success: false,
//         message: "Tenant name or email already exists.",
//       });
//     }

//     // Hash the password
//     const hashedPassword = await bcrypt.hash(ownerPassword, 10);

//     // Create a Razorpay Sub-Account
//     const razorpayAccount = await razorpay.accounts.create({
//       name: tenantName,
//       email: ownerEmail,
//       contact: contact,
//       type: "business",
//       legal_business_name: tenantName,
//     });
//     console.log("Created Razorpay Sub-Account: ", razorpayAccount);

//     // Create and save tenant
//     const newTenant = new TenantModel({
//       stateName,
//       tenantId: new mongoose.Types.ObjectId(),
//       tenantName,
//       owner,
//       ownerEmail,
//       ownerPassword: hashedPassword,
//       contact,
//       razorpayAccountId: razorpayAccount.id,
//       bankDetails: bankDetails || null,
//       upiId: upiId || null,
//     });

//     await newTenant.save();

//     res.status(201).json({
//       success: true,
//       message: `Tenant '${tenantName}' created in '${stateName}'`,
//       data: newTenant,
//     });
//   } catch (error) {
//     console.error("❌ Error creating tenant:", error);
//     res.status(500).json({
//       success: false,
//       message: "Error creating tenant",
//     });
//   }
// };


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


const getTenantsByState = async (req, res) => {
  try {
    const { stateName } = req.params;

    if (!stateName) {
      return res.status(400).json({ success: false, message: "State name is required" });
    }

    console.log(`📍 Fetching tenants for state: ${stateName}`);

    // Query the superAdmin-db Tenants collection
    const tenants = await Tenant.find({ stateName });

    if (tenants.length === 0) {
      return res.status(404).json({ success: false, message: "No tenants found for this state" });
    }

    console.log("🔍 Tenants found:", tenants);
    res.status(200).json({ success: true, data: tenants });
  } catch (error) {
    console.error("❌ Error fetching tenants:", error);
    res.status(500).json({ success: false, message: "Error fetching tenants" });
  }
};

// 📌 Update a Tenant
// const updateTenant = async (req, res) => {
//   try {
//     const { stateName, tenantId } = req.params;
//     const updateData = req.body;

//     if (!stateName || !tenantId) {
//       return res.status(400).json({
//         success: false,
//         message: "State name and tenant ID are required",
//       });
//     }

//     // Connect to State DB
//     const stateDB = await connectToStateDB(stateName);
//     const TenantModel = stateDB.model("Tenant", Tenant.schema);

//     // Update tenant
//     const updatedTenant = await TenantModel.findByIdAndUpdate(tenantId, updateData, { new: true });

//     if (!updatedTenant) {
//       return res.status(404).json({
//         success: false,
//         message: "Tenant not found",
//       });
//     }

//     res.status(200).json({
//       success: true,
//       message: "Tenant updated successfully",
//       data: updatedTenant,
//     });
//   } catch (error) {
//     console.error("❌ Error updating tenant:", error);
//     res.status(500).json({
//       success: false,
//       message: "Error updating tenant",
//     });
//   }
// };

// 📌 Delete a Tenant
// const deleteTenant = async (req, res) => {
//   try {
//     console.log("req.params: ",req.params);
//     const { stateName, tenantId } = req.params;

//     if (!stateName || !tenantId) {
//       return res.status(400).json({
//         success: false,
//         message: "State name and tenant ID are required",
//       });
//     }

//     // Connect to State DB
//     const stateDB = await connectToStateDB(stateName);
//     const TenantModel = stateDB.model("Tenant", Tenant.schema);

//     // Delete tenant
//     const deletedTenant = await TenantModel.findByIdAndDelete(tenantId);

//     if (!deletedTenant) {
//       return res.status(404).json({
//         success: false,
//         message: "Tenant not found",
//       });
//     }

//     res.status(200).json({
//       success: true,
//       message: "Tenant deleted successfully",
//     });
//   } catch (error) {
//     console.error("❌ Error deleting tenant:", error);
//     res.status(500).json({
//       success: false,
//       message: "Error deleting tenant",
//     });
//   }
// };

const deleteTenant = async (req, res) => {
  try {
    const { stateName, tenantId } = req.params;

    if (!stateName || !tenantId) {
      return res.status(400).json({ success: false, message: "State name and tenant ID are required" });
    }

    console.log(`🗑️ Attempting to delete tenant (ID: ${tenantId}) from state: ${stateName}`);

    // Find and delete the tenant
    const deletedTenant = await Tenant.findOneAndDelete({ stateName, tenantId });

    if (!deletedTenant) {
      return res.status(404).json({ success: false, message: "Tenant not found" });
    }

    console.log("✅ Tenant deleted successfully:", deletedTenant);
    res.status(200).json({ success: true, message: "Tenant deleted successfully", data: deletedTenant });
  } catch (error) {
    console.error("❌ Error deleting tenant:", error);
    res.status(500).json({ success: false, message: "Error deleting tenant" });
  }
};

// const deleteTenant = async (req, res) => {
//   try {
//     console.log("req.params: ", req.params);
//     const { stateName, tenantId } = req.params;

//     if (!stateName || !tenantId) {
//       return res.status(400).json({
//         success: false,
//         message: "State name and tenant ID are required",
//       });
//     }

//     // Connect to State DB
//     const stateDB = await connectToStateDB(stateName);
//     const TenantModel = stateDB.model("Tenant", Tenant.schema);


//     // Convert tenantId to ObjectId
//     const objectId = new mongoose.Types.ObjectId(tenantId);

//     // Delete tenant
//     const deletedTenant = await TenantModel.findByIdAndDelete(objectId);

//     if (!deletedTenant) {
//       return res.status(404).json({
//         success: false,
//         message: "Tenant not found",
//       });
//     }

//     res.status(200).json({
//       success: true,
//       message: "Tenant deleted successfully",
//     });
//   } catch (error) {
//     console.error("❌ Error deleting tenant:", error);
//     res.status(500).json({
//       success: false,
//       message: "Error deleting tenant",
//     });
//   }
// };




// module.exports = { createTenant, getTenantsByState, updateTenant, deleteTenant };
module.exports = { createTenant, getTenantsByState, deleteTenant };
