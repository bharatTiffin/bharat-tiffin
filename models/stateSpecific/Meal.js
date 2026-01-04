const mongoose = require("mongoose");

const mealSchema = new mongoose.Schema({
  tenantId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: "Tenant", 
    default: null,  // Default to null if not assigned
    index: true     // Ensures fast lookup
  },
  mealType: {
    type: String,
    enum: ["Breakfast", "Lunch", "Dinner"], // Enum for meal type
  },
  itemName: {
    type: String, // Example: "Chicken Masala" or "Dal Roti"
    required: true,
  },
  date: {
    type: String, // Example: "08-03-2025"
    required: true,
  },
  price: {
    type: Number,
    default: 0, // Default price is 0 (free)
  },
});
mealSchema.index({ tenantId: 1, date: -1 });

// module.exports = mongoose.model("Meal", mealSchema);
module.exports = mealSchema;
