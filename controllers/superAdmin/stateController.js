const State = require("../../models/superAdmin/State");
const mongoose = require("mongoose");
const { connectToStateDB, connections } = require("../../config/database");
require("dotenv").config();

const BASE_MONGO_URI = process.env.BASE_MONGO_URI;
console.log("BASE_MONGO_URI:", BASE_MONGO_URI);

exports.createState = async (req, res) => {
  try {
    const { stateName } = req.body;
    const createdBy = req.user.id;

    if (!stateName) {
      return res.status(400).json({ message: "State name is required" });
    }

    // **Generate Unique DB Name**
    const dbName = `tiffin-service-${stateName.toLowerCase().replace(/\s+/g, "-")}`;
    const dbURI = `${BASE_MONGO_URI}${dbName}`;

    // **Check if State Already Exists in Super Admin DB**
    const existingState = await State.findOne({ stateName });
    if (existingState) {
      return res.status(400).json({ message: "State already exists" });
    }

    // **Create and Save the State in superadmin-db**
    const newState = new State({ stateName, dbURI, createdBy });
    await newState.save();

    // **Connect to the new State Database**
    const stateDB = await connectToStateDB(stateName);

    // **Define Models Dynamically**
    // const models = [
    //   "User", 
    //   "Transaction", "QRCode", "Payment", "MealOptOut",
    //   "Meal", "Employee", "Delivery", "Credit", "Bill", "Attendance"
    // ];

    // for (const modelName of models) {
    //   if (!stateDB.models[modelName]) {
    //     console.log(`🔹 Registering model: ${modelName} in ${dbName}`);
    //     stateDB.model(modelName, require(`../../models/stateSpecific/${modelName}`).schema);
    //   }
    // }

    return res.status(201).json({
      message: "State and collections created successfully",
      state: newState,
    });

  } catch (error) {
    console.error("❌ Error creating state:", error);
    return res.status(500).json({ message: "Server error", error: error.message });
  }
};


exports.getStates = async (req, res) => {
  try {
    // Explicitly connect to superadmin-db
    const superAdminDB = mongoose.connection.useDb("superadmin-db");
    const StateModel = superAdminDB.model("State", State.schema);

    // Fetch states from superadmin-db
    const states = await StateModel.find();

    return res.status(200).json(states);
  } catch (error) {
    return res.status(500).json({ message: "Server error", error: error.message });
  }
};


/**
 * @desc Delete a state (Super Admin)
 */

exports.deleteState = async (req, res) => {
  try {
    const { id } = req.params;
    const superAdminDB = mongoose.connection.useDb("superadmin-db");

    // Avoid model redefinition
    const StateModel =
      superAdminDB.models.State || superAdminDB.model("State", State.schema);

    // Check if state exists
    const state = await StateModel.findById(id);
    if (!state) {
      return res.status(404).json({ message: "State not found" });
    }

    // Extract DB name from the stored `dbURI`
    const dbName = state.dbURI.split("/").pop(); // Extracts 'tiffin-service-delhi' from URI

    // Delete the state entry from superadmin-db
    await StateModel.findByIdAndDelete(id);

    // Drop the corresponding database
    const stateDB = mongoose.connection.useDb(dbName);
    await stateDB.dropDatabase(); // Drops the entire database

    return res.status(200).json({ message: "State and its database deleted successfully" });
  } catch (error) {
    console.error("Error deleting state:", error);
    return res.status(500).json({ message: "Server error", error: error.message });
  }
};


// exports.deleteState = async (req, res) => {
//   try {
//     const { id } = req.params;
//     const superAdminDB = mongoose.connection.useDb("superadmin-db");

//     // Avoid model redefinition
//     const StateModel =
//       superAdminDB.models.State || superAdminDB.model("State", State.schema);

//     // Check if state exists
//     const state = await StateModel.findById(id);
//     if (!state) {
//       return res.status(404).json({ message: "State not found" });
//     }

//     // Extract DB name from the stored `dbURI`
//     const dbName = state.dbURI.split("/").pop(); // Extracts 'tiffin-service-delhi' from URI

//     // **Extra safety check before deletion**
//     if (!dbName.startsWith("tiffin-service-")) {
//       return res.status(400).json({ message: "Invalid state database name, deletion aborted" });
//     }

//     // Delete the state entry from superadmin-db
//     await StateModel.findByIdAndDelete(id);

//     // Drop the corresponding database (this is irreversible!)
//     const stateDB = mongoose.connection.useDb(dbName);
//     await stateDB.dropDatabase();

//     return res.status(200).json({ message: "State and its database deleted successfully" });
//   } catch (error) {
//     console.error("Error deleting state:", error);
//     return res.status(500).json({ message: "Server error", error: error.message });
//   }
// };
