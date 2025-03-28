
const jwt = require("jsonwebtoken");
const bcrpyt = require("bcrypt");
// const MealPlan = require("../models/MealPlan")
const mealPlanSchema = require("../../models/stateSpecific/MealPlan");
const MealOptOutSchema = require("../../models/stateSpecific/MealOptOut");
const UserSchema = require("../../models/stateSpecific/User");
const redisClient = require("../../config/redisClient")


// const mealPlan = async (req,res) => {
//     const { name,type, description, credits, price, validity, planType } = req.body;
//     console.log("req.body:",req.body);

//     try {
//       // Validate incoming data
//       if (!name || !description || !credits || !price || !validity || !planType) {
//         return res.status(400).json({ message: "All fields are required" });
//       }
//       const MealPlan = req.dbConnection.model("MealPlan", require("../../models/stateSpecific/MealPlan").schema);
//       // Create a new meal plan instance
//       const newMealPlan = new MealPlan({
//         name,
//         type,
//         description,
//         credits,
//         price,
//         validity,
//         planType,
//       });
//       console.log("Saving meal plan:",newMealPlan);
  
//       // Save to the database
//       await newMealPlan.save();
  
//       return res.status(201).json({
//         message: "Meal Plan created successfully",
//         mealPlan: newMealPlan,
//       });
//     } catch (error) {
//       console.error(error);
//       return res.status(500).json({ message: "Server Error" });
//     }
// }

// const mealPlan = async (req, res) => {
//   const { name, type, description, credits, price, validity, planType } = req.body;
//   console.log("req.body:", req.body);

//   try {
//       if (!name || !description || !credits || !price || !validity || !planType) {
//           return res.status(400).json({ message: "All fields are required" });
//       }

//       // Ensure we are using the tenant's database connection
//       if (!req.dbConnection) {
//           return res.status(500).json({ message: "Database connection not found" });
//       }

//       const MealPlan = req.dbConnection.model(
//           "MealPlan",
//           require("../../models/stateSpecific/MealPlan").schema
//       );

//       const newMealPlan = new MealPlan({
//           name,
//           type,
//           description,
//           credits,
//           price,
//           validity,
//           planType,
//       });

//       console.log("Saving meal plan to:", req.dbConnection.name);
//       await newMealPlan.save();

//       return res.status(201).json({
//           message: "Meal Plan created successfully",
//           mealPlan: newMealPlan,
//       });
//   } catch (error) {
//       console.error(error);
//       return res.status(500).json({ message: "Server Error" });
//   }
// };

const mealPlan = async (req, res) => {
  const {tenantId} =req.user;
  const { name, type, description, credits, price, validity, planType } = req.body;
  console.log("req.body:", req.body);
  

  const cacheKey = `dashboard:${tenantId}`;
  if(cacheKey){
      await redisClient.del(cacheKey);
      console.log(`Deleted cache for dashboard tenant: ${tenantId}`);
  }

  const cacheKey2 = `mealPlan:${tenantId}`;
  await redisClient.del(cacheKey2);
  console.log("Deleting the cache of this mealPlantenant: ",tenantId)

  try {
      if (!name || !description || !credits || !price || !validity || !planType) {
          return res.status(400).json({ message: "All fields are required" });
      }

      // ✅ Ensure we are using the tenant's database connection
      if (!req.dbConnection) {
          return res.status(500).json({ message: "Database connection not found" });
      }

      // ✅ Import only the schema (not the model)
      const MealPlanSchema = require("../../models/stateSpecific/MealPlan");
      // const UserSchema = require("../../models/stateSpecific/User");

      // ✅ Attach schema to the tenant DB connection (ensures no model registration in superadmin-db)
      const MealPlan = req.dbConnection.model("MealPlan", MealPlanSchema);
      // const User = req.dbConnection.model("User", UserSchema);

      const newMealPlan = new MealPlan({
          tenantId,
          name,
          type,
          description,
          credits,
          price,
          validity,
          planType,
      });

      console.log("Saving meal plan to:", req.dbConnection.name);
      await newMealPlan.save();

      return res.status(201).json({
          success:true,
          message: "Meal Plan created successfully",
          mealPlan: newMealPlan,
      });
  } catch (error) {
      console.error(error);
      return res.status(500).json({ message: "Server Error" });
  }
};


