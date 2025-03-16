const mongoose = require("mongoose");

// Create a new meal  --testing done working
const createMeal = async (req, res) => {
  try {
    const { Meal } = req.models;
    let { tenantId } = req.user;

    if (!mongoose.Types.ObjectId.isValid(tenantId)) {
      return res.status(400).json({ message: "Invalid Tenant ID format" });
    }
    const objectIdTenantId = new mongoose.Types.ObjectId(tenantId);

    const { mealType, itemName, date } = req.body;
    if (!itemName || !date) {
      return res.status(400).json({ message: "Item name and date are required" });
    }

    const newMeal = new Meal({ tenantId: objectIdTenantId, mealType, itemName, date });
    await newMeal.save();

    res.status(201).json({ message: "Meal added successfully", meal: newMeal });
  } catch (error) {
    console.error("Error adding meal:", error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

// Delete a meal  --testing left
const deleteMeal = async (req, res) => {
  try {
    const { Meal } = req.models;
    let { tenantId } = req.user;

    if (!mongoose.Types.ObjectId.isValid(tenantId)) {
      return res.status(400).json({ message: "Invalid Tenant ID format" });
    }
    const objectIdTenantId = new mongoose.Types.ObjectId(tenantId);

    const { id } = req.params;
    const deletedMeal = await Meal.findOneAndDelete({ _id: id, tenantId: objectIdTenantId });

    if (!deletedMeal) {
      return res.status(404).json({ message: "Meal not found" });
    }

    res.json({ message: "Meal deleted successfully" });
  } catch (error) {
    console.error("Error deleting meal:", error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

// Get all meals for a tenant  --testing left
const getAllMeal = async (req, res) => {
  try {
    const { Meal } = req.models;
    let { tenantId } = req.user;
    console.log("geting all meal")

    if (!mongoose.Types.ObjectId.isValid(tenantId)) {
      return res.status(400).json({ message: "Invalid Tenant ID format" });
    }
    const objectIdTenantId = new mongoose.Types.ObjectId(tenantId);
    console.log("objectIdTenantId: ",objectIdTenantId);


    const meals = await Meal.find({ tenantId: objectIdTenantId });
    console.log("meals: ",meals);

    res.status(200).json(meals);
  } catch (error) {
    console.error("Error fetching meals:", error);
    res.status(500).json({ message: "Failed to fetch meals" });
  }
};

module.exports = { getAllMeal, createMeal, deleteMeal };
