const mongoose = require("mongoose");

const MealPrefSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    tenantId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Tenant",
        required: true
    },
    mealPref: [{
        mealName: {
            type: String,
            required: true
        },
        createdAt: {
            type: Date,
            default: Date.now
        }
      }],
    createdAt: {
        type: Date,
        default: Date.now
    }
}, {
    timestamps: true
});

// Optional: Index for faster lookups by user & tenant
MealPrefSchema.index({ userId: 1, tenantId: 1 });

module.exports = MealPrefSchema;

// module.exports = mongoose.model("MealPref", MealPrefSchema);