const getAllMealPlans = async (req, res) => {
  try {
    const { tenantId } = req.user; 
    const MealPlan = req.dbConnection.model("MealPlan", mealPlanSchema);
    const mealPlans = await MealPlan.find({ tenantId });

    if (!mealPlans || mealPlans.length === 0) {
      return res.status(404).json({ success: false, message: 'No meal plans found' });
    }

    res.status(200).json({ success: true, data: mealPlans });
  } catch (error) {
    console.error('Error fetching meal plans:', error);
    res.status(500).json({ success: false, message: 'Server error while fetching meal plans' });
  }
};

//testing left
const deleteMealPlan = async (req, res) => {
  try {
    const { tenantId } = req.user; 
    
    const cacheKey2 = `mealPlan:${tenantId}`;
    await redisClient.del(cacheKey2);
    console.log("Deleting the cache of this mealPlantenant: ",tenantId)

    const { id } = req.params; // Extract the meal plan ID from request params
    console.log("id:",id);
    const MealPlan = req.dbConnection.model("MealPlan", require("../../models/stateSpecific/MealPlan").schema);
    const deletedMealPlan = await MealPlan.findOneAndDelete({ _id: id, tenantId });
    // Find and delete the meal plan
    // const deletedMealPlan = await MealPlan.findByIdAndDelete(id);

    if (!deletedMealPlan) {
      return res.status(404).json({
        success: false,
        message: 'Meal Plan not found',
      });
    }

    // If deletion is successful
    res.status(200).json({
      success: true,
      message: 'Meal Plan deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting meal plan:', error);

    res.status(500).json({
      success: false,
      message: 'Server error while deleting meal plan',
      error: error.message,
    });
  }
};


// Testing done working
const getOptOutReports = async (req, res) => {
  try {
      const cacheKey = `mealOptOuts:${req.user.tenantId}`;
      // Check Redis cache first
      const cachedData = await redisClient.get(cacheKey);
      if (cachedData) {
        console.log("Cache Hit: Returning Cached Data");
        return res.status(200).json({ data: JSON.parse(cachedData), cached: true });
      }
      console.log("Cache Miss: Fetching from MongoDB");


      const MealOptOut = req.dbConnection.model("MealOptOut", MealOptOutSchema);
      const User = req.dbConnection.model("User", UserSchema);
      const optOuts = await MealOptOut.find({ tenantId: req.user.tenantId })
          .populate('customer', 'name email contact')  // Populate customer details
          .sort({ date: -1 });  // Sort by most recent opt-outs

      if (optOuts.length === 0) {
          return res.status(404).json({ message: 'No opt-outs found' });
      }

      // Store data in Redis for future requests (cache for 10 minutes)
      await redisClient.setEx(cacheKey, 600, JSON.stringify(optOuts));

      return res.status(200).json(optOuts);
  } catch (error) {
      console.error(error);
      return res.status(500).json({ message: 'Server error' });
  }
};

//testing left
const deleteOptOutById = async (req, res) => {
  try {
    
      const { MealOptOut } = req.models; // Access the model dynamically
      const { id } = req.body;  // Get opt-out record ID from request body
      const tenantId = req.user.tenantId; // Get tenantId from req.user

      if (!tenantId) {
          return res.status(400).json({ message: 'Tenant ID is required' });
      }

      const cacheKey = `mealOptOuts:${tenantId}`;
      await redisClient.del(cacheKey);
      console.log(`Deleted cache for tenant: ${tenantId}`);

      // Ensure tenantId and id are valid ObjectIds
      const mongoose = require("mongoose");
      const tenantIdObject = new mongoose.Types.ObjectId(tenantId);
      const optOutIdObject = new mongoose.Types.ObjectId(id);

      // Find and delete the record that matches both `id` and `tenantId`
      const optOutRecord = await MealOptOut.findOneAndDelete({ _id: optOutIdObject, tenantId: tenantIdObject });

      if (!optOutRecord) {
          return res.status(404).json({ message: 'Opt-out record not found or does not belong to your tenant' });
      }

      return res.status(200).json({ message: 'Opt-out record deleted successfully' });
  } catch (error) {
      console.error(error);
      return res.status(500).json({ message: 'Server error' });
  }
};
;


module.exports = { mealPlan,getAllMealPlans,deleteMealPlan,getOptOutReports,deleteOptOutById};

